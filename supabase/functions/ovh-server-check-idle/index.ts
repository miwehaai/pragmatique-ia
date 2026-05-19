// Called from pg_cron via:
//   SELECT net.http_post(
//     url := 'https://<project>.supabase.co/functions/v1/ovh-server-check-idle',
//     headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.service_role_key'))
//   );
//
// Extracted from ovh-server-control/check-idle so the rest of ovh-server-control
// can run with verify_jwt = true (default) while this cron path still works
// via service-role bearer.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildCorsHeaders } from "../_shared/cors.ts";

const OVH_API_BASE = "https://eu.api.ovh.com/1.0";

// OVH API signature helper
async function signOvhRequest(
  method: string,
  path: string,
  body: string,
  timestamp: number,
  appKey: string,
  appSecret: string,
  consumerKey: string
): Promise<string> {
  const toSign = `${appSecret}+${consumerKey}+${method}+${OVH_API_BASE}${path}+${body}+${timestamp}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(toSign);
  const hashBuffer = await crypto.subtle.digest("SHA-1", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return `$1$${hashHex}`;
}

// Make authenticated OVH API request
async function ovhRequest(
  method: string,
  path: string,
  body: any = null
): Promise<{ data?: any; error?: string; status: number }> {
  const appKey = Deno.env.get("OVH_APPLICATION_KEY");
  const appSecret = Deno.env.get("OVH_APPLICATION_SECRET");
  const consumerKey = Deno.env.get("OVH_CONSUMER_KEY");

  if (!appKey || !appSecret || !consumerKey) {
    return { error: "OVH credentials not configured", status: 500 };
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const bodyStr = body ? JSON.stringify(body) : "";
  const signature = await signOvhRequest(method, path, bodyStr, timestamp, appKey, appSecret, consumerKey);

  const headers: Record<string, string> = {
    "X-Ovh-Application": appKey,
    "X-Ovh-Timestamp": timestamp.toString(),
    "X-Ovh-Signature": signature,
    "X-Ovh-Consumer": consumerKey,
    "Content-Type": "application/json",
  };

  try {
    const response = await fetch(`${OVH_API_BASE}${path}`, {
      method,
      headers,
      body: body ? bodyStr : undefined,
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      console.error(`OVH API error: ${response.status}`, data);
      return { error: data?.message || `OVH API error: ${response.status}`, status: response.status, data };
    }

    return { data, status: response.status };
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("OVH request failed:", error);
    return { error: errorMessage, status: 500 };
  }
}

async function getInstanceStatus(): Promise<{ status: string; error?: string }> {
  const projectId = Deno.env.get("OVH_PROJECT_ID");
  const instanceId = Deno.env.get("OVH_INSTANCE_ID");

  if (!projectId || !instanceId) {
    return { status: "error", error: "OVH_PROJECT_ID or OVH_INSTANCE_ID not configured" };
  }

  const result = await ovhRequest("GET", `/cloud/project/${projectId}/instance/${instanceId}`);

  if (result.error) {
    return { status: "error", error: result.error };
  }

  return { status: result.data?.status || "unknown" };
}

async function stopInstance(): Promise<{ success: boolean; error?: string }> {
  const projectId = Deno.env.get("OVH_PROJECT_ID");
  const instanceId = Deno.env.get("OVH_INSTANCE_ID");

  if (!projectId || !instanceId) {
    return { success: false, error: "OVH_PROJECT_ID or OVH_INSTANCE_ID not configured" };
  }

  const result = await ovhRequest("POST", `/cloud/project/${projectId}/instance/${instanceId}/stop`);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true };
}

serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    console.log("Checking idle status...");

    const { data: config } = await supabase
      .from('server_control')
      .select('*')
      .limit(1)
      .single();

    if (!config || !config.auto_enabled) {
      return new Response(
        JSON.stringify({ action: "none", reason: "Auto mode disabled" }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Don't stop server while it is starting up.
    if (config.starting) {
      const startingUntil = config.starting_until ? new Date(config.starting_until) : null;
      if (startingUntil && new Date() < startingUntil) {
        console.log("Server is currently starting, skipping idle check");
        return new Response(
          JSON.stringify({ action: "none", reason: "Server is starting up" }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    const ovhStatus = await getInstanceStatus();

    if (ovhStatus.status !== "ACTIVE") {
      return new Response(
        JSON.stringify({ action: "none", reason: `Server is ${ovhStatus.status}` }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check for ongoing agent operations (running or pending status)
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const { data: ongoingOps, error: opsError } = await supabase
      .from('agent_operations')
      .select('id, status, operation_type, started_at')
      .or('status.eq.running,status.eq.pending')
      .gte('started_at', fiveMinutesAgo)
      .limit(10);

    if (!opsError && ongoingOps && ongoingOps.length > 0) {
      console.log(`Found ${ongoingOps.length} ongoing operations, updating activity and skipping shutdown`);

      await supabase
        .from('server_control')
        .update({ last_activity_at: new Date().toISOString() })
        .eq('id', config.id);

      return new Response(
        JSON.stringify({
          action: "none",
          reason: `${ongoingOps.length} operations in progress`,
          ongoing_operations: ongoingOps.map(op => ({
            id: op.id,
            type: op.operation_type,
            status: op.status,
            started_at: op.started_at
          }))
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const lastActivity = new Date(config.last_activity_at);
    const idleThreshold = new Date(Date.now() - config.idle_minutes * 60 * 1000);

    if (lastActivity < idleThreshold) {
      console.log(`Server idle for more than ${config.idle_minutes} minutes, stopping...`);

      const stopResult = await stopInstance();

      if (stopResult.success) {
        await supabase
          .from('server_control')
          .update({ last_known_status: 'STOPPING' })
          .eq('id', config.id);
      }

      return new Response(
        JSON.stringify({
          action: "stopped",
          reason: `Idle for ${config.idle_minutes} minutes`,
          success: stopResult.success,
          error: stopResult.error,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        action: "none",
        reason: "Server still active",
        last_activity: config.last_activity_at,
        idle_minutes: config.idle_minutes,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("ovh-server-check-idle error:", errorMessage);
    return new Response(
      JSON.stringify({ error: "Internal server error", details: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
