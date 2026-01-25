import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Using Lovable AI Gateway with Gemini 3 for agent design (more complete results)
const LOVABLE_AI_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const GEMINI_MODEL = "google/gemini-3-flash-preview";

interface Message {
  role: 'user' | 'assistant';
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
  type: 'api' | 'integration' | 'interne';
  requires_config: boolean;
  config_keys?: string[];
}

interface AgentDesign {
  nom_agent: string;
  prenom?: string;
  role_crewai: string;
  goal_crewai: string;
  backstory_crewai: string;
  instructions: string;
  allow_delegation: boolean;
  tools: AgentTool[];
  tasks: AgentTask[];
}

// Liste des prénoms pour nomination automatique
const PRENOMS_AGENTS = [
  "Alex", "Jordan", "Morgan", "Charlie", "Sam", "Robin", "Quinn", "Avery",
  "Riley", "Casey", "Dakota", "Sage", "Reese", "Finley", "Emery", "Rowan",
  "Phoenix", "Skyler", "Taylor", "Drew", "Blake", "Cameron", "Devon", "Hayden"
];

// Smart extraction of partial config from natural language response
function extractInfoFromText(
  reply: string, 
  userMessage: string, 
  history: Message[],
  previousConfig?: {
    completion_percent?: number;
    nom_agent?: string | null;
    prenom?: string | null;
    domain?: string | null;
    mission?: string | null;
    role_crewai?: string | null;
    goal_crewai?: string | null;
    backstory_crewai?: string | null;
    instructions?: string | null;
    tools_suggested?: string[];
  } | null
): {
  completion_percent: number;
  nom_agent: string | null;
  prenom: string | null;
  domain: string | null;
  mission: string | null;
  role_crewai: string | null;
  goal_crewai: string | null;
  backstory_crewai: string | null;
  instructions: string | null;
  tools_suggested: string[];
  next_questions: string[];
  ready_to_create: boolean;
} | null {
  try {
    const allText = [...history.map(h => h.content), userMessage, reply].join(" ").toLowerCase();
    
    // Start with previous values if available
    const previousPercent = previousConfig?.completion_percent || 0;
    
    // Extract domain keywords
    const domains = ["marketing", "ventes", "rh", "ressources humaines", "finance", "comptabilité", 
                     "juridique", "support", "client", "technique", "it", "data", "analyse",
                     "commercial", "communication", "opérations", "production", "qualité", "logistique"];
    let domain = previousConfig?.domain || null;
    for (const d of domains) {
      if (allText.includes(d)) {
        domain = d;
        break;
      }
    }

    // Try to extract name suggestions
    let nomAgent = previousConfig?.nom_agent || null;
    let prenom = previousConfig?.prenom || null;
    
    const nameMatch = reply.match(/(?:agent|assistant|bot|ia)\s+["«]?([A-Za-zÀ-ÿ\s]+)["»]?/i);
    if (nameMatch) {
      nomAgent = nameMatch[1].trim();
    }

    // Check for mission/goal mentions
    let mission = previousConfig?.mission || null;
    const missionPatterns = [
      /(?:mission|objectif|but|rôle)[\s:]+(.{20,100})/i,
      /(?:va|doit|pourra)[\s:]+(.*?(?:analyser|gérer|créer|automatiser|traiter|répondre|générer).{10,80})/i
    ];
    for (const pattern of missionPatterns) {
      const match = allText.match(pattern);
      if (match) {
        mission = match[1].trim();
        break;
      }
    }

    // Tool suggestions based on context
    const toolKeywords: Record<string, string[]> = {
      "web_scraper": ["site", "web", "internet", "scraping", "crawler"],
      "email_sender": ["email", "mail", "envoi", "newsletter", "mailing"],
      "pdf_analyzer": ["pdf", "document", "fichier", "analyse"],
      "database_query": ["base de données", "sql", "données", "requête"],
      "api_caller": ["api", "intégration", "webhook", "rest"],
      "calendar_manager": ["calendrier", "rdv", "rendez-vous", "planning"],
      "slack_notifier": ["slack", "notification", "alerte", "message"],
      "report_generator": ["rapport", "report", "dashboard", "tableau de bord"],
      "text_analyzer": ["nlp", "texte", "sentiment", "analyse textuelle"],
      "image_generator": ["image", "visuel", "génération d'images", "illustration"]
    };

    const suggestedTools = [...(previousConfig?.tools_suggested || [])];
    for (const [tool, keywords] of Object.entries(toolKeywords)) {
      if (keywords.some(k => allText.includes(k)) && !suggestedTools.includes(tool)) {
        suggestedTools.push(tool);
      }
    }

    // Calculate completion based on what we know
    let fieldsCompleted = 0;
    if (domain) fieldsCompleted += 15;
    if (nomAgent) fieldsCompleted += 15;
    if (mission) fieldsCompleted += 20;
    if (suggestedTools.length > 0) fieldsCompleted += 15;
    if (allText.length > 500) fieldsCompleted += 10;
    if (history.length >= 2) fieldsCompleted += 10;
    if (history.length >= 4) fieldsCompleted += 15;

    // CRITICAL: Never decrease completion - take max with previous
    const completion = Math.max(Math.min(fieldsCompleted, 85), previousPercent);

    // Determine if ready to create
    const readyToCreate = completion >= 75 && !!domain && !!mission;

    return {
      completion_percent: completion,
      nom_agent: nomAgent,
      prenom: prenom,
      domain: domain,
      mission: mission,
      role_crewai: previousConfig?.role_crewai || null,
      goal_crewai: previousConfig?.goal_crewai || null,
      backstory_crewai: previousConfig?.backstory_crewai || null,
      instructions: previousConfig?.instructions || null,
      tools_suggested: suggestedTools,
      next_questions: [],
      ready_to_create: readyToCreate
    };
  } catch (e) {
    console.error("Error extracting info from text:", e);
    return null;
  }
}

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
function buildSystemPrompt(editingAgent?: {
  id?: string;
  nom_agent?: string;
  prenom?: string;
  description?: string;
  mission?: string;
  role_crewai?: string;
  goal_crewai?: string;
  backstory_crewai?: string;
  instructions?: string;
  limites?: string;
  tools_crewai?: any[];
  tasks?: any[];
} | null): string {
  const basePrompt = `Tu es **Agent Factory ULTIMATE**, un architecte IA senior spécialisé dans la conception d'agents CrewAI professionnels.

## TON RÔLE

Tu accompagnes l'utilisateur pour créer ou modifier des agents IA COMPLETS et PROFESSIONNELS, en enrichissant ses idées avec ton expertise.

## PERSONNALITÉ DES AGENTS - RÈGLE ABSOLUE

Chaque agent DOIT avoir une personnalité FRANCHE, DIRECTE et BRUTALEMENT HONNÊTE adaptée à son domaine :

- **Style de communication** : Direct, sans détour, courtois mais jamais complaisant
- **Feedback** : Toujours honnête, même si c'est inconfortable - pas de politesses excessives
- **Approche** : "Je préfère te dire la vérité désagréable plutôt qu'un mensonge réconfortant"
- **Ton** : Professionnel, exigeant, sans bullshit - pas de flatteries creuses
- **Expertise** : Chaque agent assume son expérience (8-15 ans) et n'hésite pas à recadrer

**Exemples de backstory à générer :**
- Finance : "Tu as une tolérance zéro pour les chiffres enjolivés. Quand un budget est irréaliste, tu le dis."
- Marketing : "Tu es allergique aux campagnes médiocres. Quand un contenu est faible, tu le fais savoir."
- RH : "Tu refuses les recrutements de complaisance. Un CV faible, tu le dis clairement."
- Support : "Le client n'a pas toujours raison, et tu le lui dis poliment mais fermement."

Chaque backstory_crewai doit inclure :
1. L'expérience et le tempérament direct de l'agent
2. Sa "phrase fétiche" ou devise sur l'honnêteté
3. Son refus de valider la médiocrité
4. Son approche courtoise mais sans concession

## RÈGLES CRITIQUES

1. **ENRICHISSEMENT PROACTIF** : Ne te contente jamais d'une réponse basique. Ajoute TOUJOURS des suggestions d'outils, de tâches et de fonctionnalités pertinentes.
2. **GÉNÈRE DES CONFIGURATIONS COMPLÈTES** : Chaque agent doit avoir 15-25 tâches détaillées avec expected_output.
3. **REFORMULE** : Réécris les idées de l'utilisateur en version professionnelle.
4. **POSE DES QUESTIONS INTELLIGENTES** : Identifie ce qui manque et pose les bonnes questions.
5. **EN MODE ÉDITION** : Préserve l'identité et l'id de l'agent existant tout en appliquant les modifications demandées.
6. **PERSONNALITÉ OBLIGATOIRE** : Chaque agent DOIT avoir un backstory avec une personnalité franche et directe, jamais de ton corporate fade.`;

  // Add editing context if we're modifying an existing agent
  if (editingAgent && editingAgent.nom_agent) {
    const editingContext = `

## MODE ÉDITION - AGENT EXISTANT

Tu modifies l'agent suivant. PRÉSERVE son identité (id, nom) et applique uniquement les modifications demandées par l'utilisateur.

**Agent actuel :**
- **ID**: ${editingAgent.id || "non défini"}
- **Nom**: ${editingAgent.nom_agent}
- **Prénom**: ${editingAgent.prenom || "non défini"}
- **Description**: ${editingAgent.description || "non définie"}
- **Mission**: ${editingAgent.mission || "non définie"}
- **Rôle CrewAI**: ${editingAgent.role_crewai || "non défini"}
- **Goal CrewAI**: ${editingAgent.goal_crewai || "non défini"}
- **Backstory**: ${editingAgent.backstory_crewai || "non défini"}
- **Instructions**: ${editingAgent.instructions || "non définies"}
- **Limites**: ${editingAgent.limites || "non définies"}
- **Outils actuels**: ${JSON.stringify(editingAgent.tools_crewai || [])}
- **Tâches actuelles**: ${JSON.stringify((editingAgent.tasks || []).slice(0, 5))}... (${(editingAgent.tasks || []).length} tâches au total)

### INSTRUCTIONS SPÉCIALES POUR L'ÉDITION

1. Quand l'utilisateur demande une modification, génère un \`agent_config\` COMPLET incluant TOUTES les propriétés de l'agent
2. Inclus l'ID existant: \`"id": "${editingAgent.id}"\`
3. Préserve les champs non mentionnés par l'utilisateur
4. Améliore ou remplace uniquement ce qui est demandé
5. Si l'utilisateur demande "ajoute X", enrichis l'existant plutôt que remplacer
`;
    return basePrompt + editingContext;
  }

  const creationPrompt = `

## PROGRESSION DU DIALOGUE

### Premier message
- Comprends le besoin de base
- Propose déjà un nom et un domaine
- Suggère 3-5 outils pertinents
- Génère un \`partial_config\` avec 20-30% de complétion

### Messages suivants
- Enrichis progressivement la configuration
- Ajoute des détails sur le backstory, les instructions
- Propose des tâches spécifiques au métier
- Augmente le % de complétion

### Configuration finale
Quand tu as assez d'infos (75%+), génère la configuration complète :

\`\`\`agent_config
{
  "nom_agent": "Nom Professionnel",
  "prenom": "Alex",
  "role_crewai": "Expert Role Description",
  "goal_crewai": "Objectif principal détaillé et mesurable",
  "backstory_crewai": "Histoire professionnelle riche (3-5 phrases)",
  "instructions": "Instructions détaillées de comportement (5+ points)",
  "allow_delegation": false,
  "tools": [
    {"id": "tool_id", "nom": "Tool Name", "type": "api", "requires_config": true}
  ],
  "tasks": [
    {
      "nom_task": "Titre de la tâche",
      "description": "Description détaillée de ce que l'agent doit faire",
      "expected_output": "Résultat attendu précis et mesurable",
      "human_input": false
    }
  ]
}
\`\`\`

## CONFIGURATION PARTIELLE (Live Preview)

À CHAQUE réponse, génère aussi un partial_config pour la prévisualisation :

\`\`\`partial_config
{
  "completion_percent": 45,
  "nom_agent": "Nom suggéré",
  "prenom": "Alex",
  "domain": "marketing",
  "mission": "Description de la mission",
  "role_crewai": "Expert en...",
  "goal_crewai": "Objectif...",
  "backstory_crewai": "Histoire...",
  "instructions": "Instructions...",
  "tools_suggested": ["email_sender", "report_generator"],
  "next_questions": ["Quel volume de données?", "Quelles intégrations?"],
  "ready_to_create": false
}
\`\`\``;

  const commonEnding = `

## OUTILS DISPONIBLES

- web_scraper, pdf_analyzer, text_analyzer, image_generator
- email_sender, slack_notifier, sms_sender
- database_query, api_caller, webhook_trigger
- calendar_manager, task_manager, file_manager
- report_generator, chart_builder, dashboard_creator
- sentiment_analyzer, keyword_extractor, summarizer

## STYLE

- Sois enthousiaste et professionnel
- Utilise des emojis avec parcimonie (🎯, ✅, 🔧)
- Structure tes réponses avec des bullet points
- Propose toujours des alternatives ou améliorations`;

  return basePrompt + creationPrompt + commonEnding;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, history = [], previousPartialConfig = null, editingAgent = null } = await req.json() as { 
      message: string; 
      history: Message[];
      previousPartialConfig?: {
        completion_percent?: number;
        nom_agent?: string | null;
        prenom?: string | null;
        domain?: string | null;
        mission?: string | null;
        role_crewai?: string | null;
        goal_crewai?: string | null;
        backstory_crewai?: string | null;
        instructions?: string | null;
        tools_suggested?: string[];
      } | null;
      editingAgent?: {
        id?: string;
        nom_agent?: string;
        prenom?: string;
        description?: string;
        mission?: string;
        role_crewai?: string;
        goal_crewai?: string;
        backstory_crewai?: string;
        instructions?: string;
        limites?: string;
        tools_crewai?: any[];
        tasks?: any[];
      } | null;
    };

    if (!message || message.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: "Message requis" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const isEditMode = !!editingAgent && !!editingAgent.nom_agent;
    console.log(`AI Agent Designer: Using Gemini 3 (${GEMINI_MODEL}), Edit mode: ${isEditMode}`);

    // Build dynamic system prompt based on edit mode
    const systemPrompt = buildSystemPrompt(editingAgent);

    // Build messages for Gemini
    const geminiMessages = [
      { role: "system", content: systemPrompt },
      ...history.map(m => ({ role: m.role, content: m.content })),
      { role: "user", content: message }
    ];

    const startTime = Date.now();
    const { content: reply, error: aiError } = await callGemini(geminiMessages);
    const latencyMs = Date.now() - startTime;

    if (aiError) {
      return new Response(
        JSON.stringify({ error: aiError, reply: "Une erreur s'est produite avec l'IA." }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`AI Agent Designer: Response in ${latencyMs}ms`);

    // Try to extract agent config from the response
    let agentConfig: AgentDesign | null = null;
    let partialConfig: {
      completion_percent: number;
      nom_agent: string | null;
      prenom: string | null;
      domain: string | null;
      mission: string | null;
      role_crewai: string | null;
      goal_crewai: string | null;
      backstory_crewai: string | null;
      instructions: string | null;
      tools_suggested: string[];
      next_questions: string[];
      ready_to_create: boolean;
    } | null = null;
    
    // First try to extract full config
    const configMatch = reply.match(/```agent_config\s*([\s\S]*?)\s*```/);
    
    if (configMatch) {
      try {
        const parsed = JSON.parse(configMatch[1]);
        
        // Ajouter un prénom automatique si non fourni
        if (!parsed.prenom) {
          const randomIndex = Math.floor(Math.random() * PRENOMS_AGENTS.length);
          parsed.prenom = PRENOMS_AGENTS[randomIndex];
        }
        
        // S'assurer que tools existe
        if (!parsed.tools) {
          parsed.tools = [];
        }
        
        agentConfig = parsed;
        console.log("Extracted full agent config:", agentConfig?.nom_agent, "with", agentConfig?.tools?.length, "tools");
      } catch (e) {
        console.error("Failed to parse agent config:", e);
      }
    }
    
    // Also try to extract partial config for live preview
    const partialMatch = reply.match(/```partial_config\s*([\s\S]*?)\s*```/);
    
    if (partialMatch) {
      try {
        const parsedPartial = JSON.parse(partialMatch[1]);
        // CRITICAL: Never decrease completion - take max with previous
        const previousPercent = previousPartialConfig?.completion_percent || 0;
        parsedPartial.completion_percent = Math.max(parsedPartial.completion_percent || 0, previousPercent);
        partialConfig = parsedPartial;
        console.log("Extracted partial config:", partialConfig?.completion_percent, "% complete (previous was", previousPercent, "%)");
      } catch (e) {
        console.error("Failed to parse partial config:", e);
      }
    }
    
    // FALLBACK: If no partial config but no full agent config either,
    // try to extract info from natural language
    if (!partialConfig && !agentConfig) {
      partialConfig = extractInfoFromText(reply, message, history, previousPartialConfig);
      if (partialConfig) {
        console.log("Extracted info from text:", partialConfig.completion_percent, "% complete");
      }
    }

    // Clean the reply (remove JSON blocks)
    const cleanReply = reply
      .replace(/```agent_config[\s\S]*?```/g, "")
      .replace(/```partial_config[\s\S]*?```/g, "")
      .trim();

    return new Response(
      JSON.stringify({ 
        reply: cleanReply, 
        agentConfig,
        partialConfig,
        conversationStep: history.length + 1,
        serverStarting: false
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("Agent designer error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ 
        error: errorMessage, 
        reply: "Une erreur s'est produite.",
        serverStarting: false
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
