import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LOVABLE_AI_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const GEMINI_MODEL = "google/gemini-3-flash-preview";

interface SubAgentSpec {
  nom: string;
  description: string;
  capability_type: "tool" | "skill" | "knowledge" | "action";
  instructions: string;
  tools_config: string[];
  icon_name: string;
}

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

    // Charger les tâches existantes des templates agents
    const { data: tasks, error: tasksError } = await supabase
      .from("tasks")
      .select(`
        nom,
        description,
        expected_output,
        tools_recommended,
        agent:agents!inner(nom, domaine_fonctionnel, mission)
      `)
      .eq("actif", true)
      .eq("agents.est_template", true)
      .order("ordre");

    if (tasksError) {
      console.error("Erreur chargement tâches:", tasksError);
      throw new Error("Impossible de charger les tâches");
    }

    // Charger les sous-agents existants
    const { data: existingSubAgents } = await supabase
      .from("sub_agents")
      .select("nom, capability_type");

    const existingNames = (existingSubAgents || []).map(sa => sa.nom.toLowerCase());

    console.log(`Chargé ${tasks?.length || 0} tâches, ${existingSubAgents?.length || 0} sous-agents existants`);

    // Regrouper les tâches par domaine
    const tasksByDomain: Record<string, any[]> = {};
    for (const task of tasks || []) {
      const domain = (task.agent as any)?.domaine_fonctionnel || (task.agent as any)?.nom || "Général";
      if (!tasksByDomain[domain]) tasksByDomain[domain] = [];
      tasksByDomain[domain].push(task);
    }

    const systemPrompt = `Tu es un expert en architecture multi-agents IA. Ta mission est de concevoir des sous-agents réutilisables.

## OBJECTIF
Générer une liste exhaustive de sous-agents (micro-capabilities) nécessaires pour accomplir TOUTES les tâches des agents spécialistes.

## RÈGLES
1. Chaque sous-agent représente UNE capacité atomique réutilisable
2. Un sous-agent peut être partagé entre plusieurs agents
3. Les types de capacité sont: "tool" (outil technique), "skill" (compétence métier), "knowledge" (base de connaissances), "action" (action automatisable)
4. Les instructions doivent être précises et actionables
5. Les tools_config doivent correspondre à des outils techniques réalistes
6. Éviter les doublons avec les sous-agents existants

## SOUS-AGENTS EXISTANTS (NE PAS DUPLIQUER)
${existingNames.join(", ")}

## ICÔNES DISPONIBLES
Search, FileText, Image, Eye, Calculator, TrendingUp, Mail, Database, Calendar, CheckCircle, Wrench, Sparkles, BookOpen, Zap

## FORMAT DE SORTIE (JSON STRICT)
\`\`\`json
{
  "sub_agents": [
    {
      "nom": "Nom du sous-agent",
      "description": "Description courte (1 ligne)",
      "capability_type": "tool|skill|knowledge|action",
      "instructions": "Instructions détaillées d'exécution (2-3 phrases)",
      "tools_config": ["tool1", "tool2"],
      "icon_name": "IconName"
    }
  ]
}
\`\`\``;

    const userPrompt = `Voici les tâches à couvrir par domaine:

${Object.entries(tasksByDomain).map(([domain, domainTasks]) => `
### ${domain}
${(domainTasks as any[]).map(t => `- ${t.nom}: ${t.description}`).join("\n")}
`).join("\n")}

Génère TOUS les sous-agents nécessaires pour accomplir ces tâches. Pense aux capacités transversales (analyse, rédaction, recherche, calcul, validation, etc.) et aux capacités spécifiques par domaine.

IMPORTANT: 
- Génère au minimum 25-30 sous-agents
- Couvre TOUS les besoins identifiés dans les tâches
- Chaque sous-agent doit être unique et non redondant avec les existants`;

    console.log("Appel Gemini 3 pour génération des sous-agents...");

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
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Erreur Gemini:", response.status, errorText);
      throw new Error(`Erreur Gemini: ${response.status}`);
    }

    const aiResponse = await response.json();
    const content = aiResponse.choices?.[0]?.message?.content || "";
    
    console.log("Réponse Gemini reçue, extraction JSON...");

    // Extraire le JSON
    const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/);
    if (!jsonMatch) {
      console.error("Pas de JSON trouvé dans la réponse:", content.substring(0, 500));
      throw new Error("Format de réponse invalide");
    }

    const parsed = JSON.parse(jsonMatch[1]) as { sub_agents: SubAgentSpec[] };
    const newSubAgents = parsed.sub_agents || [];

    console.log(`${newSubAgents.length} sous-agents générés, insertion...`);

    // Filtrer les doublons par nom
    const uniqueSubAgents = newSubAgents.filter(
      sa => !existingNames.includes(sa.nom.toLowerCase())
    );

    // Insérer les nouveaux sous-agents
    const toInsert = uniqueSubAgents.map(sa => ({
      nom: sa.nom,
      description: sa.description,
      capability_type: sa.capability_type,
      instructions: sa.instructions,
      tools_config: sa.tools_config,
      icon_name: sa.icon_name,
      is_active: true,
    }));

    if (toInsert.length > 0) {
      const { error: insertError } = await supabase
        .from("sub_agents")
        .insert(toInsert);

      if (insertError) {
        console.error("Erreur insertion:", insertError);
        throw new Error(`Erreur insertion: ${insertError.message}`);
      }
    }

    console.log(`${toInsert.length} sous-agents insérés avec succès`);

    return new Response(
      JSON.stringify({
        success: true,
        generated: newSubAgents.length,
        inserted: toInsert.length,
        skipped: newSubAgents.length - toInsert.length,
        sub_agents: toInsert.map(sa => sa.nom)
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("Erreur génération sous-agents:", error);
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
