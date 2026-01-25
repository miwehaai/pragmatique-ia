import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CrewExecutionRequest {
  crewId: string;
  inputs?: Record<string, unknown>;
}

interface AgentConfig {
  id: string;
  nom_agent: string;
  role_crewai: string;
  goal_crewai: string;
  backstory_crewai: string;
  tools_crewai: string[];
  allow_delegation: boolean;
  max_iter: number;
  max_rpm: number | null;
  instructions: string | null;
}

interface TaskConfig {
  id: string;
  nom_task: string;
  description: string;
  expected_output: string | null;
  agent_id: string;
  ordre: number;
  async_execution: boolean;
  context_task_ids: string[];
}

interface CrewConfig {
  id: string;
  nom_crew: string;
  description: string | null;
  process: "sequential" | "hierarchical";
  is_verbose: boolean;
  use_memory: boolean;
  config: Record<string, unknown>;
}

interface ClientConfig {
  crewai_endpoint: string;
  crewai_cert_client: string | null;
  crewai_cert_ca: string | null;
  crewai_key_client_secret: string | null;
  ollama_model: string;
}

interface ToolConfig {
  id: string;
  nom: string;
  categorie: string;
  endpoint_url: string | null;
  config_public: Record<string, unknown> | null;
  template_code: string | null;
  secrets: Record<string, string>;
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
      
