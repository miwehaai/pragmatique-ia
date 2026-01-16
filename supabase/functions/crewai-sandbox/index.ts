import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SandboxRequest {
  agentId: string;
  prompt: string;
  context?: Record<string, any>;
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

    // Verify user
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get user's client
    const { data: clientUser } = await supabase
      .from("utilisateurs_client")
      .select("client_id")
      .eq("user_id", user.id)
      .single();

    if (!clientUser) {
      return new Response(
        JSON.stringify({ error: "User not associated with a client" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { agentId, prompt, context }: SandboxRequest = await req.json();

    if (!agentId || !prompt) {
      return new Response(
        JSON.stringify({ error: "agentId and prompt are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get agent details
    const { data: agent, error: agentError } = await supabase
      .from("agents_ia")
      .select(`
        id, nom_agent, actif, mission, limites, instructions,
        role_crewai, goal_crewai, backstory_crewai,
        projet_id
      `)
      .eq("id", agentId)
      .single();

    if (agentError || !agent) {
      return new Response(
        JSON.stringify({ error: "Agent not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify agent belongs to client's project
    const { data: projet } = await supabase
      .from("projets")
      .select("client_id")
      .eq("id", agent.projet_id)
      .single();

    if (!projet || projet.client_id !== clientUser.client_id) {
      return new Response(
        JSON.stringify({ error: "Access denied to this agent" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if agent is deployed
    const { data: deployment } = await supabase
      .from("agent_deployments")
      .select("status, config_hash, deployed_at")
      .eq("agent_id", agentId)
      .eq("client_id", clientUser.client_id)
      .single();

    // Get client configuration
    const { data: client } = await supabase
      .from("clients")
      .select("crewai_endpoint, crewai_cert_client, crewai_cert_ca, crewai_key_client_secret, ollama_model")
      .eq("id", clientUser.client_id)
      .single();

    const startTime = Date.now();
    let response: any;
    let source: "crewai" | "lovable_ai" | "sandbox" = "sandbox";
    let modelName = client?.ollama_model || "mistral";
    let ollamaMetrics: OllamaMetrics = {};

    // If agent is deployed and client has CrewAI endpoint, use it
    if (deployment?.status === "deployed" && client?.crewai_endpoint) {
      try {
        console.log(`Calling deployed agent at ${client.crewai_endpoint}/api/agent/chat`);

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

        const crewaiResponse = await fetch(`${client.crewai_endpoint}/api/agent/chat`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            agent_id: agentId,
            prompt,
            context,
            ollama_model: client.ollama_model,
          }),
        });

        if (crewaiResponse.ok) {
          response = await crewaiResponse.json();
          source = "crewai";
          
          // Extract metrics from response
          ollamaMetrics = response.metrics || response.ollama_metrics || {};
        } else {
          const errorText = await crewaiResponse.text();
          console.error("CrewAI server error:", errorText);
          
          // Log error metrics
          const latencyMs = Date.now() - startTime;
          await logOllamaMetrics(supabase, {
            clientId: clientUser.client_id,
            agentId,
            modelName,
            source: "sandbox",
            totalLatencyMs: latencyMs,
            status: "error",
            errorType: "http_error",
            errorMessage: errorText.substring(0, 500),
            endpoint: "/api/agent/chat",
          });
          
          throw new Error("CrewAI server error");
        }
      } catch (crewaiError: any) {
        console.error("Failed to call CrewAI server, falling back to local:", crewaiError);
        // Fall through to local processing
      }
    }

    // Fallback: Build local response based on agent config
    if (!response) {
      // Use the Lovable AI endpoint as fallback
      const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
      
      if (lovableApiKey) {
        try {
          const systemPrompt = `Tu es ${agent.nom_agent}, un agent IA avec les caractéristiques suivantes:

Rôle: ${agent.role_crewai || "Assistant IA"}
Objectif: ${agent.goal_crewai || agent.mission || "Aider l'utilisateur"}
Background: ${agent.backstory_crewai || ""}

Instructions: ${agent.instructions || "Réponds de manière professionnelle et utile."}

Limites: ${agent.limites || "Aucune limite spécifique."}`;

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
                { role: "user", content: prompt }
              ],
              max_tokens: 2000,
            }),
          });

          if (aiResponse.ok) {
            const aiData = await aiResponse.json();
            response = {
              output: aiData.choices?.[0]?.message?.content || "Pas de réponse",
              agent: agent.nom_agent,
              model: "gemini-2.5-flash",
            };
            source = "lovable_ai";
            modelName = "gemini-2.5-flash";
            
            // Extract usage metrics from Lovable AI response
            if (aiData.usage) {
              ollamaMetrics = {
                prompt_tokens: aiData.usage.prompt_tokens,
                completion_tokens: aiData.usage.completion_tokens,
                total_tokens: aiData.usage.total_tokens,
              };
            }
          }
        } catch (aiError) {
          console.error("Lovable AI fallback error:", aiError);
        }
      }
    }

    // Final fallback
    if (!response) {
      response = {
        output: `[Mode simulation] Agent ${agent.nom_agent} traite la demande: "${prompt.substring(0, 100)}..."

Basé sur ma mission: ${agent.mission || "Non définie"}
Et mes instructions: ${agent.instructions || "Non définies"}

Je suis prêt à vous aider. Ce message est une simulation car le serveur CrewAI n'est pas disponible.`,
        agent: agent.nom_agent,
        simulated: true,
      };
      modelName = "simulation";
    }

    const latencyMs = Date.now() - startTime;

    // Log Ollama metrics
    await logOllamaMetrics(supabase, {
      clientId: clientUser.client_id,
      agentId,
      modelName,
      source,
      metrics: ollamaMetrics,
      totalLatencyMs: latencyMs,
      status: "success",
      endpoint: "/api/agent/chat",
    });

    // Save test to sandbox history
    await supabase
      .from("tests_sandbox")
      .insert({
        agent_id: agentId,
        prompt,
        response: response.output,
        execution_time_ms: latencyMs,
      });

    return new Response(
      JSON.stringify({
        success: true,
        response: response.output,
        metadata: {
          agent: agent.nom_agent,
          agentId,
          source,
          deployed: deployment?.status === "deployed",
          deployedAt: deployment?.deployed_at,
          latencyMs,
          model: response.model || modelName,
          simulated: response.simulated || false,
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Error in crewai-sandbox:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
