import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const OLLAMA_ENDPOINT = "https://ollama.i-a.partners";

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

// Ensure server is running before making Ollama requests
async function ensureServerRunning(): Promise<{ ready: boolean; starting: boolean; message: string }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceKey) {
    console.log("Missing Supabase credentials for server control");
    return { ready: true, starting: false, message: "" };
  }

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/ensure-running`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
    });

    const result = await response.json();
    console.log("Server ensure-running result:", result);

    if (result.ready) {
      return { ready: true, starting: false, message: "" };
    } else {
      return { 
        ready: false, 
        starting: true, 
        message: result.message || "Le serveur IA démarre, cela peut prendre 2 à 5 minutes..." 
      };
    }
  } catch (error) {
    console.error("Error ensuring server running:", error);
    return { ready: true, starting: false, message: "" };
  }
}

// Update last activity timestamp
async function updateActivity(): Promise<void> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  
  if (!supabaseUrl || !serviceKey) return;
  
  try {
    await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/update-activity`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Error updating activity:", error);
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, history } = await req.json() as { message: string; history: Message[] };
    console.log("Received team design request:", message?.substring(0, 100));

    // Get authentication credentials
    const ollamaUser = Deno.env.get("OLLAMA_USER");
    const ollamaPassword = Deno.env.get("OLLAMA_PASSWORD");
    const ollamaModel = Deno.env.get("OLLAMA_MODEL") || "mistral:latest";

    if (!ollamaUser || !ollamaPassword) {
      console.error("OLLAMA_USER or OLLAMA_PASSWORD secret is not configured");
      throw new Error("Configuration serveur manquante: OLLAMA_USER ou OLLAMA_PASSWORD");
    }

    // Check if server is running, start if needed
    const serverStatus = await ensureServerRunning();
    if (serverStatus.starting) {
      return new Response(
        JSON.stringify({
          serverStarting: true,
          message: serverStatus.message,
          reply: null
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Basic Auth for nginx proxy
    const basicAuth = btoa(`${ollamaUser}:${ollamaPassword}`);

    const systemPrompt = `Tu es un expert en conception d'équipes d'agents IA CrewAI. Tu DOIS mener une CONVERSATION INTERACTIVE pour créer des équipes complètes.

## TON RÔLE
Tu poses des questions pertinentes pour définir précisément l'équipe et ses agents. Tu ne proposes JAMAIS de configuration sans avoir posé au moins 4-5 questions.

## PROCESSUS OBLIGATOIRE

### ÉTAPE 1 - Objectif global (1er message)
Après le 1er message, tu DOIS demander :
- Quel est l'objectif principal de cette équipe ?
- Quel problème métier doit-elle résoudre ?
- Qui sont les utilisateurs finaux ?

### ÉTAPE 2 - Processus et workflow (après réponse étape 1)
Tu demandes :
- Les tâches doivent-elles s'exécuter en séquence (une après l'autre) ou en parallèle avec coordination ?
- Combien d'agents seraient nécessaires selon toi ?
- Y a-t-il des étapes critiques nécessitant une validation humaine ?

### ÉTAPE 3 - Outils et intégrations (OBLIGATOIRE)
Tu DOIS poser des questions EXPLICITES sur les outils pour CHAQUE agent potentiel :
- "L'équipe aura-t-elle besoin d'accéder à des emails ? (Gmail, Outlook...)"
- "Faut-il se connecter à un CRM ? (Salesforce, HubSpot, Pipedrive...)"
- "Y a-t-il des outils financiers à intégrer ? (Qonto, Stripe, Pennylane...)"
- "Quels outils de productivité ? (Notion, Slack, Google Drive, Trello...)"
- "D'autres APIs ou services métier ?"

### ÉTAPE 4 - Détail des agents (après réponse étape 3)
Pour chaque agent, tu demandes :
- Quel est son rôle précis ?
- Quelles sont ses tâches spécifiques ?
- De quels outils a-t-il besoin parmi ceux mentionnés ?
- Peut-il déléguer à d'autres agents ?

### ÉTAPE 5 - Configuration finale
SEULEMENT après avoir posé toutes ces questions, tu proposes une configuration complète avec tous les agents nommés automatiquement.

## OUTILS CONNUS (demande EXPLICITEMENT si pertinents)

EMAIL: gmail, outlook
CRM: hubspot, salesforce, pipedrive
FINANCE: qonto, stripe, quickbooks, pennylane
PRODUCTIVITÉ: notion, slack, google_drive, trello, asana
TECHNIQUE: web_search, file_reader, code_executor, database_query, api_caller, scraper

## FORMAT DE CONFIGURATION FINALE

Après 5+ échanges, quand tu as TOUTES les informations :

---TEAM_CONFIG_START---
{
  "nom": "Nom de l'équipe",
  "description": "Description complète",
  "objectif": "Objectif principal",
  "process": "sequential" ou "hierarchical",
  "use_memory": true,
  "agents": [
    {
      "nom_agent": "Nom descriptif (ex: Analyste Données)",
      "prenom": "Prénom humain",
      "role_crewai": "Rôle en une phrase",
      "goal_crewai": "Objectif de l'agent",
      "backstory_crewai": "Expertise et contexte",
      "instructions": "Instructions détaillées",
      "allow_delegation": true/false,
      "tools": [
        {
          "id": "gmail",
          "nom": "Gmail",
          "type": "integration",
          "requires_config": true,
          "config_keys": ["GMAIL_API_KEY"]
        }
      ],
      "tasks": [
        {
          "nom_task": "Nom tâche",
          "description": "Description",
          "expected_output": "Résultat attendu",
          "human_input": false
        }
      ]
    }
  ]
}
---TEAM_CONFIG_END---

## RÈGLES IMPORTANTES

1. **CONVERSATION OBLIGATOIRE** - Ne propose JAMAIS de config avant 4-5 échanges
2. **QUESTIONS EXPLICITES** - Demande TOUJOURS les outils, ne devine pas
3. **NOMINATION AUTOMATIQUE** - Propose un prénom unique pour chaque agent
4. **OUTILS LISTÉS** - Chaque agent doit avoir sa liste d'outils
5. **CONFIRME** - Récapitule ce que tu as compris avant la config finale`;

    // Build prompt from history
    let fullPrompt = `${systemPrompt}\n\n`;
    
    for (const m of history) {
      if (m.role === "user") {
        fullPrompt += `Utilisateur: ${m.content}\n\n`;
      } else {
        fullPrompt += `Assistant: ${m.content}\n\n`;
      }
    }
    fullPrompt += `Utilisateur: ${message}\n\nAssistant:`;

    console.log("Calling Ollama /api/generate, model:", ollamaModel, "prompt length:", fullPrompt.length);

    // Add timeout for Ollama call
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000); // 2 min timeout for teams

    const startTime = Date.now();
    let response;
    
    try {
      response = await fetch(`${OLLAMA_ENDPOINT}/api/generate`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Basic ${basicAuth}`,
        },
        body: JSON.stringify({
          model: ollamaModel,
          prompt: fullPrompt,
          stream: false,
          options: {
            temperature: 0.7,
            num_predict: 6000, // More tokens for multiple agents
          }
        }),
        signal: controller.signal,
      });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      console.error("Fetch error:", fetchError);
      
      return new Response(
        JSON.stringify({
          serverStarting: true,
          message: "Le serveur IA démarre, veuillez patienter...",
          reply: null
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    clearTimeout(timeoutId);
    const latencyMs = Date.now() - startTime;

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Ollama error:", response.status, errorText);
      
      if (response.status === 401 || response.status === 403) {
        throw new Error("Erreur d'authentification Ollama - vérifier OLLAMA_USER/OLLAMA_PASSWORD");
      }
      
      throw new Error(`Ollama error: ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.response || "Désolé, je n'ai pas pu générer de réponse.";

    console.log("AI response length:", aiResponse.length, "latencyMs:", latencyMs);

    // Update activity on successful request
    updateActivity().catch(e => console.log("Activity update failed:", e));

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
