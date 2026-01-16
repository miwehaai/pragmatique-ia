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

    // Validate API key
    const { data: keyData, error: keyError } = await supabase
      .from("cles_api")
      .select(`
        id, client_id, projet_id, active, statut,
        date_expiration, agent_id, crew_id, scope, rate_limit_rpm
      `)
      .eq("cle", apiKey)
      .single();

    if (keyError || !keyData) {
      return new Response(
        JSON.stringify({ error: "Invalid API key" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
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

      // If client has CrewAI endpoint, call it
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
            source = "api";
            
            // Extract metrics from response
            ollamaMetrics = crewaiData.metrics || crewaiData.ollama_metrics || {};
          } else {
            const errorText = await crewaiResponse.text();
            
            // Log error metrics
            const latencyMs = Date.now() - startTime;
            await logOllamaMetrics(supabase, {
              clientId: keyData.client_id,
              agentId,
              modelName,
              source: "api",
              totalLatencyMs: latencyMs,
              status: "error",
              errorType: "http_error",
              errorMessage: errorText.substring(0, 500),
              endpoint: "/chat",
            });
            
            throw new Error("CrewAI server error");
          }
        } catch (e) {
          console.error("CrewAI call failed:", e);
          // Fallback below
        }
      }

      // Fallback to Lovable AI
      if (!result) {
        const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
        if (lovableApiKey) {
          const systemPrompt = `Tu es ${agent.nom_agent}. ${agent.role_crewai || ""}\n\nObjectif: ${agent.goal_crewai || agent.mission || ""}\n\nBackground: ${agent.backstory_crewai || ""}\n\nInstructions: ${agent.instructions || ""}`;

          const aiResponse = await fetch("https://api.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${lovableApiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash",
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: body.prompt }
              ],
              max_tokens: 2000,
            }),
          });

          if (aiResponse.ok) {
            const aiData = await aiResponse.json();
            result = {
              response: aiData.choices?.[0]?.message?.content,
              agent: agent.nom_agent,
              source: "lovable-ai",
              model: "gemini-2.5-flash",
            };
            modelName = "gemini-2.5-flash";
            source = "lovable_ai";
            
            // Extract usage metrics
            if (aiData.usage) {
              ollamaMetrics = {
                prompt_tokens: aiData.usage.prompt_tokens,
                completion_tokens: aiData.usage.completion_tokens,
                total_tokens: aiData.usage.total_tokens,
              };
            }
          }
        }
      }

      if (!result) {
        result = { error: "No AI backend available" };
      } else {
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

      if (!client.crewai_endpoint) {
        return new Response(
          JSON.stringify({ error: "CrewAI server not configured for this client" }),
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

        const latencyMs = Date.now() - startTime;

        if (crewaiResponse.ok) {
          result = await crewaiResponse.json();
          result.crew = crew.nom_crew;
          result.source = "crewai";
          
          // Extract metrics
          ollamaMetrics = result.metrics || result.ollama_metrics || {};
          
          // Log success metrics
          await logOllamaMetrics(supabase, {
            clientId: keyData.client_id,
            crewId,
            modelName,
            source: "api",
            metrics: ollamaMetrics,
            totalLatencyMs: latencyMs,
            status: "success",
            endpoint: "/crew/execute",
          });
        } else {
          const errorText = await crewaiResponse.text();
          
          // Log error metrics
          await logOllamaMetrics(supabase, {
            clientId: keyData.client_id,
            crewId,
            modelName,
            source: "api",
            totalLatencyMs: latencyMs,
            status: "error",
            errorType: "http_error",
            errorMessage: errorText.substring(0, 500),
            endpoint: "/crew/execute",
          });
          
          return new Response(
            JSON.stringify({ error: "Crew execution failed", details: errorText }),
            { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      } catch (fetchError: any) {
        const latencyMs = Date.now() - startTime;
        const errorMessage = String(fetchError);
        
        // Log connection error
        await logOllamaMetrics(supabase, {
          clientId: keyData.client_id,
          crewId,
          modelName,
          source: "api",
          totalLatencyMs: latencyMs,
          status: errorMessage.includes("timeout") ? "timeout" : "error",
          errorType: "connection",
          errorMessage: errorMessage.substring(0, 500),
          endpoint: "/crew/execute",
        });
        
        return new Response(
          JSON.stringify({ error: "Failed to connect to CrewAI server", details: errorMessage }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      endpoint = "/crew/execute";

    } else {
      return new Response(
        JSON.stringify({ 
          error: "Not found",
          availableEndpoints: [
            "GET /status",
            "POST /chat",
            "POST /crew/execute"
          ]
        }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const latencyMs = Date.now() - startTime;

    // Log request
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
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Error in crewai-api:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
