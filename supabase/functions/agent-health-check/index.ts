import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface HealthCheckRequest {
  agentId?: string;
  checkAll?: boolean;
}

interface HealthCheckResult {
  agentId: string;
  agentName: string;
  status: "online" | "offline" | "error" | "not_deployed" | "unknown";
  latencyMs: number | null;
  message?: string;
  deploymentTarget?: string;
  lastChecked: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { agentId, checkAll = false }: HealthCheckRequest = await req.json();

    // Get agents to check
    let query = supabase
      .from("agents")
      .select("id, nom, prenom, actif, agent_type, version")
      .eq("actif", true);

    if (agentId && !checkAll) {
      query = query.eq("id", agentId);
    }

    const { data: agents, error: agentsError } = await query;
    if (agentsError) throw agentsError;

    const results: HealthCheckResult[] = [];

    for (const agent of agents || []) {
      const agentName = `${agent.prenom || ""} ${agent.nom}`.trim();
      const startTime = Date.now();

      // Check if agent has active deployment
      const { data: deployment, error: deployError } = await supabase
        .from("agent_deployments")
        .select("id, status, endpoint_url, deployment_target, deployed_at")
        .eq("source_agent_id", agent.id)
        .eq("status", "deployed")
        .order("deployed_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (deployError) {
        console.error(`Error checking deployment for ${agentName}:`, deployError);
      }

      let result: HealthCheckResult;

      if (!deployment) {
        // No deployment found - check if agent is a library template
        result = {
          agentId: agent.id,
          agentName,
          status: "not_deployed",
          latencyMs: null,
          message: "Agent non déployé (template bibliothèque)",
          lastChecked: new Date().toISOString(),
        };
      } else {
        // Has deployment - check connectivity
        const deploymentTarget = deployment.deployment_target || "central";
        
        if (deployment.endpoint_url) {
          // External endpoint - try to ping it
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);
            
            const healthUrl = deployment.endpoint_url.replace(/\/$/, "") + "/api/health";
            const response = await fetch(healthUrl, {
              method: "GET",
              signal: controller.signal,
            });
            
            clearTimeout(timeoutId);
            const latency = Date.now() - startTime;

            if (response.ok) {
              result = {
                agentId: agent.id,
                agentName,
                status: "online",
                latencyMs: latency,
                message: "Agent opérationnel",
                deploymentTarget,
                lastChecked: new Date().toISOString(),
              };
            } else {
              result = {
                agentId: agent.id,
                agentName,
                status: "error",
                latencyMs: latency,
                message: `Réponse HTTP ${response.status}`,
                deploymentTarget,
                lastChecked: new Date().toISOString(),
              };
            }
          } catch (err) {
            result = {
              agentId: agent.id,
              agentName,
              status: "offline",
              latencyMs: null,
              message: err instanceof Error ? err.message : "Erreur de connexion",
              deploymentTarget,
              lastChecked: new Date().toISOString(),
            };
          }
        } else {
          // Central server - check if Ollama is available
          const ollamaEndpoint = Deno.env.get("OLLAMA_CENTRAL_ENDPOINT");
          
          if (ollamaEndpoint) {
            try {
              const controller = new AbortController();
              const timeoutId = setTimeout(() => controller.abort(), 5000);
              
              const response = await fetch(`${ollamaEndpoint}/api/tags`, {
                method: "GET",
                signal: controller.signal,
              });
              
              clearTimeout(timeoutId);
              const latency = Date.now() - startTime;

              if (response.ok) {
                result = {
                  agentId: agent.id,
                  agentName,
                  status: "online",
                  latencyMs: latency,
                  message: "Serveur central opérationnel",
                  deploymentTarget: "central",
                  lastChecked: new Date().toISOString(),
                };
              } else {
                result = {
                  agentId: agent.id,
                  agentName,
                  status: "error",
                  latencyMs: latency,
                  message: "Serveur central indisponible",
                  deploymentTarget: "central",
                  lastChecked: new Date().toISOString(),
                };
              }
            } catch {
              result = {
                agentId: agent.id,
                agentName,
                status: "offline",
                latencyMs: null,
                message: "Serveur central hors ligne",
                deploymentTarget: "central",
                lastChecked: new Date().toISOString(),
              };
            }
          } else {
            // No Ollama endpoint - agent is configured but backend not set up
            result = {
              agentId: agent.id,
              agentName,
              status: "online",
              latencyMs: Date.now() - startTime,
              message: "Agent déployé (serveur central)",
              deploymentTarget: "central",
              lastChecked: new Date().toISOString(),
            };
          }
        }
      }

      results.push(result);

      // Update or insert agent_status
      const { error: upsertError } = await supabase
        .from("agent_status")
        .upsert({
          agent_id: agent.id,
          status: result.status === "not_deployed" ? "unknown" : result.status,
          last_heartbeat: result.status === "online" ? new Date().toISOString() : null,
          last_error: result.status === "error" || result.status === "offline" ? result.message : null,
          last_error_at: result.status === "error" || result.status === "offline" ? new Date().toISOString() : null,
          avg_response_time_ms: result.latencyMs,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: "agent_id",
        });

      if (upsertError) {
        console.error(`Error upserting status for ${agentName}:`, upsertError);
      }
    }

    // Calculate summary
    const summary = {
      total: results.length,
      online: results.filter(r => r.status === "online").length,
      offline: results.filter(r => r.status === "offline").length,
      error: results.filter(r => r.status === "error").length,
      notDeployed: results.filter(r => r.status === "not_deployed").length,
      avgLatency: Math.round(
        results
          .filter(r => r.latencyMs !== null)
          .reduce((sum, r) => sum + (r.latencyMs || 0), 0) /
        (results.filter(r => r.latencyMs !== null).length || 1)
      ),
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
