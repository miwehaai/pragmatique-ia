import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface HealthCheckRequest {
  agentId?: string;        // Source agent ID (template) - legacy support
  deploymentId?: string;   // Single deployment ID
  deploymentIds?: string[]; // Multiple deployment IDs (for team health checks)
  checkAll?: boolean;
  deepTest?: boolean;
}

interface HealthCheckResult {
  agentId: string;         // deployment ID or source agent ID
  agentName: string;
  status: "operational" | "degraded" | "offline" | "not_deployed" | "unknown";
  latencyMs: number | null;
  message?: string;
  deploymentTarget?: string;
  lastChecked: string;
  pingOk: boolean;
  modelLoaded: boolean | null;
  functionalTest: boolean | null;
  errorDetails?: string;
  isDeployment?: boolean;  // True if testing a deployment, false for template
}

/**
 * Test if Ollama model responds to a simple prompt
 */
async function testOllamaFunctional(
  endpoint: string,
  model: string = "llama3.2",
  isRetry: boolean = false
): Promise<{ success: boolean; latencyMs: number; error?: string; coldStart?: boolean }> {
  const startTime = Date.now();
  // First call after idle may need longer timeout for model loading into VRAM
  const timeout = isRetry ? 30000 : 45000; // 45s first try (cold start), 30s retry
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    const ollamaUser = Deno.env.get("OLLAMA_USER") || "";
    const ollamaPassword = Deno.env.get("OLLAMA_PASSWORD") || "";
    
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (ollamaUser && ollamaPassword) {
      headers["Authorization"] = "Basic " + btoa(`${ollamaUser}:${ollamaPassword}`);
    }

    const response = await fetch(`${endpoint}/api/generate`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        prompt: "Réponds uniquement 'OK' si tu fonctionnes correctement.",
        stream: false,
        options: { num_predict: 10 }
      }),
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    const latencyMs = Date.now() - startTime;

    if (!response.ok) {
      return { success: false, latencyMs, error: `HTTP ${response.status}` };
    }

    const data = await response.json();
    const hasResponse = data.response && data.response.toLowerCase().includes("ok");
    
    // Detect cold start (latency > 15s indicates model was loaded from disk)
    const coldStart = latencyMs > 15000;
    
    return { success: hasResponse, latencyMs, coldStart };
  } catch (err) {
    const latencyMs = Date.now() - startTime;
    const errorMsg = err instanceof Error ? err.message : "Erreur inconnue";
    
    // If timeout on first try, retry once (model may be loading)
    if (!isRetry && errorMsg.includes("aborted")) {
      console.log("First functional test timed out, retrying with extended timeout...");
      return testOllamaFunctional(endpoint, model, true);
    }
    
    return { 
      success: false, 
      latencyMs,
      error: errorMsg
    };
  }
}

/**
 * Check if Ollama has models loaded
 */
async function checkOllamaModels(endpoint: string): Promise<{ loaded: boolean; models: string[]; latencyMs: number }> {
  const startTime = Date.now();
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    
    const ollamaUser = Deno.env.get("OLLAMA_USER") || "";
    const ollamaPassword = Deno.env.get("OLLAMA_PASSWORD") || "";
    
    const headers: Record<string, string> = {};
    if (ollamaUser && ollamaPassword) {
      headers["Authorization"] = "Basic " + btoa(`${ollamaUser}:${ollamaPassword}`);
    }

    const response = await fetch(`${endpoint}/api/tags`, {
      method: "GET",
      headers,
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    const latencyMs = Date.now() - startTime;

    if (!response.ok) {
      return { loaded: false, models: [], latencyMs };
    }

    const data = await response.json();
    const models = data.models?.map((m: { name: string }) => m.name) || [];
    
    return { loaded: models.length > 0, models, latencyMs };
  } catch {
    return { loaded: false, models: [], latencyMs: Date.now() - startTime };
  }
}

/**
 * Simple ping check for external endpoint
 */
async function pingEndpoint(url: string): Promise<{ ok: boolean; latencyMs: number; status?: number }> {
  const startTime = Date.now();
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    
    return { 
      ok: response.ok, 
      latencyMs: Date.now() - startTime,
      status: response.status 
    };
  } catch {
    return { ok: false, latencyMs: Date.now() - startTime };
  }
}

/**
 * Test a single deployment
 */
