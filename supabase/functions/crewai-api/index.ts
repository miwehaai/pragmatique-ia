import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key",
};

interface ChatRequest {
  prompt: string;
  agentId?: string;
  context?: Record<string, any>;
}

interface CrewExecuteRequest {
  crewId: string;
  inputs: Record<string, any>;
}

interface OllamaMetrics {
  inference_time_ms?: number;
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

interface LicenceCheckResult {
  valid: boolean;
  error?: string;
  code?: string;
  gracePeriodEnds?: string;
  licenceExpiresAt?: string;
}

// Helper function to check client licence (kill switch)
async function checkClientLicence(
  supabase: any,
  clientId: string
): Promise<LicenceCheckResult> {
  try {
    const { data: licence, error } = await supabase
      .from("licences")
      .select("id, actif, date_fin, bloque_admin, motif_suspension, grace_period_fin")
      .eq("client_id", clientId)
      .eq("actif", true)
      .order("date_fin", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();

    // No active licence found - allow if no licence system is set up
    if (!licence) {
      // Check if any licence exists for this client
      const { count } = await supabase
        .from("licences")
        .select("id", { count: "exact", head: true })
        .eq("client_id", clientId);
      
      // If no licences exist at all, allow (licence system not used for this client)
      if (count === 0) {
        return { valid: true };
      }
      
      return { valid: false, error: "No active licence", code: "NO_LICENCE" };
    }

    // Check admin suspension (kill switch)
    if (licence.bloque_admin) {
      // Check grace period
      if (licence.grace_period_fin && new Date(licence.grace_period_fin) > new Date()) {
        return {
          valid: true,
          gracePeriodEnds: licence.grace_period_fin,
          error: `Service will be suspended on ${licence.grace_period_fin}`
        };
      }
      return {
        valid: false,
        error: licence.motif_suspension || "Licence suspended",
        code: "LICENCE_SUSPENDED"
      };
    }

    // Check expiration
    if (licence.date_fin && new Date(licence.date_fin) < new Date()) {
      return {
        valid: false,
        error: "Licence expired",
        code: "LICENCE_EXPIRED",
        licenceExpiresAt: licence.date_fin
      };
    }

    return { valid: true, licenceExpiresAt: licence.date_fin };
  } catch (e) {
    console.error("Error checking licence:", e);
    // On error, allow through (fail open for now)
    return { valid: true };
  }
}

// Helper function to log Ollama metrics
async function logOllamaMetrics(
  supabase: any,
  params: {
    clientId: string;
    agentId?: string;
    crewId?: string;
    modelName: string;
    source: string;
    metrics?: OllamaMetrics;
    totalLatencyMs: number;
    status: "success" | "error" | "timeout";
    errorType?: string;
    errorMessage?: string;
    endpoint: string;
  }
) {
  try {
    await supabase.from("ollama_metrics").insert({
      client_id: params.clientId,
      agent_id: params.agentId || null,
      crew_id: params.crewId || null,
      model_name: params.modelName,
      source: params.source,
      prompt_tokens: params.metrics?.prompt_tokens || null,
      completion_tokens: params.metrics?.completion_tokens || null,
      total_tokens: params.metrics?.total_tokens || null,
      inference_time_ms: params.metrics?.inference_time_ms || null,
      total_latency_ms: params.totalLatencyMs,
      status: params.status,
      error_type: params.errorType || null,
      error_message: params.errorMessage || null,
      endpoint: params.endpoint,
    });
  } catch (e) {
    console.error("Failed to log Ollama metrics:", e);
  }
}

// Get central Ollama configuration
async function getOllamaCentralConfig(supabase: any): Promise<{
  endpoint: string;
  model: string;
  enabled: boolean;
} | null> {
  try {
    const { data, error } = await supabase
      .from('company_settings')
      .select('ollama_central_endpoint, ollama_central_model, ollama_central_enabled')
      .limit(1)
      .single();

    if (error || !data) {
      console.error('Failed to get Ollama central config:', error);
      return null;
    }

    return {
      endpoint: data.ollama_central_endpoint || 'https://ollama.i-a.partners',
      model: data.ollama_central_model || 'mistral',
      enabled: data.ollama_central_enabled ?? true,
    };
  } catch (e) {
    console.error('Error fetching Ollama config:', e);
    return null;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const path = url.pathname.replace("/crewai-api", "");

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get API key from header
    const apiKey = req.headers.get("X-API-Key");

    if (!apiKey) {
      return new Response(
        JSON.stringify({ 
          error: "API key required", 
          message: "Include X-API-Key header with your API key" 
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate API key - include admin block fields
    const { data: keyData, error: keyError } = await supabase
      .from("cles_api")
      .select(`
        id, client_id, projet_id, active, statut,
        date_expiration, agent_id, crew_id, scope, rate_limit_rpm,
        bloque_admin, motif_blocage, date_blocage
      `)
      .eq("cle", apiKey)
      .single();

    if (keyError || !keyData) {
      return new Response(
        JSON.stringify({ error: "Invalid API key" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ===== PRIORITY CHECK 1: Admin block on API key =====
    if (keyData.bloque_admin) {
      console.log(`API key ${keyData.id} blocked by admin: ${keyData.motif_blocage}`);
      return new Response(
        JSON.stringify({ 
          error: "API key blocked by administrator",
          reason: keyData.motif_blocage || "Account suspended",
          code: "ADMIN_BLOCKED",
          blockedAt: keyData.date_blocage
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ===== PRIORITY CHECK 2: Licence check (kill switch) =====
    const licenceCheck = await checkClientLicence(supabase, keyData.client_id);
    if (!licenceCheck.valid) {
      console.log(`Licence check failed for client ${keyData.client_id}: ${licenceCheck.code}`);
      return new Response(
        JSON.stringify({ 
          error: "Service unavailable - licence issue",
          reason: licenceCheck.error,
          code: licenceCheck.code,
          gracePeriodEnds: licenceCheck.gracePeriodEnds
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check key status
    if (!keyData.active || keyData.statut !== "active") {
      return new Response(
        JSON.stringify({ error: `API key is ${keyData.statut || "inactive"}` }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check expiration
    if (new Date(keyData.date_expiration) < new Date()) {
      await supabase.from("cles_api").update({ statut: "expiree" }).eq("id", keyData.id);
      return new Response(
        JSON.stringify({ error: "API key has expired" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check rate limit
    const rateLimit = keyData.rate_limit_rpm || 60;
    const { data: withinLimit } = await supabase
      .rpc("check_api_rate_limit", { p_api_key_id: keyData.id, p_rate_limit: rateLimit });

    if (!withinLimit) {
      return new Response(
        JSON.stringify({ 
          error: "Rate limit exceeded", 
          retryAfter: 60,
          limit: rateLimit 
        }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get client config
    const { data: client } = await supabase
      .from("clients")
      .select("id, nom_entreprise, crewai_endpoint, crewai_cert_client, crewai_cert_ca, crewai_key_client_secret, ollama_model")
      .eq("id", keyData.client_id)
      .single();

    if (!client) {
      return new Response(
        JSON.stringify({ error: "Client not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const startTime = Date.now();
    let result: any;
    let endpoint: string = "";
    let method: string = req.method;
    let modelName = client.ollama_model || "mistral";
    let ollamaMetrics: OllamaMetrics = {};
    let source = "api";

    // Route based on path
    if (path === "/status" || path === "" || path === "/") {
      // GET /status - Return API key status and limits
      const { count: requestCount } = await supabase
        .from("api_request_logs")
        .select("id", { count: "exact", head: true })
        .eq("api_key_id", keyData.id)
        .gte("created_at", new Date(Date.now() - 60000).toISOString());

      result = {
        status: "active",
        client: client.nom_entreprise,
        scope: keyData.scope,
        permissions: {
          agentId: keyData.agent_id,
          crewId: keyData.crew_id,
        },
        rateLimit: {
          limit: rateLimit,
          remaining: Math.max(0, rateLimit - (requestCount || 0)),
          window: "1 minute",
        },
        expiresAt: keyData.date_expiration,
        hasCrewAIServer: !!client.crewai_endpoint,
        licenceStatus: {
          valid: licenceCheck.valid,
          gracePeriodEnds: licenceCheck.gracePeriodEnds,
          expiresAt: licenceCheck.licenceExpiresAt
        }
      };
      endpoint = "/status";

    } else if (path === "/chat" && req.method === "POST") {
      // POST /chat - Chat with an agent
      const body: ChatRequest = await req.json();
      
      if (!body.prompt) {
        return new Response(
          JSON.stringify({ error: "prompt is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Determine which agent to use
      let agentId = body.agentId || keyData.agent_id;
      
      if (!agentId) {
        // Get first active agent for client
        const { data: projets } = await supabase
          .from("projets")
          .select("id")
          .eq("client_id", keyData.client_id);
        
        if (projets?.length) {
          const { data: agent } = await supabase
            .from("agents_ia")
            .select("id")
            .in("projet_id", projets.map(p => p.id))
            .eq("actif", true)
            .limit(1)
            .single();
          
          agentId = agent?.id;
        }
      }

      if (!agentId) {
        return new Response(
          JSON.stringify({ error: "No agent available. Specify agentId or configure a default agent." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check scope permissions
      if (keyData.scope === "crew_only") {
        return new Response(
          JSON.stringify({ error: "This API key only allows crew execution, not direct chat" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check if specific agent is allowed
      if (keyData.agent_id && keyData.agent_id !== agentId) {
        return new Response(
          JSON.stringify({ error: "This API key is restricted to a specific agent" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get agent
      const { data: agent } = await supabase
        .from("agents_ia")
        .select("id, nom_agent, role_crewai, goal_crewai, backstory_crewai, mission, instructions, limites")
        .eq("id", agentId)
        .single();

      if (!agent) {
        return new Response(
          JSON.stringify({ error: "Agent not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Priority 1: If client has CrewAI endpoint, call it
      if (client.crewai_endpoint) {
        try {
          const headers: Record<string, string> = { "Content-Type": "application/json" };
          if (client.crewai_cert_client) headers["X-Client-Cert"] = btoa(client.crewai_cert_client);
          if (client.crewai_cert_ca) headers["X-CA-Cert"] = btoa(client.crewai_cert_ca);
          if (client.crewai_key_client_secret) headers["X-Client-Key"] = btoa(client.crewai_key_client_secret);

          const crewaiResponse = await fetch(`${client.crewai_endpoint}/api/agent/chat`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              agent_id: agentId,
              prompt: body.prompt,
              context: body.context,
              ollama_model: client.ollama_model,
            }),
          });

          if (crewaiResponse.ok) {
            const crewaiData = await crewaiResponse.json();
            result = {
              response: crewaiData.output || crewaiData.response,
              agent: agent.nom_agent,
              source: "crewai",
              model: crewaiData.model || client.ollama_model,
            };
            source = "crewai";
            
            // Extract metrics from response
            ollamaMetrics = crewaiData.metrics || crewaiData.ollama_metrics || {};
          } else {
            const errorText = await crewaiResponse.text();
            console.error("Client CrewAI server error:", errorText);
            // Fall through to central Ollama
          }
        } catch (e) {
          console.error("CrewAI call failed:", e);
          // Fall through to central Ollama
        }
      }

      // Priority 2: Use central Ollama server
      if (!result) {
        const ollamaConfig = await getOllamaCentralConfig(supabase);
        
        if (!ollamaConfig || !ollamaConfig.enabled) {
          const latencyMs = Date.now() - startTime;
          await logOllamaMetrics(supabase, {
            clientId: keyData.client_id,
            agentId,
            modelName: "none",
            source: "api",
            totalLatencyMs: latencyMs,
            status: "error",
            errorType: "config_missing",
            errorMessage: "No Ollama server configured",
            endpoint: "/chat",
          });

          return new Response(
            JSON.stringify({ error: "Aucun serveur Ollama disponible" }),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        modelName = ollamaConfig.model;
        const systemPrompt = `Tu es ${agent.nom_agent}. ${agent.role_crewai || ""}\n\nObjectif: ${agent.goal_crewai || agent.mission || ""}\n\nBackground: ${agent.backstory_crewai || ""}\n\nInstructions: ${agent.instructions || ""}`;

        try {
          const ollamaResponse = await fetch(`${ollamaConfig.endpoint}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              model: ollamaConfig.model,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: body.prompt }
              ],
              stream: false,
              options: { 
                temperature: 0.7, 
                num_predict: 4096,
                num_ctx: 8192,
              }
            }),
          });

          if (ollamaResponse.ok) {
            const ollamaData = await ollamaResponse.json();
            result = {
              response: ollamaData.message?.content,
              agent: agent.nom_agent,
              source: "ollama-central",
              model: ollamaConfig.model,
            };
            source = "ollama_central";
            
            // Extract Ollama metrics
            if (ollamaData.eval_count || ollamaData.prompt_eval_count) {
              ollamaMetrics = {
                prompt_tokens: ollamaData.prompt_eval_count,
                completion_tokens: ollamaData.eval_count,
                total_tokens: (ollamaData.prompt_eval_count || 0) + (ollamaData.eval_count || 0),
                inference_time_ms: ollamaData.eval_duration ? Math.round(ollamaData.eval_duration / 1000000) : undefined,
              };
            }
          } else {
            const errorText = await ollamaResponse.text();
            return new Response(
              JSON.stringify({ error: "Serveur Ollama central indisponible", details: errorText }),
              { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
        } catch (ollamaError: any) {
          return new Response(
            JSON.stringify({ error: "Impossible de joindre le serveur Ollama central", details: ollamaError.message }),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      if (result) {
        // Log success metrics for chat
        const latencyMs = Date.now() - startTime;
        await logOllamaMetrics(supabase, {
          clientId: keyData.client_id,
          agentId,
          modelName,
          source: "api",
          metrics: ollamaMetrics,
          totalLatencyMs: latencyMs,
          status: "success",
          endpoint: "/chat",
        });
      }

      endpoint = "/chat";

    } else if (path === "/crew/execute" && req.method === "POST") {
      // POST /crew/execute - Execute a crew
      const body: CrewExecuteRequest = await req.json();
      
      if (!body.crewId && !keyData.crew_id) {
        return new Response(
          JSON.stringify({ error: "crewId is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const crewId = body.crewId || keyData.crew_id;

      // Check scope permissions
      if (keyData.scope === "agent_only") {
        return new Response(
          JSON.stringify({ error: "This API key only allows agent chat, not crew execution" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check if specific crew is allowed
      if (keyData.crew_id && keyData.crew_id !== crewId) {
        return new Response(
          JSON.stringify({ error: "This API key is restricted to a specific crew" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get crew
      const { data: crew } = await supabase
        .from("crews_crewai")
        .select("id, nom_crew, client_id")
        .eq("id", crewId)
        .eq("actif", true)
        .single();

      if (!crew) {
        return new Response(
          JSON.stringify({ error: "Crew not found or inactive" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (crew.client_id !== keyData.client_id) {
        return new Response(
          JSON.stringify({ error: "Access denied to this crew" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Crew execution requires client's CrewAI server (can't run on central Ollama)
      if (!client.crewai_endpoint) {
        return new Response(
          JSON.stringify({ error: "L'exécution de Crew nécessite un serveur CrewAI dédié. Contactez l'administrateur." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Call crewai-proxy
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (client.crewai_cert_client) headers["X-Client-Cert"] = btoa(client.crewai_cert_client);
      if (client.crewai_cert_ca) headers["X-CA-Cert"] = btoa(client.crewai_cert_ca);
      if (client.crewai_key_client_secret) headers["X-Client-Key"] = btoa(client.crewai_key_client_secret);

      try {
        const crewaiResponse = await fetch(`${client.crewai_endpoint}/api/crew/execute`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            crew_id: crewId,
            inputs: body.inputs || {},
            ollama_model: client.ollama_model,
          }),
        });

        if (crewaiResponse.ok) {
          const crewaiData = await crewaiResponse.json();
          result = {
            success: true,
            crew: crew.nom_crew,
            result: crewaiData.result || crewaiData.output,
            logs: crewaiData.logs,
            source: "crewai",
          };
          
          // Extract metrics from response
          ollamaMetrics = crewaiData.metrics || crewaiData.ollama_metrics || {};
        } else {
          const errorText = await crewaiResponse.text();
          return new Response(
            JSON.stringify({ error: "Crew execution failed", details: errorText }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      } catch (crewError: any) {
        return new Response(
          JSON.stringify({ error: "Failed to connect to CrewAI server", details: crewError.message }),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      endpoint = "/crew/execute";

    } else {
      return new Response(
        JSON.stringify({ 
          error: "Not found",
          availableEndpoints: ["GET /status", "POST /chat", "POST /crew/execute"]
        }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Log API request
    const latencyMs = Date.now() - startTime;
    await supabase.from("api_request_logs").insert({
      api_key_id: keyData.id,
      endpoint,
      method,
      status_code: 200,
      response_time_ms: latencyMs,
    });

    // Increment usage
    await supabase.rpc("increment_api_key_usage", { p_api_key_id: keyData.id });

    return new Response(
      JSON.stringify({
        ...result,
        _meta: {
          latencyMs,
          timestamp: new Date().toISOString(),
        }
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("CrewAI API error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