      return { valid: false, error: "No active licence", code: "NO_LICENCE" };
    }

    // Check admin suspension (kill switch)
    if (licence.bloque_admin) {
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
    crewId?: string;
    executionId?: string;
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
      crew_id: params.crewId || null,
      execution_id: params.executionId || null,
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

// Securely retrieve and decrypt tool secrets for a client
async function getToolsWithSecrets(
  supabase: any,
  clientId: string,
  toolIds: string[]
): Promise<ToolConfig[]> {
  if (!toolIds || toolIds.length === 0) {
    return [];
  }

  // Get tools with their templates
  const { data: tools, error: toolsError } = await supabase
    .from("client_tools")
    .select(`
      id, nom, categorie, endpoint_url, config_public, actif, is_configured,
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
    // Continue without secrets - some tools might not need them
  }

  // Build tool configurations with decrypted secrets
  const toolConfigs: ToolConfig[] = tools.map((tool: any) => {
    const toolSecrets: Record<string, string> = {};
    
    if (secrets) {
      // Find secrets for this tool and decode them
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
      id: tool.id,
      nom: tool.nom,
      categorie: tool.categorie,
      endpoint_url: tool.endpoint_url,
      config_public: tool.config_public,
      template_code: tool.template?.code || null,
      secrets: toolSecrets,
    };
  });

  // Log tool usage (without secrets)
  console.log(`Loaded ${toolConfigs.length} tools for client ${clientId}:`, 
    toolConfigs.map(t => ({ id: t.id, nom: t.nom, categorie: t.categorie }))
  );

  return toolConfigs;
}

// Get deployed agents with their assigned tools
async function getDeployedAgentsWithTools(
  supabase: any,
  clientId: string,
  agentIds: string[]
): Promise<Map<string, string[]>> {
  const agentToolsMap = new Map<string, string[]>();

  if (!agentIds || agentIds.length === 0) {
    return agentToolsMap;
  }

  // Check if agents are deployed for this client with tool assignments
  const { data: deployedAgents, error } = await supabase
    .from("client_deployed_agents")
    .select("library_agent_id, tools_assignes")
    .eq("client_id", clientId)
    .eq("actif", true);

  if (error) {
    console.error("Failed to fetch deployed agents:", error);
    return agentToolsMap;
  }

  // Map library agent IDs to their assigned tools
  for (const deployed of deployedAgents || []) {
    if (deployed.tools_assignes && deployed.tools_assignes.length > 0) {
      agentToolsMap.set(deployed.library_agent_id, deployed.tools_assignes);
    }
  }

  return agentToolsMap;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization header required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify user
    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid authorization" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { crewId, inputs = {} }: CrewExecutionRequest = await req.json();

    if (!crewId) {
      return new Response(
        JSON.stringify({ error: "crewId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get crew configuration
    const { data: crew, error: crewError } = await supabase
      .from("crews_crewai")
      .select("*")
      .eq("id", crewId)
      .eq("actif", true)
      .single();

    if (crewError || !crew) {
      return new Response(
        JSON.stringify({ error: "Crew not found or inactive" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const crewConfig: CrewConfig = crew;

    // ===== PRIORITY CHECK 1: Licence check (kill switch) =====
    const licenceCheck = await checkClientLicence(supabase, crew.client_id);
    if (!licenceCheck.valid) {
      console.log(`Licence check failed for client ${crew.client_id}: ${licenceCheck.code}`);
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

    // ===== PRIORITY CHECK 2: Admin block on API keys =====
    const { data: blockedKey } = await supabase
      .from("cles_api")
      .select("id, motif_blocage, date_blocage")
      .eq("client_id", crew.client_id)
      .eq("bloque_admin", true)
      .limit(1)
      .maybeSingle();

    if (blockedKey) {
      console.log(`Client ${crew.client_id} has blocked API key: ${blockedKey.id}`);
      return new Response(
        JSON.stringify({ 
          error: "Client account blocked",
          reason: blockedKey.motif_blocage || "Account suspended by administrator",
          code: "ADMIN_BLOCKED",
          blockedAt: blockedKey.date_blocage
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get client configuration
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("crewai_endpoint, crewai_cert_client, crewai_cert_ca, crewai_key_client_secret, ollama_model")
      .eq("id", crew.client_id)
      .single();

    if (clientError || !client) {
      return new Response(
        JSON.stringify({ error: "Client configuration not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const clientConfig: ClientConfig = client;
    const modelName = clientConfig.ollama_model || "mistral";

    if (!clientConfig.crewai_endpoint) {
      return new Response(
        JSON.stringify({ error: "CrewAI endpoint not configured for this client" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get crew agents
    const { data: crewAgents, error: crewAgentsError } = await supabase
      .from("crew_agents")
      .select(`
        ordre,
        agent:agents_ia (
          id, nom_agent, role_crewai, goal_crewai, backstory_crewai,
          tools_crewai, allow_delegation, max_iter, max_rpm, instructions
        )
      `)
      .eq("crew_id", crewId)
      .order("ordre");

    if (crewAgentsError) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch crew agents" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const agents: AgentConfig[] = (crewAgents || [])
      .filter((ca: any) => ca.agent !== null)
      .map((ca: any) => ca.agent as AgentConfig);

    // Get deployed agents with their assigned tools
    const agentIds = agents.map(a => a.id);
    const agentToolsMap = await getDeployedAgentsWithTools(supabase, crew.client_id, agentIds);

    // Collect all tool IDs needed by agents
    const allToolIds = new Set<string>();
    for (const toolIds of agentToolsMap.values()) {
      toolIds.forEach(id => allToolIds.add(id));
    }

    // Get tools with their secrets (securely)
    const toolsWithSecrets = await getToolsWithSecrets(
      supabase,
      crew.client_id,
      Array.from(allToolIds)
    );

    // Create a map for quick lookup
    const toolsMap = new Map<string, ToolConfig>();
    for (const tool of toolsWithSecrets) {
      toolsMap.set(tool.id, tool);
    }

    // Get tasks
    const { data: tasks, error: tasksError } = await supabase
      .from("tasks_crewai")
      .select("*")
      .eq("crew_id", crewId)
      .order("ordre");

    if (tasksError) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch crew tasks" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const taskConfigs: TaskConfig[] = tasks;

    // Get user's client info
    const { data: utilisateur } = await supabase
      .from("utilisateurs_client")
      .select("id, client_id")
      .eq("user_id", user.id)
      .single();

    // Create execution record
    const { data: execution, error: execError } = await supabase
      .from("executions_crewai")
      .insert({
        crew_id: crewId,
        client_id: crew.client_id,
        utilisateur_id: utilisateur?.id || null,
        inputs,
        status: "running",
        started_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (execError) {
      console.error("Failed to create execution record:", execError);
    }

    // Get an active API key for tool gateway access
    const { data: activeApiKey } = await supabase
      .from("cles_api")
      .select("cle")
      .eq("client_id", crew.client_id)
      .eq("active", true)
      .eq("bloque_admin", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // Get authorized central tools for this client
    const { data: toolPermissions } = await supabase
      .from("client_tool_permissions")
      .select("tool_code")
      .eq("client_id", crew.client_id)
      .eq("allowed", true);

    const authorizedCentralTools = toolPermissions?.map((p: any) => p.tool_code) || [
      // Default tools if no specific permissions set
      "firecrawl_scrape",
      "firecrawl_map",
      "integration_bridge",
      "context_discovery",
      "web_analyzer",
    ];

    // Build CrewAI payload with tools and secrets
    const crewaiPayload = {
      crew: {
        name: crewConfig.nom_crew,
        process: crewConfig.process,
        verbose: crewConfig.is_verbose,
        memory: crewConfig.use_memory,
        config: crewConfig.config,
      },
      // Tool Gateway configuration for secure central tool access
      tool_gateway: activeApiKey ? {
        endpoint: `${supabaseUrl}/functions/v1/tools-gateway`,
        api_key: activeApiKey.cle,
        available_tools: authorizedCentralTools,
        // Documentation for client's CrewAI server implementation
        usage: {
          method: "POST",
          headers: { "X-API-Key": "<api_key>", "Content-Type": "application/json" },
          body_format: { tool: "<tool_code>", action: "<optional_action>", params: {} },
        },
      } : null,
      agents: agents.map((agent, index) => {
        // Get assigned tools for this agent
        const assignedToolIds = agentToolsMap.get(agent.id) || [];
        const agentTools: Array<{
          code: string;
          name: string;
          category: string;
          endpoint: string | null;
          config: Record<string, unknown> | null;
          credentials: Record<string, string>;
        }> = [];

        for (const toolId of assignedToolIds) {
          const tool = toolsMap.get(toolId);
          if (tool) {
            agentTools.push({
              code: tool.template_code || tool.nom.toLowerCase().replace(/\s+/g, '_'),
              name: tool.nom,
              category: tool.categorie,
              endpoint: tool.endpoint_url,
              config: tool.config_public,
              credentials: tool.secrets, // Decrypted secrets
            });
          }
        }

        return {
          index,
          id: agent.id,
          name: agent.nom_agent,
          role: agent.role_crewai || agent.nom_agent,
          goal: agent.goal_crewai || "",
          backstory: agent.backstory_crewai || "",
          tools: agent.tools_crewai || [],
          business_tools: agentTools, // Client's business tools with credentials
          central_tools: authorizedCentralTools, // Reference to available gateway tools
          allow_delegation: agent.allow_delegation,
          max_iter: agent.max_iter,
          max_rpm: agent.max_rpm,
          instructions: agent.instructions,
        };
      }),
      tasks: taskConfigs.map((task) => {
        const agentIndex = agents.findIndex((a) => a.id === task.agent_id);
        return {
          id: task.id,
          name: task.nom_task,
          description: task.description,
          expected_output: task.expected_output || "",
          agent_index: agentIndex >= 0 ? agentIndex : 0,
          async_execution: task.async_execution,
          context_task_ids: task.context_task_ids || [],
        };
      }),
      inputs,
      ollama_model: modelName,
    };

    // Log execution start (without secrets)
    console.log("Sending request to CrewAI server:", clientConfig.crewai_endpoint);
    console.log("Crew:", crewConfig.nom_crew, "| Agents:", agents.length, "| Tools loaded:", toolsWithSecrets.length);

    // Prepare fetch options
    const fetchOptions: RequestInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(crewaiPayload),
    };

    // Note: mTLS in Deno requires custom TLS configuration
    // For production, you would use Deno.createHttpClient with cert/key
    // For now, we send the certs in headers for the Flask server to validate
    if (clientConfig.crewai_cert_client && clientConfig.crewai_cert_ca) {
      (fetchOptions.headers as Record<string, string>)["X-Client-Cert"] = btoa(clientConfig.crewai_cert_client);
      (fetchOptions.headers as Record<string, string>)["X-CA-Cert"] = btoa(clientConfig.crewai_cert_ca);
      
      if (clientConfig.crewai_key_client_secret) {
        const privateKey = Deno.env.get(clientConfig.crewai_key_client_secret);
        if (privateKey) {
          (fetchOptions.headers as Record<string, string>)["X-Client-Key"] = btoa(privateKey);
        }
      }
    }

    const startTime = Date.now();

    try {
      const response = await fetch(
        `${clientConfig.crewai_endpoint}/api/crew/execute`,
        fetchOptions
      );

      const endTime = Date.now();
      const durationMs = endTime - startTime;

      if (!response.ok) {
        const errorText = await response.text();
        
        // Update execution with error
        if (execution) {
          await supabase
            .from("executions_crewai")
            .update({
              status: "failed",
              error_message: errorText.substring(0, 1000),
              finished_at: new Date().toISOString(),
              duration_ms: durationMs,
            })
            .eq("id", execution.id);
        }

        // Log error metrics
        await logOllamaMetrics(supabase, {
          clientId: crew.client_id,
          crewId,
          executionId: execution?.id,
          modelName,
          source: "proxy",
          totalLatencyMs: durationMs,
          status: "error",
          errorType: "http_error",
          errorMessage: errorText.substring(0, 500),
          endpoint: "/api/crew/execute",
        });

        return new Response(
          JSON.stringify({ 
            success: false,
            error: "CrewAI execution failed",
            details: errorText.substring(0, 500),
            executionId: execution?.id
          }),
          { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const crewaiResult = await response.json();

      // Update execution with success
      if (execution) {
        await supabase
          .from("executions_crewai")
          .update({
            status: "completed",
            output: crewaiResult.result || crewaiResult.output,
            logs: crewaiResult.logs,
            finished_at: new Date().toISOString(),
            duration_ms: durationMs,
          })
          .eq("id", execution.id);
      }

      // Extract and log metrics
      const metrics: OllamaMetrics = crewaiResult.metrics || crewaiResult.ollama_metrics || {};
      await logOllamaMetrics(supabase, {
        clientId: crew.client_id,
        crewId,
        executionId: execution?.id,
        modelName,
        source: "proxy",
        metrics,
        totalLatencyMs: durationMs,
        status: "success",
        endpoint: "/api/crew/execute",
      });

      return new Response(
        JSON.stringify({
          success: true,
          executionId: execution?.id,
          result: crewaiResult.result || crewaiResult.output,
          logs: crewaiResult.logs,
          durationMs,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } catch (fetchError: any) {
      const durationMs = Date.now() - startTime;
      
      // Update execution with error
      if (execution) {
        await supabase
          .from("executions_crewai")
          .update({
            status: "failed",
            error_message: fetchError.message || "Connection failed",
            finished_at: new Date().toISOString(),
            duration_ms: durationMs,
          })
          .eq("id", execution.id);
      }

      // Log error metrics
      await logOllamaMetrics(supabase, {
        clientId: crew.client_id,
        crewId,
        executionId: execution?.id,
        modelName,
        source: "proxy",
        totalLatencyMs: durationMs,
        status: "error",
        errorType: "connection",
        errorMessage: fetchError.message?.substring(0, 500) || "Connection failed",
        endpoint: "/api/crew/execute",
      });

      return new Response(
        JSON.stringify({ 
          success: false,
          error: "Failed to connect to CrewAI server",
          details: fetchError.message,
          executionId: execution?.id
        }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

  } catch (error: any) {
    console.error("CrewAI proxy error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