async function testDeployment(
  supabase: any,
  deployment: {
    id: string;
    nom: string;
    prenom: string | null;
    endpoint_url: string | null;
    deployment_target: string | null;
    status: string | null;
    source_agent_id: string;
  },
  ollamaEndpoint: string | null,
  centralOllamaStatus: { loaded: boolean; models: string[]; latencyMs: number } | null,
  centralFunctionalTest: { success: boolean; latencyMs: number; error?: string } | null,
  deepTest: boolean
): Promise<HealthCheckResult> {
  const agentName = `${deployment.prenom || ""} ${deployment.nom}`.trim();
  const startTime = Date.now();
  const deploymentTarget = deployment.deployment_target || "central";

  // Check if deployment is actually active
  if (deployment.status !== "deployed" && deployment.status !== "internal") {
    return {
      agentId: deployment.id,
      agentName,
      status: "not_deployed",
      latencyMs: null,
      message: `Agent non actif (statut: ${deployment.status})`,
      deploymentTarget,
      lastChecked: new Date().toISOString(),
      pingOk: false,
      modelLoaded: null,
      functionalTest: null,
      isDeployment: true,
    };
  }

  if (deployment.endpoint_url) {
    // External endpoint - multi-level check
    const healthUrl = deployment.endpoint_url.replace(/\/$/, "") + "/api/health";
    const pingResult = await pingEndpoint(healthUrl);
    
    let modelLoaded: boolean | null = null;
    let functionalResult: { success: boolean; latencyMs: number; error?: string } | null = null;
    
    if (pingResult.ok && deepTest) {
      const modelsResult = await checkOllamaModels(deployment.endpoint_url);
      modelLoaded = modelsResult.loaded;
      
      if (modelLoaded) {
        functionalResult = await testOllamaFunctional(deployment.endpoint_url);
      }
    }

    let status: HealthCheckResult["status"];
    let message: string;
    
    if (!pingResult.ok) {
      status = "offline";
      message = "Serveur inaccessible";
    } else if (modelLoaded === false) {
      status = "degraded";
      message = "Serveur accessible mais aucun modèle chargé";
    } else if (functionalResult && !functionalResult.success) {
      status = "degraded";
      message = `Modèle chargé mais ne répond pas: ${functionalResult.error || "test échoué"}`;
    } else if (functionalResult?.success) {
      status = "operational";
      message = "Agent pleinement opérationnel";
    } else if (pingResult.ok) {
      status = "operational";
      message = "Serveur accessible (test fonctionnel non effectué)";
    } else {
      status = "unknown";
      message = "Statut indéterminé";
    }

    return {
      agentId: deployment.id,
      agentName,
      status,
      latencyMs: functionalResult?.latencyMs || pingResult.latencyMs,
      message,
      deploymentTarget,
      lastChecked: new Date().toISOString(),
      pingOk: pingResult.ok,
      modelLoaded,
      functionalTest: functionalResult?.success ?? null,
      errorDetails: functionalResult?.error,
      isDeployment: true,
    };
  } else {
    // Central server deployment
    if (!ollamaEndpoint) {
      return {
        agentId: deployment.id,
        agentName,
        status: "degraded",
        latencyMs: Date.now() - startTime,
        message: "Endpoint Ollama central non configuré",
        deploymentTarget: "central",
        lastChecked: new Date().toISOString(),
        pingOk: false,
        modelLoaded: null,
        functionalTest: null,
        isDeployment: true,
      };
    }

    let status: HealthCheckResult["status"];
    let message: string;
    
    if (!centralOllamaStatus?.loaded) {
      status = "offline";
      message = "Serveur central hors ligne ou aucun modèle";
    } else if (centralFunctionalTest && !centralFunctionalTest.success) {
      status = "degraded";
      message = `Serveur central en ligne mais ne répond pas: ${centralFunctionalTest.error || "test échoué"}`;
    } else if (centralFunctionalTest?.success) {
      status = "operational";
      message = "Agent opérationnel sur serveur central";
    } else {
      status = "operational";
      message = "Serveur central accessible";
    }

    return {
      agentId: deployment.id,
      agentName,
      status,
      latencyMs: centralFunctionalTest?.latencyMs || centralOllamaStatus?.latencyMs || null,
      message,
      deploymentTarget: "central",
      lastChecked: new Date().toISOString(),
      pingOk: !!centralOllamaStatus?.loaded,
      modelLoaded: centralOllamaStatus?.loaded ?? null,
      functionalTest: centralFunctionalTest?.success ?? null,
      errorDetails: centralFunctionalTest?.error,
      isDeployment: true,
    };
  }
}

/**
 * Get Ollama central config from database
 */
async function getOllamaCentralConfig(supabase: any): Promise<{
  endpoint: string;
  model: string;
  enabled: boolean;
} | null> {
  try {
    const { data, error } = await supabase
      .from("company_settings")
      .select("ollama_central_endpoint, ollama_central_model, ollama_central_enabled")
      .limit(1)
      .single();

    if (error || !data) {
      console.error("Failed to fetch Ollama config:", error);
      return null;
    }

    return {
      endpoint: data.ollama_central_endpoint || "https://ollama.i-a.partners",
      model: data.ollama_central_model || "mistral:latest",
      enabled: data.ollama_central_enabled ?? true,
    };
  } catch (e) {
    console.error("Error fetching Ollama config:", e);
    return null;
  }
}

