import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    // Fetch all active agents that don't have tasks yet
    const { data: agents, error: agentsError } = await supabase
      .from("agents")
      .select("id, nom, prenom, description, mission, role_crewai, goal_crewai, backstory_crewai, agent_type, categorie, tools_crewai")
      .eq("actif", true);

    if (agentsError) throw agentsError;

    // Filter agents that don't have tasks yet
    const { data: existingTasks } = await supabase
      .from("tasks")
      .select("agent_id")
      .not("agent_id", "is", null);

    const agentsWithTasks = new Set((existingTasks || []).map(t => t.agent_id));
    const agentsToProcess = (agents || []).filter(a => !agentsWithTasks.has(a.id));

    // Fetch existing crews to use as reference
    const { data: crews, error: crewsError } = await supabase
      .from("crews")
      .select("id, nom")
      .eq("actif", true)
      .limit(1);

    // Create a default crew if none exists
    let defaultCrewId: string;
    if (!crews || crews.length === 0) {
      const { data: newCrew, error: crewCreateError } = await supabase
        .from("crews")
        .insert({
          nom: "Crew Principal",
          description: "Équipe par défaut pour les tâches générées",
          process: "sequential",
          actif: true,
        })
        .select("id")
        .single();

      if (crewCreateError) throw crewCreateError;
      defaultCrewId = newCrew.id;
    } else {
      defaultCrewId = crews[0].id;
    }

    const results: { agentId: string; agentName: string; tasksCreated: number }[] = [];

    console.log(`Processing ${agentsToProcess.length} agents without tasks`);

    for (const agent of agentsToProcess) {
      const systemPrompt = `Tu es un expert en conception de systèmes d'agents IA pour entreprises.
Tu dois générer une liste exhaustive de tâches métier pour un agent IA, en restant suffisamment générique pour que ces tâches soient applicables à différents secteurs d'activité (industrie, services, commerce, tech, santé, etc.).

RÈGLES IMPORTANTES:
1. Génère entre 15 et 25 tâches par agent
2. Chaque tâche doit être actionnable et mesurable
3. Les tâches doivent couvrir l'ensemble du périmètre fonctionnel de l'agent
4. Reste générique sur le contexte métier (pas de références à un secteur spécifique)
5. Inclus des tâches de différents niveaux de complexité (simple, moyen, complexe)
6. Chaque tâche doit avoir un output attendu clair

STRUCTURE JSON ATTENDUE:
{
  "tasks": [
    {
      "nom": "Titre court de la tâche",
      "description": "Description détaillée de ce que l'agent doit faire",
      "expected_output": "Ce que l'agent doit produire comme résultat",
      "human_input": true/false (si validation humaine nécessaire),
      "async_execution": true/false (si peut être exécutée en parallèle)
    }
  ]
}`;

      const userPrompt = `Analyse cet agent et génère une liste exhaustive de tâches métier:

AGENT: ${agent.prenom || ""} ${agent.nom}
TYPE: ${agent.agent_type}
CATÉGORIE: ${agent.categorie || "Non définie"}
MISSION: ${agent.mission || "Non définie"}
OBJECTIF CREWAI: ${agent.goal_crewai || "Non défini"}
RÔLE CREWAI: ${agent.role_crewai || "Non défini"}
BACKSTORY: ${agent.backstory_crewai || "Non définie"}
OUTILS DISPONIBLES: ${JSON.stringify(agent.tools_crewai || [])}

Génère maintenant la liste JSON des tâches pour cet agent. Assure-toi de couvrir tous les cas d'usage possibles de cet agent dans différents contextes métier.`;

      const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.7,
        }),
      });

      if (!aiResponse.ok) {
        console.error(`AI error for agent ${agent.nom}:`, await aiResponse.text());
        continue;
      }

      const aiData = await aiResponse.json();
      const content = aiData.choices?.[0]?.message?.content || "";

      // Extract JSON from the response
      let tasksJson: { tasks: any[] } | null = null;
      try {
        // Try to find JSON in the response
        const jsonMatch = content.match(/\{[\s\S]*"tasks"[\s\S]*\}/);
        if (jsonMatch) {
          tasksJson = JSON.parse(jsonMatch[0]);
        }
      } catch (parseError) {
        console.error(`JSON parse error for agent ${agent.nom}:`, parseError);
        continue;
      }

      if (!tasksJson || !Array.isArray(tasksJson.tasks)) {
        console.error(`No valid tasks found for agent ${agent.nom}`);
        continue;
      }

      // Insert tasks into database
      const tasksToInsert = tasksJson.tasks.map((task, index) => ({
        crew_id: defaultCrewId,
        agent_id: agent.id,
        nom: task.nom || `Tâche ${index + 1}`,
        description: task.description || "",
        expected_output: task.expected_output || null,
        human_input: task.human_input ?? false,
        async_execution: task.async_execution ?? false,
        ordre: index + 1,
        actif: true,
      }));

      const { error: insertError } = await supabase
        .from("tasks")
        .insert(tasksToInsert);

      if (insertError) {
        console.error(`Insert error for agent ${agent.nom}:`, insertError);
        continue;
      }

      results.push({
        agentId: agent.id,
        agentName: `${agent.prenom || ""} ${agent.nom}`.trim(),
        tasksCreated: tasksToInsert.length,
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Tâches générées pour ${results.length} agents`,
        results,
        totalTasks: results.reduce((sum, r) => sum + r.tasksCreated, 0),
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
