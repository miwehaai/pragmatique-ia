import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface HealthCheckRequest {
  agentId?: string;
  checkAll?: boolean;
  deepTest?: boolean; // New: enable functional test
}

interface HealthCheckResult {
  agentId: string;
  agentName: string;
  status: "operational" | "degraded" | "offline" | "not_deployed" | "unknown";
  latencyMs: number | null;
  message?: string;
  deploymentTarget?: string;
  lastChecked: string;
  // New fields for enhanced monitoring
  pingOk: boolean;
  modelLoaded: boolean | null;
  functionalTest: boolean | null;
  errorDetails?: string;
}

/**
 * Test if Ollama model responds to a simple prompt
 */
async function testOllamaFunctional(
  endpoint: string,
  model: string = "llama3.2"
): Promise<{ success: boolean; latencyMs: number; error?: string }> {
  const startTime = Date.now();
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout for functional test
    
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
    
    return { success: hasResponse, latencyMs };
  } catch (err) {
    return { 
      success: false, 
      latencyMs: Date.now() - startTime,
      error: err instanceof Error ? err.message : "Erreur inconnue"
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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { agentId, checkAll = false, deepTest = true }: HealthCheckRequest = await req.json();

    // Get agents to check
    let query = supabase
      .from("agents")
      .select("id, nom, prenom, actif, agent_type, version, config_crewai")
      .eq("actif", true);

    if (agentId && !checkAll) {
      query = query.eq("id", agentId);
    }

    const { data: agents, error: agentsError } = await query;
    if (agentsError) throw agentsError;

    const results: HealthCheckResult[] = [];
    const ollamaEndpoint = Deno.env.get("OLLAMA_CENTRAL_ENDPOINT");

    // Pre-check central Ollama if configured
    let centralOllamaStatus: { loaded: boolean; models: string[]; latencyMs: number } | null = null;
    let centralFunctionalTest: { success: boolean; latencyMs: number; error?: string } | null = null;
    
    if (ollamaEndpoint && deepTest) {
      centralOllamaStatus = await checkOllamaModels(ollamaEndpoint);
      if (centralOllamaStatus.loaded) {
        centralFunctionalTest = await testOllamaFunctional(ollamaEndpoint);
      }
    }

    for (const agent of agents || []) {
      const agentName = `${agent.prenom || ""} ${agent.nom}`.trim();
      const startTime = Date.now();

      // Check if agent has active deployment
      const { data: deployment } = await supabase
        .from("agent_deployments")
        .select("id, status, endpoint_url, deployment_target, deployed_at")
        .eq("source_agent_id", agent.id)
        .eq("status", "deployed")
        .order("deployed_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      let result: HealthCheckResult;

      if (!deployment) {
        // No deployment - template only
        result = {
          agentId: agent.id,
          agentName,
          status: "not_deployed",
          latencyMs: null,
          message: "Agent non déployé (template bibliothèque)",
          lastChecked: new Date().toISOString(),
          pingOk: false,
          modelLoaded: null,
          functionalTest: null,
        };
      } else {
        const deploymentTarget = deployment.deployment_target || "central";
        
        if (deployment.endpoint_url) {
          // External endpoint - multi-level check
          const healthUrl = deployment.endpoint_url.replace(/\/$/, "") + "/api/health";
          const pingResult = await pingEndpoint(healthUrl);
          
          let modelLoaded: boolean | null = null;
          let functionalResult: { success: boolean; latencyMs: number; error?: string } | null = null;
          
          if (pingResult.ok && deepTest) {
            // Try to check models and run functional test on external endpoint
            const modelsResult = await checkOllamaModels(deployment.endpoint_url);
            modelLoaded = modelsResult.loaded;
            
            if (modelLoaded) {
              functionalResult = await testOllamaFunctional(deployment.endpoint_url);
            }
          }

          // Determine status based on all checks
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

          result = {
            agentId: agent.id,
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
          };
        } else {
          // Central server deployment
          if (!ollamaEndpoint) {
            result = {
              agentId: agent.id,
              agentName,
              status: "degraded",
              latencyMs: Date.now() - startTime,
              message: "Endpoint Ollama central non configuré",
              deploymentTarget: "central",
              lastChecked: new Date().toISOString(),
              pingOk: false,
              modelLoaded: null,
              functionalTest: null,
            };
          } else {
            // Use pre-fetched central status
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

            result = {
              agentId: agent.id,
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
            };
          }
        }
      }

      results.push(result);

      // Map new status to DB-compatible status
      const dbStatus = result.status === "operational" ? "online" 
        : result.status === "degraded" ? "error"
        : result.status === "not_deployed" ? "unknown"
        : result.status;

      // Update or insert agent_status with enhanced data
      const { error: upsertError } = await supabase
        .from("agent_status")
        .upsert({
          agent_id: agent.id,
          status: dbStatus,
          last_heartbeat: result.status === "operational" ? new Date().toISOString() : null,
          last_error: result.status === "degraded" || result.status === "offline" ? result.message : null,
          last_error_at: result.status === "degraded" || result.status === "offline" ? new Date().toISOString() : null,
          avg_response_time_ms: result.latencyMs,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: "agent_id",
        });

      if (upsertError) {
        console.error(`Error upserting status for ${agentName}:`, upsertError);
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