/**
 * Ensure Ollama server is running via OVH control
 */
async function ensureOllamaRunning(supabaseUrl: string, supabaseServiceKey: string): Promise<{
  ready: boolean;
  starting: boolean;
  message?: string;
  error?: string;
}> {
  try {
    console.log("Checking Ollama server status via OVH control...");
    
    const statusResponse = await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/status`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${supabaseServiceKey}`,
        "Content-Type": "application/json",
      },
    });

    if (!statusResponse.ok) {
      const errorText = await statusResponse.text();
      console.error("OVH server status error:", statusResponse.status, errorText);
      return { ready: false, starting: false, error: `Erreur serveur: ${statusResponse.status}` };
    }

    const statusData = await statusResponse.json();
    console.log("OVH server status:", statusData);

    if (statusData.ollama_ready) {
      return { ready: true, starting: false, message: "Serveur Ollama prêt" };
    }

    if (statusData.starting) {
      return { ready: false, starting: true, message: "Le serveur démarre, veuillez patienter..." };
    }

    // Start server if not active
    if (statusData.ovh_status !== "ACTIVE") {
      console.log("Starting OVH server...");
      const startResponse = await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/start`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${supabaseServiceKey}`,
          "Content-Type": "application/json",
        },
      });
      await startResponse.text(); // Consume body
      return { ready: false, starting: true, message: "Démarrage du serveur en cours..." };
    }

    return { ready: false, starting: true, message: "Ollama en cours d'initialisation..." };
  } catch (e) {
    console.error("Error ensuring Ollama running:", e);
    return { ready: false, starting: false, error: e instanceof Error ? e.message : "Erreur inconnue" };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { 
      agentId, 
      deploymentId,
      deploymentIds,
      checkAll = false, 
      deepTest = true 
    }: HealthCheckRequest = await req.json();

    // Get Ollama config from database
    const ollamaConfig = await getOllamaCentralConfig(supabase);
    const ollamaEndpoint = ollamaConfig?.enabled ? ollamaConfig.endpoint : null;
    const ollamaModel = ollamaConfig?.model || "mistral:latest";
    
    console.log("Ollama config:", { endpoint: ollamaEndpoint, model: ollamaModel, enabled: ollamaConfig?.enabled });

    // IMPORTANT: Ensure server is running before health checks
    if (ollamaEndpoint) {
      const serverStatus = await ensureOllamaRunning(supabaseUrl, supabaseServiceKey);
      
      if (!serverStatus.ready) {
        if (serverStatus.starting) {
          // Return early with server starting status
          return new Response(
            JSON.stringify({
              success: false,
              serverStarting: true,
              message: serverStatus.message || "Le serveur IA démarre...",
              results: [],
              summary: {
                total: 0,
                operational: 0,
                degraded: 0,
                offline: 0,
                notDeployed: 0,
                avgLatency: 0,
                availabilityRate: 0,
                centralServerStatus: {
                  endpoint: ollamaEndpoint,
                  status: "starting",
                  message: serverStatus.message,
                },
              },
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        } else {
          console.error("Server not ready and not starting:", serverStatus.error);
        }
      }
    }

    // Pre-check central Ollama if configured
    let centralOllamaStatus: { loaded: boolean; models: string[]; latencyMs: number } | null = null;
    let centralFunctionalTest: { success: boolean; latencyMs: number; error?: string } | null = null;
    
    if (ollamaEndpoint && deepTest) {
      centralOllamaStatus = await checkOllamaModels(ollamaEndpoint);
      console.log("Central Ollama models check:", centralOllamaStatus);
      
      if (centralOllamaStatus.loaded) {
        centralFunctionalTest = await testOllamaFunctional(ollamaEndpoint, ollamaModel);
        console.log("Central Ollama functional test:", centralFunctionalTest);
      }
    }

    const results: HealthCheckResult[] = [];

    // NEW: Handle deployment IDs (for team health checks after deployment)
    if (deploymentIds && deploymentIds.length > 0) {
      const { data: deployments, error: deploymentsError } = await supabase
        .from("agent_deployments")
        .select("id, nom, prenom, endpoint_url, deployment_target, status, source_agent_id")
        .in("id", deploymentIds);

      if (deploymentsError) throw deploymentsError;

      for (const deployment of deployments || []) {
        const result = await testDeployment(
          supabase,
          deployment,
          ollamaEndpoint,
          centralOllamaStatus,
          centralFunctionalTest,
          deepTest
        );
        results.push(result);

        // Update agent_status for the source agent
        const dbStatus = result.status === "operational" ? "online" 
          : result.status === "degraded" ? "error"
          : result.status === "not_deployed" ? "unknown"
          : result.status;

        await supabase
          .from("agent_status")
          .upsert({
            agent_id: deployment.source_agent_id,
            deployment_id: deployment.id,
            status: dbStatus,
            last_heartbeat: result.status === "operational" ? new Date().toISOString() : null,
            last_error: result.status === "degraded" || result.status === "offline" ? result.message : null,
            last_error_at: result.status === "degraded" || result.status === "offline" ? new Date().toISOString() : null,
            avg_response_time_ms: result.latencyMs,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: "deployment_id",
          });
      }
    }
    // Handle single deployment ID
    else if (deploymentId) {
      const { data: deployment, error: deploymentError } = await supabase
        .from("agent_deployments")
        .select("id, nom, prenom, endpoint_url, deployment_target, status, source_agent_id")
        .eq("id", deploymentId)
        .single();

      if (deploymentError) throw deploymentError;

      const result = await testDeployment(
        supabase,
        deployment,
        ollamaEndpoint,
        centralOllamaStatus,
        centralFunctionalTest,
        deepTest
      );
      results.push(result);
    }
    // Legacy: Handle source agent ID (find its deployment)
    else if (agentId || checkAll) {
      let query = supabase
        .from("agents")
        .select("id, nom, prenom, actif, agent_type, version, config_crewai")
        .eq("actif", true);

      if (agentId && !checkAll) {
        query = query.eq("id", agentId);
      }

      const { data: agents, error: agentsError } = await query;
      if (agentsError) throw agentsError;

      for (const agent of agents || []) {
        const agentName = `${agent.prenom || ""} ${agent.nom}`.trim();

        // Check if agent has active deployment
        const { data: deployment } = await supabase
          .from("agent_deployments")
          .select("id, nom, prenom, endpoint_url, deployment_target, status, source_agent_id")
          .eq("source_agent_id", agent.id)
          .in("status", ["deployed", "internal"])
          .order("deployed_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!deployment) {
          results.push({
            agentId: agent.id,
            agentName,
            status: "not_deployed",
            latencyMs: null,
            message: "Agent non déployé (template bibliothèque)",
            lastChecked: new Date().toISOString(),
            pingOk: false,
            modelLoaded: null,
            functionalTest: null,
            isDeployment: false,
          });
        } else {
          const result = await testDeployment(
            supabase,
            deployment,
            ollamaEndpoint,
            centralOllamaStatus,
            centralFunctionalTest,
            deepTest
          );
          // Use source agent ID for legacy compatibility
          result.agentId = agent.id;
          result.isDeployment = true;
          results.push(result);
        }

        // Map new status to DB-compatible status
        const lastResult = results[results.length - 1];
        const dbStatus = lastResult.status === "operational" ? "online" 
          : lastResult.status === "degraded" ? "error"
          : lastResult.status === "not_deployed" ? "unknown"
          : lastResult.status;

        await supabase
          .from("agent_status")
          .upsert({
            agent_id: agent.id,
            status: dbStatus,
            last_heartbeat: lastResult.status === "operational" ? new Date().toISOString() : null,
            last_error: lastResult.status === "degraded" || lastResult.status === "offline" ? lastResult.message : null,
            last_error_at: lastResult.status === "degraded" || lastResult.status === "offline" ? new Date().toISOString() : null,
            avg_response_time_ms: lastResult.latencyMs,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: "agent_id",
          });
      }
    }

    // Calculate enhanced summary
    const deployed = results.filter(r => r.status !== "not_deployed");
    const summary = {
      total: results.length,
      operational: results.filter(r => r.status === "operational").length,
      degraded: results.filter(r => r.status === "degraded").length,
      offline: results.filter(r => r.status === "offline").length,
      notDeployed: results.filter(r => r.status === "not_deployed").length,
      avgLatency: Math.round(
        results
          .filter(r => r.latencyMs !== null)
          .reduce((sum, r) => sum + (r.latencyMs || 0), 0) /
        (results.filter(r => r.latencyMs !== null).length || 1)
      ),
      availabilityRate: deployed.length > 0 
        ? Math.round((results.filter(r => r.status === "operational").length / deployed.length) * 100)
        : 0,
      centralServerStatus: ollamaEndpoint ? {
        endpoint: ollamaEndpoint,
        modelsLoaded: centralOllamaStatus?.loaded ?? false,
        modelCount: centralOllamaStatus?.models?.length ?? 0,
        functionalTestPassed: centralFunctionalTest?.success ?? null,
        latencyMs: centralOllamaStatus?.latencyMs ?? null,
      } : null,
    };

    return new Response(
      JSON.stringify({ 
        success: true, 
        results, 
        summary,
        checkedAt: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Health check error:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Erreur inconnue" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
