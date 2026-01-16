import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SyncRequest {
  clientId: string;
  syncType?: "config" | "agents" | "crews" | "tasks" | "keys" | "full";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization header required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify admin role
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .single();

    if (!roleData) {
      return new Response(
        JSON.stringify({ error: "Admin access required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { clientId, syncType = "full" }: SyncRequest = await req.json();

    if (!clientId) {
      return new Response(
        JSON.stringify({ error: "clientId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get client configuration
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("id, nom_entreprise, crewai_endpoint, crewai_cert_client, crewai_cert_ca, crewai_key_client_secret, ollama_model")
      .eq("id", clientId)
      .single();

    if (clientError || !client) {
      return new Response(
        JSON.stringify({ error: "Client not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!client.crewai_endpoint) {
      return new Response(
        JSON.stringify({ error: "CrewAI endpoint not configured for this client" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create sync log entry
    const { data: syncLog, error: syncLogError } = await supabase
      .from("sync_logs")
      .insert({
        client_id: clientId,
        sync_type: syncType,
        status: "running",
      })
      .select()
      .single();

    if (syncLogError) {
      console.error("Error creating sync log:", syncLogError);
    }

    // Fetch data based on sync type
    let payload: any = {};
    const startTime = Date.now();

    try {
      // Get client's projects
      const { data: projets } = await supabase
        .from("projets")
        .select("id")
        .eq("client_id", clientId);

      const projetIds = projets?.map(p => p.id) || [];

      if (syncType === "full" || syncType === "agents" || syncType === "config") {
        // Get agents for client's projects
        const { data: agents } = await supabase
          .from("agents_ia")
          .select(`
            id, nom_agent, actif, mission, limites, instructions,
            role_crewai, goal_crewai, backstory_crewai,
            allow_delegation, max_iter, max_rpm, tools_crewai, config_crewai,
            version, updated_at
          `)
          .in("projet_id", projetIds)
          .eq("actif", true);

        payload.agents = agents || [];
      }

      if (syncType === "full" || syncType === "crews" || syncType === "config") {
        // Get crews
        const { data: crews } = await supabase
          .from("crews_crewai")
          .select(`
            id, nom_crew, description, actif, process, is_verbose, use_memory, config,
            crew_agents (
              id, agent_id, ordre,
              agents_ia (id, nom_agent, role_crewai)
            )
          `)
          .eq("client_id", clientId)
          .eq("actif", true);

        payload.crews = crews || [];
      }

      if (syncType === "full" || syncType === "tasks" || syncType === "config") {
        // Get tasks
        const { data: tasks } = await supabase
          .from("tasks_crewai")
          .select("*")
          .in("crew_id", payload.crews?.map((c: any) => c.id) || []);

        payload.tasks = tasks || [];
      }

      if (syncType === "full" || syncType === "keys") {
        // Get active API keys for sync
        const { data: apiKeys } = await supabase
          .from("cles_api")
          .select("id, cle, statut, scope, agent_id, crew_id, rate_limit_rpm, date_expiration")
          .eq("client_id", clientId)
          .neq("statut", "resiliee");

        payload.api_keys = apiKeys || [];
      }

      // Calculate config hash
      const configString = JSON.stringify(payload);
      const encoder = new TextEncoder();
      const data = encoder.encode(configString);
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const configHash = hashArray.map(b => b.toString(16).padStart(2, "0")).join("").substring(0, 16);

      payload.config_version = configHash;
      payload.synced_at = new Date().toISOString();
      payload.ollama_model = client.ollama_model;

      // Build mTLS headers
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (client.crewai_cert_client) {
        headers["X-Client-Cert"] = btoa(client.crewai_cert_client);
      }
      if (client.crewai_cert_ca) {
        headers["X-CA-Cert"] = btoa(client.crewai_cert_ca);
      }
      if (client.crewai_key_client_secret) {
        headers["X-Client-Key"] = btoa(client.crewai_key_client_secret);
      }

      // Send to client's Flask server
      console.log(`Syncing config to ${client.crewai_endpoint}/api/config/sync`);
      
      const syncResponse = await fetch(`${client.crewai_endpoint}/api/config/sync`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const responseData = await syncResponse.json();
      const latencyMs = Date.now() - startTime;

      if (!syncResponse.ok) {
        throw new Error(responseData.error || `Sync failed with status ${syncResponse.status}`);
      }

      // Update sync log
      if (syncLog) {
        await supabase
          .from("sync_logs")
          .update({
            status: "success",
            payload: { summary: { agents: payload.agents?.length, crews: payload.crews?.length, tasks: payload.tasks?.length } },
            response: { ...responseData, latency_ms: latencyMs },
            completed_at: new Date().toISOString(),
          })
          .eq("id", syncLog.id);
      }

      // Update agent deployments
      if (payload.agents) {
        for (const agent of payload.agents) {
          const { data: proj } = await supabase
            .from("agents_ia")
            .select("projet_id")
            .eq("id", agent.id)
            .single();

          if (proj) {
            await supabase
              .from("agent_deployments")
              .upsert({
                agent_id: agent.id,
                client_id: clientId,
                version_deployed: agent.version || "1.0",
                config_hash: configHash,
                status: "deployed",
                deployed_at: new Date().toISOString(),
                last_sync_at: new Date().toISOString(),
              }, { onConflict: "agent_id,client_id" });
          }
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          syncId: syncLog?.id,
          configVersion: configHash,
          synced: {
            agents: payload.agents?.length || 0,
            crews: payload.crews?.length || 0,
            tasks: payload.tasks?.length || 0,
            apiKeys: payload.api_keys?.length || 0,
          },
          latencyMs,
          serverResponse: responseData,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } catch (syncError: any) {
      console.error("Sync error:", syncError);

      // Update sync log with error
      if (syncLog) {
        await supabase
          .from("sync_logs")
          .update({
            status: "failed",
            error_message: syncError.message,
            completed_at: new Date().toISOString(),
          })
          .eq("id", syncLog.id);
      }

      return new Response(
        JSON.stringify({
          success: false,
          error: syncError.message,
          syncId: syncLog?.id,
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

  } catch (error: any) {
    console.error("Error in crewai-sync-config:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
