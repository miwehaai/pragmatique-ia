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

    // Charger tous les agents templates
    const { data: agents, error: agentsError } = await supabase
      .from("agents")
      .select("id, nom, nom_agent, domaine_fonctionnel, mission, instructions")
      .eq("est_template", true)
      .eq("actif", true);

    if (agentsError) throw new Error(`Erreur chargement agents: ${agentsError.message}`);

    // Charger tous les sous-agents
    const { data: subAgents, error: subAgentsError } = await supabase
      .from("sub_agents")
      .select("id, nom, description, capability_type, instructions")
      .eq("is_active", true);

    if (subAgentsError) throw new Error(`Erreur chargement sous-agents: ${subAgentsError.message}`);

    // Charger les tâches par agent
    const { data: tasks, error: tasksError } = await supabase
      .from("tasks")
      .select("agent_id, nom, description")
      .eq("actif", true);

    if (tasksError) throw new Error(`Erreur chargement tâches: ${tasksError.message}`);

    // Charger les liens existants
    const { data: existingLinks } = await supabase
      .from("agent_sub_agents")
      .select("agent_id, sub_agent_id");

    const existingPairs = new Set(
      (existingLinks || []).map(l => `${l.agent_id}:${l.sub_agent_id}`)
    );

    console.log(`Agents: ${agents?.length}, Sous-agents: ${subAgents?.length}, Tâches: ${tasks?.length}`);

    // Regrouper les tâches par agent
    const tasksByAgent: Record<string, any[]> = {};
    for (const task of tasks || []) {
      if (!tasksByAgent[task.agent_id]) tasksByAgent[task.agent_id] = [];
      tasksByAgent[task.agent_id].push(task);
    }

    const allNewLinks: { agent_id: string; sub_agent_id: string; priority: number }[] = [];

    // Pour chaque agent, demander à Gemini les sous-agents appropriés
    for (const agent of agents || []) {
      const agentTasks = tasksByAgent[agent.id] || [];
      
      const systemPrompt = `Tu es un expert en architecture multi-agents. Analyse un agent et ses tâches pour identifier les sous-agents nécessaires.

## FORMAT DE SORTIE STRICT (JSON)
\`\`\`json
{
  "sub_agent_ids": ["uuid1", "uuid2", "uuid3"],
  "reasoning": "Explication courte"
}
\`\`\`

## RÈGLES
- Sélectionne 5-10 sous-agents pertinents pour cet agent
- Priorise les capacités directement liées aux tâches
- Inclus des capacités transversales utiles (analyse, rédaction, validation)`;

      const userPrompt = `## AGENT
Nom: ${agent.nom}
Domaine: ${agent.domaine_fonctionnel || "Non spécifié"}
Mission: ${agent.mission || "Non définie"}

## TÂCHES DE L'AGENT
${agentTasks.map(t => `- ${t.nom}: ${t.description}`).join("\n") || "Aucune tâche définie"}

## SOUS-AGENTS DISPONIBLES
${(subAgents || []).map(sa => `- ID: ${sa.id} | ${sa.nom} (${sa.capability_type}): ${sa.description}`).join("\n")}

Sélectionne les sous-agents les plus pertinents pour cet agent.`;

      try {
        const response = await fetch(LOVABLE_AI_GATEWAY, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: GEMINI_MODEL,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt }
            ],
            temperature: 0.3,
          }),
        });

        if (!response.ok) {
          console.error(`Erreur Gemini pour ${agent.nom}:`, response.status);
          continue;
        }

        const aiResponse = await response.json();
        const content = aiResponse.choices?.[0]?.message?.content || "";

        const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/);
        if (!jsonMatch) {
          console.error(`Pas de JSON pour ${agent.nom}`);
          continue;
        }

        const parsed = JSON.parse(jsonMatch[1]);
        const selectedIds = parsed.sub_agent_ids || [];

        console.log(`Agent ${agent.nom}: ${selectedIds.length} sous-agents sélectionnés`);

        for (let i = 0; i < selectedIds.length; i++) {
          const subAgentId = selectedIds[i];
          const pairKey = `${agent.id}:${subAgentId}`;
          
          // Vérifier que le sous-agent existe
          const exists = (subAgents || []).some(sa => sa.id === subAgentId);
          
          if (exists && !existingPairs.has(pairKey)) {
            allNewLinks.push({
              agent_id: agent.id,
              sub_agent_id: subAgentId,
              priority: i + 1
            });
            existingPairs.add(pairKey);
          }
        }

      } catch (error) {
        console.error(`Erreur traitement ${agent.nom}:`, error);
      }
    }

    // Insérer tous les nouveaux liens
    if (allNewLinks.length > 0) {
      const { error: insertError } = await supabase
        .from("agent_sub_agents")
        .insert(allNewLinks);

      if (insertError) {
        console.error("Erreur insertion liens:", insertError);
        throw new Error(`Erreur insertion: ${insertError.message}`);
      }
    }

    console.log(`${allNewLinks.length} liens créés`);

    return new Response(
      JSON.stringify({
        success: true,
        agents_processed: agents?.length || 0,
        links_created: allNewLinks.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("Erreur auto-assign:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Erreur inconnue" 
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
