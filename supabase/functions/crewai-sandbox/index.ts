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

interface ToolConfig {
  code: string;
  name: string;
  category: string;
  endpoint: string | null;
  config: Record<string, unknown> | null;
  credentials: Record<string, string>;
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
      const { count } = await supabase
        .from("licences")
        .select("id", { count: "exact", head: true })
        .eq("client_id", clientId);
      
      if (count === 0) {
        return { valid: true };
      }
      
      return { valid: false, error: "Aucune licence active", code: "NO_LICENCE" };
    }

    // Check admin suspension (kill switch)
    if (licence.bloque_admin) {
      if (licence.grace_period_fin && new Date(licence.grace_period_fin) > new Date()) {
        return {
          valid: true,
          gracePeriodEnds: licence.grace_period_fin,
          error: `Le service sera suspendu le ${new Date(licence.grace_period_fin).toLocaleDateString('fr-FR')}`
        };
      }
      return {
        valid: false,
        error: licence.motif_suspension || "Licence suspendue",
        code: "LICENCE_SUSPENDED"
      };
    }

    // Check expiration
    if (licence.date_fin && new Date(licence.date_fin) < new Date()) {
      return {
        valid: false,
        error: "Licence expirée",
        code: "LICENCE_EXPIRED"
      };
    }

    return { valid: true };
  } catch (e) {
    console.error("Error checking licence:", e);
    return { valid: true };
  }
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

