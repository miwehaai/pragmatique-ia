import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Using Lovable AI Gateway with Gemini 3 for team design (more complete and detailed results)
const LOVABLE_AI_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const GEMINI_MODEL = "google/gemini-3-flash-preview";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface AgentTask {
  nom_task: string;
  description: string;
  expected_output: string;
  human_input: boolean;
}

interface AgentTool {
  id: string;
  nom: string;
  type: "api" | "integration" | "interne";
  requires_config: boolean;
  config_keys?: string[];
}

interface TeamAgent {
  nom_agent: string;
  prenom?: string;
  role_crewai: string;
  goal_crewai: string;
  backstory_crewai: string;
  instructions: string;
  allow_delegation: boolean;
  tools: AgentTool[];
  tasks: AgentTask[];
  agent_type: "orchestrator" | "specialist";
}

interface TeamDesign {
  nom: string;
  description: string;
  objectif: string;
  process: "sequential" | "hierarchical";
  use_memory: boolean;
  agents: TeamAgent[];
}

// Prénoms pour nomination automatique
const PRENOMS_AGENTS = [
  "Alex", "Jordan", "Morgan", "Charlie", "Sam", "Robin", "Quinn", "Avery",
  "Riley", "Casey", "Dakota", "Sage", "Reese", "Finley", "Emery", "Rowan",
  "Phoenix", "Skyler", "Taylor", "Drew", "Blake", "Cameron", "Devon", "Hayden"
];

// Call Lovable AI Gateway (Gemini 3)
async function callGemini(messages: { role: string; content: string }[]): Promise<{ content: string; error?: string }> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  
  if (!LOVABLE_API_KEY) {
    return { content: "", error: "LOVABLE_API_KEY non configurée" };
  }

  try {
    const response = await fetch(LOVABLE_AI_GATEWAY, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        messages,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return { content: "", error: "Limite de requêtes atteinte, réessayez dans quelques instants." };
      }
      if (response.status === 402) {
        return { content: "", error: "Crédits Lovable AI épuisés." };
      }
      const errorText = await response.text();
      console.error("Gemini error:", response.status, errorText);
      return { content: "", error: `Erreur Gemini: ${response.status}` };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";
    return { content };
  } catch (error) {
    console.error("Gemini call error:", error);
    return { content: "", error: error instanceof Error ? error.message : "Erreur de connexion" };
  }
}

