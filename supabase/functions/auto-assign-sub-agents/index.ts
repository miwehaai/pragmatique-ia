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

    // Charger tous les agents templates spécialistes
    const { data: agents, error: agentsError } = await supabase
      .from("agents")
      .select("id, nom, mission, domaine_fonctionnel, agent_type")
      .eq("est_template", true)
      .eq("agent_type", "specialist");

    if (agentsError) throw new Error(`Erreur agents: ${agentsError.message}`);

    // Charger tous les sous-agents
    const { data: subAgents, error: subAgentsError } = await supabase
      .from("sub_agents")
      .select("id, nom, capability_type, description, tools_config")
      .eq("is_active", true);

    if (subAgentsError) throw new Error(`Erreur sub_agents: ${subAgentsError.message}`);

    // Charger les liens existants
    const { data: existingLinks } = await supabase
      .from("agent_sub_agents")
      .select("agent_id, sub_agent_id");

    const existingSet = new Set(
      (existingLinks || []).map(l => `${l.agent_id}-${l.sub_agent_id}`)
    );

    console.log(`Traitement de ${agents?.length || 0} agents avec ${subAgents?.length || 0} sous-agents`);

    // Préparer le prompt pour un seul appel LLM
    const subAgentList = (subAgents || []).map(sa => 
      `- ${sa.id}: ${sa.nom} (${sa.capability_type}) - ${sa.description || 'N/A'}`
    ).join("\n");

    const agentList = (agents || []).map(a => 
      `- ${a.id}: ${a.nom} | Mission: ${a.mission || 'N/A'} | Domaine: ${a.domaine_fonctionnel || 'N/A'}`
    ).join("\n");

    const systemPrompt = `Tu es un expert en architecture multi-agents. Assigne les sous-agents les plus pertinents à chaque agent spécialiste.

## RÈGLES
1. Chaque agent doit avoir 5-10 sous-agents pertinents
2. Les sous-agents doivent correspondre au domaine et à la mission de l'agent
3. Évite les doublons avec les liens déjà existants

## FORMAT DE SORTIE (JSON STRICT)
\`\`\`json
{
  "assignments": [
    {"agent_id": "uuid", "sub_agent_id": "uuid"},
    ...
  ]
}
\`\`\``;

    const userPrompt = `## SOUS-AGENTS DISPONIBLES
${subAgentList}

## AGENTS À CONFIGURER
${agentList}

## LIENS DÉJÀ EXISTANTS (À IGNORER)
${Array.from(existingSet).join(", ")}

Génère les assignations optimales pour chaque agent.`;

    console.log("Appel unique Gemini 3...");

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
      const errorText = await response.text();
      console.error("Erreur Gemini:", response.status, errorText);
      throw new Error(`Erreur Gemini: ${response.status}`);
    }

    const aiResponse = await response.json();
    const content = aiResponse.choices?.[0]?.message?.content || "";

    // Extraire le JSON
    const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/);
    if (!jsonMatch) {
      console.error("Pas de JSON trouvé:", content.substring(0, 500));
      throw new Error("Format de réponse invalide");
    }

    const parsed = JSON.parse(jsonMatch[1]) as { assignments: { agent_id: string; sub_agent_id: string }[] };
    const newAssignments = parsed.assignments || [];

    console.log(`${newAssignments.length} assignations générées`);

    // Filtrer les doublons
    const uniqueAssignments = newAssignments.filter(
      a => !existingSet.has(`${a.agent_id}-${a.sub_agent_id}`)
    );

    // Insérer les nouvelles assignations
    if (uniqueAssignments.length > 0) {
      const toInsert = uniqueAssignments.map(a => ({
        agent_id: a.agent_id,
        sub_agent_id: a.sub_agent_id,
        is_active: true,
        priority: 1,
      }));

      const { error: insertError } = await supabase
        .from("agent_sub_agents")
        .insert(toInsert);

      if (insertError) {
        console.error("Erreur insertion:", insertError);
        throw new Error(`Erreur insertion: ${insertError.message}`);
      }
    }

    console.log(`${uniqueAssignments.length} assignations insérées`);

    return new Response(
      JSON.stringify({
        success: true,
        total_agents: agents?.length || 0,
        total_sub_agents: subAgents?.length || 0,
        assignments_generated: newAssignments.length,
        assignments_inserted: uniqueAssignments.length,
        skipped: newAssignments.length - uniqueAssignments.length,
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