// Get tools with secrets for an agent
async function getAgentTools(
  supabase: any,
  clientId: string,
  agentId: string
): Promise<ToolConfig[]> {
  // Check if agent is deployed with tool assignments
  const { data: deployedAgent, error: deployedError } = await supabase
    .from("client_deployed_agents")
    .select("tools_assignes")
    .eq("client_id", clientId)
    .eq("library_agent_id", agentId)
    .eq("actif", true)
    .maybeSingle();

  if (deployedError || !deployedAgent || !deployedAgent.tools_assignes) {
    return [];
  }

  const toolIds = deployedAgent.tools_assignes;
  if (toolIds.length === 0) {
    return [];
  }

  // Get tools with their templates
  const { data: tools, error: toolsError } = await supabase
    .from("client_tools")
    .select(`
      id, nom, categorie, endpoint_url, config_public,
      template:tool_templates(code)
    `)
    .eq("client_id", clientId)
    .in("id", toolIds)
    .eq("actif", true)
    .eq("is_configured", true);

  if (toolsError || !tools) {
    console.error("Failed to fetch client tools:", toolsError);
    return [];
  }

  // Get secrets for these tools (using service role - bypasses RLS)
  const { data: secrets, error: secretsError } = await supabase
    .from("client_tool_secrets")
    .select("tool_id, secret_name, encrypted_value")
    .eq("client_id", clientId)
    .in("tool_id", toolIds);

  if (secretsError) {
    console.error("Failed to fetch tool secrets:", secretsError);
  }

  // Build tool configurations with decrypted secrets
  return tools.map((tool: any) => {
    const toolSecrets: Record<string, string> = {};
    
    if (secrets) {
      const toolSecretsData = secrets.filter((s: any) => s.tool_id === tool.id);
      for (const secret of toolSecretsData) {
        try {
          // Decode base64 (in production, use proper decryption)
          toolSecrets[secret.secret_name] = atob(secret.encrypted_value);
        } catch (e) {
          console.error(`Failed to decode secret ${secret.secret_name}:`, e);
        }
      }
    }

    return {
      code: tool.template?.code || tool.nom.toLowerCase().replace(/\s+/g, '_'),
      name: tool.nom,
      category: tool.categorie,
      endpoint: tool.endpoint_url,
      config: tool.config_public,
      credentials: toolSecrets,
    };
  });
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

    // ===== PRIORITY CHECK 1: Licence check (kill switch) =====
    const licenceCheck = await checkClientLicence(supabase, clientUser.client_id);
    if (!licenceCheck.valid) {
      console.log(`Licence check failed for client ${clientUser.client_id}: ${licenceCheck.code}`);
      return new Response(
        JSON.stringify({ 
          error: "Accès IA suspendu",
          reason: licenceCheck.error,
          code: licenceCheck.code,
          gracePeriodEnds: licenceCheck.gracePeriodEnds
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ===== PRIORITY CHECK 2: Admin block on API keys =====
    const { data: blockedKey } = await supabase
      .from("cles_api")
      .select("id, motif_blocage, date_blocage")
      .eq("client_id", clientUser.client_id)
      .eq("bloque_admin", true)
      .limit(1)
      .maybeSingle();

    if (blockedKey) {
      console.log(`Client ${clientUser.client_id} has blocked API key: ${blockedKey.id}`);
      return new Response(
        JSON.stringify({ 
          error: "Votre accès IA est suspendu",
          reason: blockedKey.motif_blocage || "Compte suspendu par l'administrateur",
          code: "ADMIN_BLOCKED",
          blockedAt: blockedKey.date_blocage
        }),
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

    // Get tools assigned to this agent with their secrets
    const agentTools = await getAgentTools(supabase, clientUser.client_id, agentId);
    console.log(`Agent ${agent.nom_agent} has ${agentTools.length} configured tools`);

    const startTime = Date.now();
    let response: any;
    let source: "crewai" | "ollama_central" = "ollama_central";
    let modelName = client?.ollama_model || "mistral";
    let ollamaMetrics: OllamaMetrics = {};

    // Priority 1: If agent is deployed and client has CrewAI endpoint, use it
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
            business_tools: agentTools, // Inject tools with credentials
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
          
          // Don't throw - fall through to central Ollama
          console.log("Client CrewAI server failed, trying central Ollama server...");
        }
      } catch (crewaiError: any) {
        console.error("Failed to call client CrewAI server:", crewaiError);
        // Fall through to central Ollama
      }
    }

    // Priority 2: Use central Ollama server
    if (!response) {
      const ollamaConfig = await getOllamaCentralConfig(supabase);
      
      if (!ollamaConfig || !ollamaConfig.enabled) {
        const latencyMs = Date.now() - startTime;
        await logOllamaMetrics(supabase, {
          clientId: clientUser.client_id,
          agentId,
          modelName: "none",
          source: "sandbox",
          totalLatencyMs: latencyMs,
          status: "error",
          errorType: "config_missing",
          errorMessage: "No Ollama server configured (neither client nor central)",
          endpoint: "/api/agent/chat",
        });

        return new Response(
          JSON.stringify({ 
            error: "Aucun serveur Ollama disponible",
            message: "Ni le serveur client ni le serveur central Ollama ne sont configurés ou disponibles."
          }),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get Ollama credentials for Basic authentication
      const OLLAMA_USER = Deno.env.get("OLLAMA_USER");
      const OLLAMA_PASSWORD = Deno.env.get("OLLAMA_PASSWORD");
      const basicAuth = OLLAMA_USER && OLLAMA_PASSWORD ? btoa(`${OLLAMA_USER}:${OLLAMA_PASSWORD}`) : null;
      console.log(`Using central Ollama server: ${ollamaConfig.endpoint} with model: ${ollamaConfig.model}, auth: ${basicAuth ? 'basic' : 'none'}`);
      modelName = ollamaConfig.model;

      try {
        // Load agent model config for dynamic generation parameters
        const { data: agentModelConfig } = await supabase
          .from("agent_model_configs")
          .select("custom_params")
          .eq("agent_id", agentId)
          .eq("is_primary", true)
          .maybeSingle();

        // Extract generation params from agent config
        const customParams = agentModelConfig?.custom_params || {};
        const genParams = {
          temperature: customParams.temperature ?? 0.7,
          max_tokens: customParams.max_tokens ?? 4096,
          num_ctx: customParams.num_ctx ?? 8192,
        };

        console.log(`Sandbox using agent config: temp=${genParams.temperature}, num_predict=${genParams.max_tokens}, num_ctx=${genParams.num_ctx}`);

        // Build system prompt from agent config, including tools information
        let toolsDescription = "";
        if (agentTools.length > 0) {
          toolsDescription = `\n\nOutils disponibles:\n${agentTools.map(t => 
            `- ${t.name} (${t.category}): ${t.endpoint || 'API interne'}`
          ).join('\n')}`;
        }

        const systemPrompt = `Tu es ${agent.nom_agent}, un agent IA avec les caractéristiques suivantes:

Rôle: ${agent.role_crewai || "Assistant IA"}
Objectif: ${agent.goal_crewai || agent.mission || "Aider l'utilisateur"}
Background: ${agent.backstory_crewai || ""}

Instructions: ${agent.instructions || "Réponds de manière professionnelle et utile."}

Limites: ${agent.limites || "Aucune limite spécifique."}${toolsDescription}`;

        const ollamaResponse = await fetch(`${ollamaConfig.endpoint}/api/chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(basicAuth && { "Authorization": `Basic ${basicAuth}` }),
          },
          body: JSON.stringify({
            model: ollamaConfig.model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: prompt }
            ],
            stream: false,
            options: {
              temperature: genParams.temperature,
              num_predict: genParams.max_tokens,
              num_ctx: genParams.num_ctx,
            }
          }),
        });

        if (ollamaResponse.ok) {
          const ollamaData = await ollamaResponse.json();
          response = {
            output: ollamaData.message?.content || "Pas de réponse",
            agent: agent.nom_agent,
            model: ollamaConfig.model,
          };
          source = "ollama_central";
          
          // Extract metrics from Ollama response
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
          console.error("Central Ollama server error:", errorText);
          
          const latencyMs = Date.now() - startTime;
          
          // Handle authentication errors specifically
          if (ollamaResponse.status === 401 || ollamaResponse.status === 403) {
            console.error("Ollama authentication failed - check OLLAMA_PASSWORD secret");
            await logOllamaMetrics(supabase, {
              clientId: clientUser.client_id,
              agentId,
              modelName,
              source: "sandbox",
              totalLatencyMs: latencyMs,
              status: "error",
              errorType: "auth_failed",
              errorMessage: "Authentication failed (401/403)",
              endpoint: "/api/chat",
            });

            return new Response(
              JSON.stringify({ 
                error: "Authentification Ollama échouée",
                message: "Le serveur Ollama refuse la connexion. Vérifiez la configuration d'authentification."
              }),
              { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          
          await logOllamaMetrics(supabase, {
            clientId: clientUser.client_id,
            agentId,
            modelName,
            source: "sandbox",
            totalLatencyMs: latencyMs,
            status: "error",
            errorType: "http_error",
            errorMessage: errorText.substring(0, 500),
            endpoint: "/api/chat",
          });

          return new Response(
            JSON.stringify({ 
              error: "Serveur Ollama central indisponible",
              message: `Le serveur Ollama central (${ollamaConfig.endpoint}) a retourné une erreur.`
            }),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      } catch (ollamaError: any) {
        console.error("Failed to connect to central Ollama server:", ollamaError);
        
        const latencyMs = Date.now() - startTime;
        await logOllamaMetrics(supabase, {
          clientId: clientUser.client_id,
          agentId,
          modelName,
          source: "sandbox",
          totalLatencyMs: latencyMs,
          status: "error",
          errorType: "connection",
          errorMessage: ollamaError.message?.substring(0, 500) || "Connection failed",
          endpoint: "/api/chat",
        });

        return new Response(
          JSON.stringify({ 
            error: "Impossible de joindre le serveur Ollama central",
            message: `Échec de la connexion au serveur Ollama central. Vérifiez que le serveur est accessible.`
          }),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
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
    await supabase.from("tests_sandbox").insert({
      agent_id: agentId,
      client_id: clientUser.client_id,
      prompt,
      reponse: response.output || response.response || "",
      duree_ms: latencyMs,
      source,
      model: modelName,
    });

    return new Response(
      JSON.stringify({
        output: response.output || response.response,
        agent: agent.nom_agent,
        model: modelName,
        source,
        durationMs: latencyMs,
        deployed: deployment?.status === "deployed",
        toolsUsed: agentTools.length,
        licenceWarning: licenceCheck.gracePeriodEnds ? licenceCheck.error : undefined,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Sandbox error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
