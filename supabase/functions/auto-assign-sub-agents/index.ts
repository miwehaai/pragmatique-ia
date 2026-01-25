import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LOVABLE_AI_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const GEMINI_MODEL = "google/gemini-3-flash-preview";

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { agent_id } = await req.json().catch(() => ({}));
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "LOVABLE_API_KEY non configurée" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Si un agent_id est fourni, traiter uniquement cet agent
    let agentsQuery = supabase
      .from("agents")
      .select("id, nom, nom_agent, domaine_fonctionnel, mission, instructions")
      .eq("est_template", true)
      .eq("actif", true);
    
    if (agent_id) {
      agentsQuery = agentsQuery.eq("id", agent_id);
    }

    const { data: agents, error: agentsError } = await agentsQuery;
    if (agentsError) throw new Error(`Erreur chargement agents: ${agentsError.message}`);

    const { data: subAgents } = await supabase
      .from("sub_agents")
      .select("id, nom, description, capability_type")
      .eq("is_active", true);

    const { data: tasks } = await supabase
      .from("tasks")
      .select("agent_id, nom, description")
      .eq("actif", true);

    const { data: existingLinks } = await supabase
      .from("agent_sub_agents")
      .select("agent_id, sub_agent_id");

    const existingPairs = new Set(
      (existingLinks || []).map(l => `${l.agent_id}:${l.sub_agent_id}`)
    );

    const tasksByAgent: Record<string, any[]> = {};
    for (const task of tasks || []) {
      if (!tasksByAgent[task.agent_id]) tasksByAgent[task.agent_id] = [];
      tasksByAgent[task.agent_id].push(task);
    }

    // Traiter tous les agents en parallèle (max 3 concurrents)
    const processAgent = async (agent: any) => {
      const agentTasks = tasksByAgent[agent.id] || [];
      
      const prompt = `Tu es un expert en architecture multi-agents.

AGENT: ${agent.nom}
Domaine: ${agent.domaine_fonctionnel || "Général"}
Mission: ${agent.mission || "Non définie"}

TÂCHES:
${agentTasks.slice(0, 10).map(t => `- ${t.nom}`).join("\n") || "Aucune"}

SOUS-AGENTS DISPONIBLES:
${(subAgents || []).map(sa => `${sa.id}|${sa.nom}`).join("\n")}

Retourne UNIQUEMENT un JSON avec les IDs des 5-8 sous-agents les plus pertinents:
{"ids":["uuid1","uuid2"]}`;

      try {
        const response = await fetch(LOVABLE_AI_GATEWAY, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: GEMINI_MODEL,
            messages: [{ role: "user", content: prompt }],
            temperature: 0.2,
          }),
        });

        if (!response.ok) return [];

        const aiResponse = await response.json();
        const content = aiResponse.choices?.[0]?.message?.content || "";
        
        const jsonMatch = content.match(/\{[\s\S]*"ids"[\s\S]*\}/);
        if (!jsonMatch) return [];

        const parsed = JSON.parse(jsonMatch[0]);
        return (parsed.ids || []).map((id: string, i: number) => ({
          agent_id: agent.id,
          sub_agent_id: id,
          priority: i + 1
        })).filter((link: any) => {
          const exists = (subAgents || []).some(sa => sa.id === link.sub_agent_id);
          const alreadyLinked = existingPairs.has(`${link.agent_id}:${link.sub_agent_id}`);
          return exists && !alreadyLinked;
        });
      } catch {
        return [];
      }
    };

    // Traiter par lots de 3
    const allLinks: any[] = [];
    for (let i = 0; i < (agents || []).length; i += 3) {
      const batch = (agents || []).slice(i, i + 3);
      const results = await Promise.all(batch.map(processAgent));
      allLinks.push(...results.flat());
    }

    if (allLinks.length > 0) {
      const { error: insertError } = await supabase
        .from("agent_sub_agents")
        .insert(allLinks);

      if (insertError) throw new Error(`Erreur insertion: ${insertError.message}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        agents_processed: agents?.length || 0,
        links_created: allLinks.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("Erreur auto-assign:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erreur inconnue" }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
