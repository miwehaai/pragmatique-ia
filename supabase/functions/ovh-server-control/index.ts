import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const OVH_API_BASE = "https://eu.api.ovh.com/1.0";
const OLLAMA_PROXY_URL = "https://ollama.i-a.partners";
const LOCK_TTL_MINUTES = 10;
const MAX_WAIT_MINUTES = 5;
const POLL_INTERVAL_MS = 5000;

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

// Get OVH instance status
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

  // OVH statuses: ACTIVE, BUILD, BUILDING, REBUILD, REBOOT, HARD_REBOOT, RESCUE, STOPPED, SHUTOFF, etc.
  return { status: result.data?.status || "unknown" };
}

// Start OVH instance
async function startInstance(): Promise<{ success: boolean; error?: string }> {
  const projectId = Deno.env.get("OVH_PROJECT_ID");
  const instanceId = Deno.env.get("OVH_INSTANCE_ID");

  if (!projectId || !instanceId) {
    return { success: false, error: "OVH_PROJECT_ID or OVH_INSTANCE_ID not configured" };
  }

  const result = await ovhRequest("POST", `/cloud/project/${projectId}/instance/${instanceId}/start`);
  
  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true };
}

// Stop OVH instance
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

// Check if Ollama is responding via proxy
async function checkOllamaReady(): Promise<boolean> {
  const ollamaUser = Deno.env.get("OLLAMA_USER");
  const ollamaPassword = Deno.env.get("OLLAMA_PASSWORD");

  if (!ollamaUser || !ollamaPassword) {
    console.error("OLLAMA_USER or OLLAMA_PASSWORD not configured");
    return false;
  }

  const basicAuth = btoa(`${ollamaUser}:${ollamaPassword}`);

  try {
    const response = await fetch(`${OLLAMA_PROXY_URL}/api/tags`, {
      method: "GET",
      headers: {
        "Authorization": `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      },
    });

    return response.ok;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.log("Ollama not ready yet:", errorMessage);
    return false;
  }
}

// Wait for Ollama to be ready with exponential backoff
async function waitForOllama(maxWaitMs: number): Promise<boolean> {
  const startTime = Date.now();
  let attempt = 0;
  
  while (Date.now() - startTime < maxWaitMs) {
    attempt++;
    console.log(`Checking Ollama readiness (attempt ${attempt})...`);
    
    if (await checkOllamaReady()) {
      console.log(`Ollama is ready after ${attempt} attempts`);
      return true;
    }

    // Exponential backoff: 5s, 10s, 15s, 20s... (capped at 20s)
    const delay = Math.min(POLL_INTERVAL_MS * attempt, 20000);
    console.log(`Waiting ${delay}ms before next check...`);
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  console.error(`Ollama not ready after ${maxWaitMs}ms`);
  return false;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/ovh-server-control/, '');

  // Create Supabase client
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    // GET /status - Get current server status
    if (req.method === 'GET' && path === '/status') {
      console.log("Getting server status...");
      
      // Get OVH instance status
      const ovhStatus = await getInstanceStatus();
      
      // Get config from database
      const { data: config } = await supabase
        .from('server_control')
        .select('*')
        .limit(1)
        .single();

      // Update last_known_status
      if (ovhStatus.status !== "error") {
        await supabase
          .from('server_control')
          .update({ last_known_status: ovhStatus.status })
          .eq('id', config?.id);
      }

      // Check if Ollama is actually responding
      const ollamaReady = ovhStatus.status === "ACTIVE" ? await checkOllamaReady() : false;

      return new Response(
        JSON.stringify({
          ovh_status: ovhStatus.status,
          ollama_ready: ollamaReady,
          auto_enabled: config?.auto_enabled ?? true,
          idle_minutes: config?.idle_minutes ?? 15,
          last_activity_at: config?.last_activity_at,
          starting: config?.starting ?? false,
          starting_until: config?.starting_until,
          error: ovhStatus.error,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // POST /start - Start the server
    if (req.method === 'POST' && path === '/start') {
      console.log("Starting OVH instance...");
      
      // First check current status to avoid starting if already active or starting
      const currentStatus = await getInstanceStatus();
      console.log(`Current OVH status before start: ${currentStatus.status}`);
      
      // If server is already active, just return success
      if (currentStatus.status === "ACTIVE") {
        console.log("Server is already ACTIVE, no need to start");
        return new Response(
          JSON.stringify({ success: true, alreadyRunning: true, message: "Server is already running" }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // If server is in a transitional state (powering-on, BUILD, REBOOT, etc.), don't try to start again
      const transitionalStates = ["BUILD", "BUILDING", "REBOOT", "HARD_REBOOT", "RESCUE", "MIGRATING", "RESIZE"];
      if (transitionalStates.includes(currentStatus.status)) {
        console.log(`Server is in transitional state: ${currentStatus.status}, treating as starting`);
        
        // Update database to reflect starting state
        await supabase
          .from('server_control')
          .update({ 
            last_known_status: 'STARTING',
            starting: true,
            starting_until: new Date(Date.now() + LOCK_TTL_MINUTES * 60 * 1000).toISOString(),
          })
          .neq('id', '00000000-0000-0000-0000-000000000000');
        
        return new Response(
          JSON.stringify({ success: true, alreadyStarting: true, message: `Server is already ${currentStatus.status}` }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Only start if server is truly stopped
      if (currentStatus.status !== "STOPPED" && currentStatus.status !== "SHUTOFF" && currentStatus.status !== "SHELVED_OFFLOADED") {
        console.log(`Server in unexpected state: ${currentStatus.status}, attempting start anyway...`);
      }
      
      const result = await startInstance();
      
      // Handle OVH API errors for already-starting instances (409 Conflict or "powering-on" error)
      if (!result.success && result.error) {
        const errorLower = result.error.toLowerCase();
        if (errorLower.includes("powering-on") || errorLower.includes("task_state") || errorLower.includes("conflict")) {
          console.log("Server is already powering on (detected from API error), treating as success");
          
          await supabase
            .from('server_control')
            .update({ 
              last_known_status: 'STARTING',
              starting: true,
              starting_until: new Date(Date.now() + LOCK_TTL_MINUTES * 60 * 1000).toISOString(),
            })
            .neq('id', '00000000-0000-0000-0000-000000000000');
          
          return new Response(
            JSON.stringify({ success: true, alreadyStarting: true, message: "Server is already powering on" }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }
      
      if (result.success) {
        // Update status in database
        await supabase
          .from('server_control')
          .update({ 
            last_known_status: 'STARTING',
            starting: true,
            starting_until: new Date(Date.now() + LOCK_TTL_MINUTES * 60 * 1000).toISOString(),
          })
          .neq('id', '00000000-0000-0000-0000-000000000000'); // Update all rows
      }

      return new Response(
        JSON.stringify(result),
        { 
          status: result.success ? 200 : 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // POST /stop - Stop the server
    if (req.method === 'POST' && path === '/stop') {
      console.log("Stopping OVH instance...");
      
      const result = await stopInstance();
      
      if (result.success) {
        // Update status in database
        await supabase
          .from('server_control')
          .update({ 
            last_known_status: 'STOPPING',
            starting: false,
            starting_until: null,
          })
          .neq('id', '00000000-0000-0000-0000-000000000000');
      }

      return new Response(
        JSON.stringify(result),
        { 
          status: result.success ? 200 : 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // POST /ensure-running - Ensure server is running before Ollama request
    if (req.method === 'POST' && path === '/ensure-running') {
      console.log("Ensuring server is running...");

      // Get current config
      const { data: config } = await supabase
        .from('server_control')
        .select('*')
        .limit(1)
        .single();

      if (!config) {
        return new Response(
          JSON.stringify({ error: "Server control not configured" }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Check if auto mode is enabled
      if (!config.auto_enabled) {
        // Just check if server is ready
        const ready = await checkOllamaReady();
        return new Response(
          JSON.stringify({ ready, message: ready ? "Server is ready" : "Server is not running (auto mode disabled)" }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Check current OVH status
      const ovhStatus = await getInstanceStatus();
      console.log(`Current OVH status: ${ovhStatus.status}`);

      // If already running, check if Ollama is ready
      if (ovhStatus.status === "ACTIVE") {
        const ready = await checkOllamaReady();
        if (ready) {
          return new Response(
            JSON.stringify({ ready: true, message: "Server is ready" }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        // Server is ACTIVE but Ollama not ready yet - wait for it
        console.log("Server is ACTIVE but Ollama not ready, waiting...");
      }

      // Check if another request is already starting the server
      const now = new Date();
      if (config.starting && config.starting_until && new Date(config.starting_until) > now) {
        console.log("Server is already being started by another request, waiting...");
        
        // Wait for Ollama to be ready (with reduced timeout since another process is starting)
        const ready = await waitForOllama(MAX_WAIT_MINUTES * 60 * 1000);
        
        return new Response(
          JSON.stringify({ 
            ready, 
            message: ready ? "Server is ready" : "Timeout waiting for server to start",
            waited: true,
          }),
          { 
            status: ready ? 200 : 503,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        );
      }

      // Server needs to be started - acquire lock
      if (ovhStatus.status === "STOPPED" || ovhStatus.status === "SHUTOFF") {
        console.log("Acquiring start lock and starting server...");
        
        // Set lock
        await supabase
          .from('server_control')
          .update({
            starting: true,
            starting_until: new Date(now.getTime() + LOCK_TTL_MINUTES * 60 * 1000).toISOString(),
            last_known_status: 'STARTING',
          })
          .eq('id', config.id);

        // Start the instance
        const startResult = await startInstance();
        
        if (!startResult.success) {
          // Release lock on failure
          await supabase
            .from('server_control')
            .update({
              starting: false,
              starting_until: null,
              last_known_status: 'error',
            })
            .eq('id', config.id);

          return new Response(
            JSON.stringify({ ready: false, error: startResult.error }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      // Wait for Ollama to be ready
      console.log("Waiting for Ollama to be ready...");
      const ready = await waitForOllama(MAX_WAIT_MINUTES * 60 * 1000);

      // Release lock
      await supabase
        .from('server_control')
        .update({
          starting: false,
          starting_until: null,
          last_known_status: ready ? 'ACTIVE' : 'error',
        })
        .eq('id', config.id);

      return new Response(
        JSON.stringify({ 
          ready, 
          message: ready ? "Server is ready" : "Timeout waiting for server to start" 
        }),
        { 
          status: ready ? 200 : 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // POST /update-activity - Update last activity timestamp
    if (req.method === 'POST' && path === '/update-activity') {
      console.log("Updating last activity...");
      
      await supabase
        .from('server_control')
        .update({ last_activity_at: new Date().toISOString() })
        .neq('id', '00000000-0000-0000-0000-000000000000');

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // POST /check-idle - Check if server should be stopped due to inactivity (for cron)
    if (req.method === 'POST' && path === '/check-idle') {
      console.log("Checking idle status...");

      // Get config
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

      // Check if server is currently starting - don't stop it!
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

      // Check current status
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
        
        // Update last activity to prevent shutdown while operations are running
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

      // Check if idle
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
    }

    // GET/POST /config - Get or update configuration
    if (path === '/config') {
      if (req.method === 'GET') {
        const { data: config } = await supabase
          .from('server_control')
          .select('auto_enabled, idle_minutes, last_activity_at, last_known_status')
          .limit(1)
          .single();

        return new Response(
          JSON.stringify(config || {}),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (req.method === 'POST') {
        const body = await req.json();
        const updates: any = {};
        
        if (typeof body.auto_enabled === 'boolean') {
          updates.auto_enabled = body.auto_enabled;
        }
        if (typeof body.idle_minutes === 'number' && body.idle_minutes >= 1) {
          updates.idle_minutes = body.idle_minutes;
        }

        if (Object.keys(updates).length > 0) {
          await supabase
            .from('server_control')
            .update(updates)
            .neq('id', '00000000-0000-0000-0000-000000000000');
        }

        return new Response(
          JSON.stringify({ success: true, updates }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    return new Response(
      JSON.stringify({ error: "Endpoint not found" }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("OVH server control error:", errorMessage);
    return new Response(
      JSON.stringify({ error: "Internal server error", details: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