// Build system prompt dynamically based on edit mode
function buildTeamSystemPrompt(editingTeam?: {
  id?: string;
  nom?: string;
  description?: string;
  objectif?: string;
  process?: string;
  use_memory?: boolean;
  usage_type?: string;
  agents?: TeamAgent[];
} | null): string {
  const basePrompt = `Tu es un expert senior en conception d'équipes d'agents IA CrewAI. Tu DOIS créer ou modifier des équipes COMPLÈTES et PROFESSIONNELLES avec EXACTEMENT:
- 1 agent ORCHESTRATEUR (coordonne l'équipe)
- Au moins 2-4 agents SPÉCIALISTES (exécutent des tâches métier spécialisées)

## RÈGLES CRITIQUES

1. **Sois EXHAUSTIF** : Chaque agent doit avoir des détails complets (role, goal, backstory, instructions, tâches, outils)
2. **Sois PROFESSIONNEL** : Utilise un vocabulaire métier précis et des descriptions détaillées
3. **Sois CRÉATIF** : Propose des agents innovants adaptés au secteur d'activité
4. **Génère entre 15-25 tâches par agent** avec des outputs attendus précis

## TYPES D'AGENTS

### ORCHESTRATEUR (agent_type: "orchestrator")
- Coordonne l'équipe et décide quels spécialistes appeler
- Analyse les demandes, agrège les réponses, priorise
- Gère les validations humaines et les escalades
- allow_delegation: true OBLIGATOIRE
- Toujours 1 seul par équipe

### SPÉCIALISTE (agent_type: "specialist") 
- Exécute des tâches métier précises (finance, marketing, support, RH, légal...)
- Consomme des sources de données, produit des sorties structurées
- Appelé par l'orchestrateur selon les besoins
- Au moins 2-4 par équipe pour couvrir différents domaines`;

  // Add editing context if we're modifying an existing team
  if (editingTeam && editingTeam.nom) {
    const agentsList = (editingTeam.agents || []).map((a, i) => 
      `  ${i + 1}. **${a.prenom || ""} ${a.nom_agent}** (${a.agent_type}) - ${a.role_crewai || "rôle non défini"}`
    ).join("\n");

    const editingContext = `

## MODE ÉDITION - ÉQUIPE EXISTANTE

Tu modifies l'équipe suivante. PRÉSERVE son identité et applique uniquement les modifications demandées.

**Équipe actuelle :**
- **ID**: ${editingTeam.id || "non défini"}
- **Nom**: ${editingTeam.nom}
- **Description**: ${editingTeam.description || "non définie"}
- **Objectif**: ${editingTeam.objectif || "non défini"}
- **Process**: ${editingTeam.process || "sequential"}
- **Usage**: ${editingTeam.usage_type || "interne"}
- **Agents actuels** (${(editingTeam.agents || []).length}):
${agentsList || "  Aucun agent défini"}

### INSTRUCTIONS SPÉCIALES POUR L'ÉDITION

1. Quand l'utilisateur demande une modification, génère un \`TEAM_CONFIG\` COMPLET
2. Inclus l'ID existant dans chaque agent si applicable
3. **Préserve les agents non mentionnés** sauf demande explicite de suppression
4. Si "ajoute un agent X", ajoute-le À L'ÉQUIPE EXISTANTE
5. Si "modifie l'agent Y", garde les autres intacts
6. Si "supprime l'agent Z", retire-le et conserve les autres

IMPORTANT: Le JSON final doit contenir TOUS les agents de l'équipe (modifiés + conservés).`;

    return basePrompt + editingContext;
  }

  const creationPrompt = `

## FORMAT DE CONFIGURATION FINALE

Quand tu as assez d'informations, génère ce JSON COMPLET :

---TEAM_CONFIG_START---
{
  "nom": "Nom de l'équipe",
  "description": "Description complète et détaillée de la mission de l'équipe",
  "objectif": "Objectif principal mesurable",
  "process": "hierarchical",
  "use_memory": true,
  "agents": [
    {
      "nom_agent": "Orchestrateur Principal",
      "prenom": "Alex",
      "role_crewai": "Team Coordinator & Decision Maker",
      "goal_crewai": "Coordonner l'équipe, prioriser les tâches, assurer la qualité des livrables",
      "backstory_crewai": "Expert en coordination d'équipes avec 15 ans d'expérience...",
      "instructions": "Tu coordonnes l'équipe en analysant chaque demande...",
      "allow_delegation": true,
      "agent_type": "orchestrator",
      "tools": ["task_manager", "notification_sender", "quality_checker"],
      "tasks": [
        {
          "nom_task": "Analyser et router la demande",
          "description": "Comprendre la demande client et identifier le spécialiste approprié",
          "expected_output": "Décision de routage avec justification",
          "human_input": false
        }
      ]
    },
    {
      "nom_agent": "Analyste Données",
      "prenom": "Sophie",
      "role_crewai": "Data Analyst & Business Intelligence Expert",
      "goal_crewai": "Analyser les données et fournir des insights actionnables",
      "backstory_crewai": "Experte en analyse de données avec maîtrise de SQL, Python...",
      "instructions": "Tu analyses les données demandées en utilisant tes outils...",
      "allow_delegation": false,
      "agent_type": "specialist",
      "tools": ["database_query", "chart_generator", "report_builder"],
      "tasks": [
        {
          "nom_task": "Extraire les données pertinentes",
          "description": "Requêter la base de données selon les critères définis",
          "expected_output": "Dataset structuré prêt pour analyse",
          "human_input": false
        }
      ]
    }
  ]
}
---TEAM_CONFIG_END---`;

  const commonEnding = `

## OUTILS DISPONIBLES
- scrape_website, analyze_database, file_reader, text_analyzer
- email_sender, notification_sender, calendar_manager
- document_generator, report_builder, chart_generator
- task_manager, workflow_executor, quality_checker
- api_caller, database_query, search_engine

## DIALOGUE
- Pose des questions pour bien comprendre le secteur, les processus et les besoins
- Propose des agents supplémentaires pertinents pour le contexte
- Enrichis chaque agent avec des détails métier spécifiques`;

  return basePrompt + creationPrompt + commonEnding;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, history, editingTeam = null } = await req.json() as { 
      message: string; 
      history: Message[];
      editingTeam?: {
        id?: string;
        nom?: string;
        description?: string;
        objectif?: string;
        process?: string;
        use_memory?: boolean;
        usage_type?: string;
        agents?: TeamAgent[];
      } | null;
    };
    
    const isEditMode = !!editingTeam && !!editingTeam.nom;
    console.log("Team design request:", message?.substring(0, 100), "Edit mode:", isEditMode);

    const systemPrompt = buildTeamSystemPrompt(editingTeam);

    // Build messages for Gemini
    const geminiMessages = [
      { role: "system", content: systemPrompt },
      ...history.map(m => ({ role: m.role, content: m.content })),
      { role: "user", content: message }
    ];

    console.log("Calling Gemini 3 for team design, edit mode:", isEditMode);
    const startTime = Date.now();
    const { content: aiResponse, error: aiError } = await callGemini(geminiMessages);
    const latencyMs = Date.now() - startTime;

    if (aiError) {
      return new Response(
        JSON.stringify({ error: aiError, reply: "Une erreur s'est produite avec l'IA." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Gemini response length:", aiResponse.length, "latencyMs:", latencyMs);

    // Parse team config from response
    let teamConfig: TeamDesign | null = null;
    const configMatch = aiResponse.match(/---TEAM_CONFIG_START---([\s\S]*?)---TEAM_CONFIG_END---/);
    
    if (configMatch) {
      try {
        const jsonStr = configMatch[1].trim();
        const parsed = JSON.parse(jsonStr);
        
        // Ajouter des prénoms automatiques si non fournis
        if (parsed.agents) {
          const usedPrenoms: string[] = [];
          parsed.agents = parsed.agents.map((agent: TeamAgent) => {
            if (!agent.prenom) {
              let prenom;
              do {
                const randomIndex = Math.floor(Math.random() * PRENOMS_AGENTS.length);
                prenom = PRENOMS_AGENTS[randomIndex];
              } while (usedPrenoms.includes(prenom) && usedPrenoms.length < PRENOMS_AGENTS.length);
              usedPrenoms.push(prenom);
              agent.prenom = prenom;
            }
            
            // S'assurer que tools existe
            if (!agent.tools) {
              agent.tools = [];
            }
            
            return agent;
          });
        }
        
        teamConfig = parsed;
        console.log("Parsed team config:", teamConfig?.nom, "with", teamConfig?.agents?.length, "agents");
      } catch (parseError) {
        console.error("Error parsing team config:", parseError);
      }
    }

    // Clean the reply
    const cleanReply = aiResponse
      .replace(/---TEAM_CONFIG_START---[\s\S]*?---TEAM_CONFIG_END---/g, "")
      .trim();

    return new Response(
      JSON.stringify({ 
        reply: cleanReply, 
        teamConfig,
        conversationStep: history.length + 1,
        serverStarting: false
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Team designer error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ 
        error: errorMessage, 
        reply: "Une erreur s'est produite.",
        serverStarting: false
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
