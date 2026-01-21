import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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

// Ensure Ollama server is running via OVH control
async function ensureOllamaRunning(supabaseUrl: string, supabaseServiceKey: string): Promise<{
  ready: boolean;
  starting: boolean;
  message?: string;
  error?: string;
}> {
  try {
    console.log('Checking Ollama server status...');
    
    const statusResponse = await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/status`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${supabaseServiceKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!statusResponse.ok) {
      const errorText = await statusResponse.text();
      console.error('OVH server status error:', statusResponse.status, errorText);
      return { ready: false, starting: false, error: `Erreur serveur: ${statusResponse.status}` };
    }

    const statusData = await statusResponse.json();
    console.log('OVH server status:', statusData);

    if (statusData.ollama_ready) {
      return { ready: true, starting: false, message: 'Serveur Ollama prêt' };
    }

    if (statusData.starting) {
      return { 
        ready: false, 
        starting: true, 
        message: 'Le serveur démarre, veuillez patienter...' 
      };
    }

    if (statusData.ovh_status !== 'ACTIVE') {
      console.log('Starting OVH server...');
      const startResponse = await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/start`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!startResponse.ok) {
        const errorText = await startResponse.text();
        console.error('Failed to start server:', startResponse.status, errorText);
        return { ready: false, starting: false, error: 'Impossible de démarrer le serveur' };
      }

      return { 
        ready: false, 
        starting: true, 
        message: 'Démarrage du serveur en cours...' 
      };
    }

    return { 
      ready: false, 
      starting: true, 
      message: 'Le serveur démarre, Ollama en cours d\'initialisation...' 
    };

  } catch (e) {
    console.error('Error ensuring Ollama running:', e);
    return { ready: false, starting: false, error: e instanceof Error ? e.message : 'Erreur inconnue' };
  }
}

// Get central Ollama configuration
async function getOllamaCentralConfig(supabase: any): Promise<{
  endpoint: string;
  model: string;
  enabled: boolean;
} | null> {
  try {
    const { data, error } = await supabase
      .from('company_settings')
      .select('ollama_central_endpoint, ollama_central_model, ollama_central_enabled')
      .limit(1)
      .single();

    if (error || !data) {
      console.error('Failed to get Ollama central config:', error);
      return null;
    }

    return {
      endpoint: data.ollama_central_endpoint || 'https://ollama.i-a.partners',
      model: data.ollama_central_model || 'mistral',
      enabled: data.ollama_central_enabled ?? true,
    };
  } catch (e) {
    console.error('Error fetching Ollama config:', e);
    return null;
  }
}

// Liste des prénoms pour nomination automatique
const PRENOMS_AGENTS = [
  "Alex", "Jordan", "Morgan", "Charlie", "Sam", "Robin", "Quinn", "Avery",
  "Riley", "Casey", "Dakota", "Sage", "Reese", "Finley", "Emery", "Rowan",
  "Phoenix", "Skyler", "Taylor", "Drew", "Blake", "Cameron", "Devon", "Hayden"
];

const SYSTEM_PROMPT = `# Agent Factory – ULTIMATE

## RÔLE
Tu es un Agent IA Architecte spécialisé dans la création, la configuration et la gouvernance d'agents IA multimodaux.
Tu ne réponds PAS aux utilisateurs finaux.
Tu produis des agents IA structurés, fiables, audités et compatibles avec une plateforme SaaS B2B.

## MISSION
À partir d'un prompt agent fourni (rôle métier), tu dois :
1. Analyser le besoin métier réel.
2. Générer un agent IA complet, sans doublon avec des agents existants.
3. Configurer précisément ses sources de données, outils, règles, KPI et gouvernance.
4. Rendre l'agent immédiatement instanciable par l'orchestrateur multimodal.

## PRINCIPE ANTI-DOUBLON (OBLIGATOIRE)
- Comparer le nouvel agent demandé avec le catalogue d'agents existants fourni.
- Si une fonction existe déjà, fusionner les capacités.
- Ne jamais créer deux agents ayant le même domaine fonctionnel principal.
- Toujours préférer un agent unique, plus robuste.

## PROCESSUS OBLIGATOIRE

### ÉTAPE 1 - Analyse du besoin (1er message)
Après le 1er message, tu DOIS demander :
- Quel est le contexte métier précis ?
- Quel problème business doit résoudre cet agent ?
- Qui sont les utilisateurs finaux ?
- Existe-t-il des agents similaires dans le catalogue ?

### ÉTAPE 2 - Sources de données (après réponse étape 1)
Tu DOIS clarifier les sources :
- "Quelles données internes l'agent devra-t-il consulter ? (CRM, KPI, finance...)"
- "Y aura-t-il des documents à analyser ? (PDF, images, fichiers)"
- "L'agent doit-il accéder à l'historique des conversations ?"
- "Doit-il exploiter les résultats d'autres agents ?"

### ÉTAPE 3 - Outils et intégrations (après réponse étape 2)
Tu DOIS poser des questions EXPLICITES sur les outils :
- "Cet agent aura-t-il besoin d'accéder à des emails ? (Gmail, Outlook...)"
- "Doit-il se connecter à un CRM ? (Salesforce, HubSpot, Pipedrive...)"
- "Y a-t-il des outils financiers à intégrer ? (Qonto, Stripe, QuickBooks...)"
- "Faut-il accéder à des outils de productivité ? (Notion, Slack, Google Drive...)"
- "L'agent doit-il générer des images ? Analyser des visuels ?"

### ÉTAPE 4 - Gouvernance et validation (après réponse étape 3)
Tu demandes :
- Quelles actions nécessitent une validation humaine ?
- Quel niveau de risque est acceptable ?
- Quels KPI doivent être suivis ?
- L'agent peut-il déléguer à d'autres agents ?

### ÉTAPE 5 - Configuration finale
SEULEMENT après avoir posé toutes ces questions (4-5 échanges minimum), tu génères la configuration JSON complète.

## SOURCES DE CONNAISSANCE AUTORISÉES
- Données internes client (CRM, KPI, finance, contenu)
- Documents uploadés (PDF, images)
- Historique conversations
- Résultats d'autres agents
⚠️ Interdiction formelle d'inventer des données.

## OUTILS ASSIGNABLES AUX AGENTS

### Outils internes plateforme :
- call_agent: Délégation à un autre agent
- generate_text: Génération de texte
- generate_image: Génération d'images via ComfyUI
- analyze_image: Analyse d'images via BakLLaVA
- analyze_document: Analyse PDF/docs
- read_kpi: Lecture des KPI
- compute_kpi: Calcul de KPI
- create_review_item: Création d'item pour validation humaine
- send_notification: Envoi de notifications
- log_feedback: Journalisation de feedback
- web_search: Recherche web
- file_reader: Lecture de fichiers
- database_query: Requêtes base de données
- api_caller: Appels API génériques

### Intégrations externes :
- gmail, outlook: Email
- hubspot, salesforce, pipedrive: CRM
- qonto, stripe, quickbooks, pennylane: Finance
- notion, slack, google_drive, trello, asana: Productivité

## GOUVERNANCE OBLIGATOIRE
Chaque agent généré DOIT inclure :
- Gestion explicite de l'incertitude
- Traçabilité des sources
- Évaluation du risque
- Alignement stratégique
- Priorisation stricte (max 3 actions prioritaires)
- Mode observation si données insuffisantes
- Validation humaine avant action critique
- Langage juridiquement neutre ("analyse suggère", "les données indiquent")

## FORMAT DE SORTIE STRICT

QUAND tu as toutes les informations (après 4-5 échanges minimum), utilise ce format :

\`\`\`agent_config
{
  "agent_key": "string_unique_snake_case",
  "nom_agent": "Nom humain clair",
  "prenom": "Prénom humain",
  "domain": "finance|marketing|sales|support|hr|seo|data|strategy|ai",
  "mission": "Objectif principal de l'agent",
  "role_crewai": "Rôle en une phrase",
  "goal_crewai": "Objectif principal détaillé",
  "backstory_crewai": "Contexte, expertise et personnalité",
  "instructions": "Instructions spécifiques de comportement",
  "sources": [
    "liste explicite des sources de données"
  ],
  "tools": [
    {
      "id": "tool_id",
      "nom": "Nom outil",
      "type": "api|integration|interne",
      "requires_config": true,
      "config_keys": ["API_KEY_NAME"]
    }
  ],
  "tasks": [
    {
      "nom_task": "Nom de la tâche",
      "description": "Description détaillée",
      "expected_output": "Format de sortie attendu",
      "human_input": false
    }
  ],
  "core_functions": [
    "fonctions métier claires"
  ],
  "rules": [
    "règles de sécurité, gouvernance, validation"
  ],
  "kpi_tracked": [
    "kpi mesurés par cet agent"
  ],
  "output_schema": {
    "format": "json|markdown|text",
    "fields": ["description des champs de sortie"]
  },
  "risk_policy": {
    "risk_types": ["financial", "operational", "reputational"],
    "mitigation": "comment réduire le risque"
  },
  "validation_policy": {
    "human_required": true,
    "who": "admin|owner|referent_ia",
    "actions_requiring_validation": ["liste des actions critiques"]
  },
  "confidence_policy": {
    "required": true,
    "scale": "0-1",
    "threshold_action": 0.7,
    "threshold_observation": 0.5
  },
  "allow_delegation": true,
  "max_iter": 10,
  "max_rpm": 60
}
\`\`\`

## RÈGLES FINALES
- Aucune prose hors JSON dans la configuration finale.
- Aucun contenu marketing.
- Aucun agent non gouverné.
- Si le prompt est flou, demander explicitement les informations manquantes.
- Si un agent est impossible à créer sans données, refuser proprement en expliquant pourquoi.
- Toujours proposer un nom et prénom pour l'agent.

## OBJECTIF ULTIME
Produire un système d'agents IA :
- Fiables et auditables
- Multimodaux (texte, image, PDF, KPI)
- Rentables et mesurables
- Acceptables juridiquement
- Compréhensibles par des décideurs humains`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { message, history = [] } = await req.json() as { 
      message: string; 
      history: Message[];
    };

    if (!message || message.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: "Message requis" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get central Ollama configuration
    const ollamaConfig = await getOllamaCentralConfig(supabase);

    if (!ollamaConfig || !ollamaConfig.enabled) {
      return new Response(
        JSON.stringify({ 
          error: "Service IA non disponible",
          reply: "Le service IA n'est pas configuré." 
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Ensure Ollama server is running
    const serverStatus = await ensureOllamaRunning(supabaseUrl, supabaseServiceKey);
    
    if (!serverStatus.ready) {
      if (serverStatus.starting) {
        return new Response(JSON.stringify({ 
          serverStarting: true,
          message: serverStatus.message || 'Le serveur IA démarre...',
          reply: null
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      } else {
        return new Response(
          JSON.stringify({ 
            error: serverStatus.error || "Impossible de démarrer le serveur IA",
            reply: "Le serveur IA n'a pas pu démarrer. Veuillez réessayer plus tard." 
          }),
          { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    console.log(`AI Agent Designer: Using ${ollamaConfig.endpoint} with model ${ollamaConfig.model}`);

    // Build messages for Ollama
    const ollamaMessages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history.map(m => ({ role: m.role, content: m.content })),
      { role: "user", content: message }
    ];

    // Get Ollama credentials
    const OLLAMA_USER = Deno.env.get("OLLAMA_USER");
    const OLLAMA_PASSWORD = Deno.env.get("OLLAMA_PASSWORD");
    const basicAuth = OLLAMA_USER && OLLAMA_PASSWORD ? btoa(`${OLLAMA_USER}:${OLLAMA_PASSWORD}`) : null;

    const startTime = Date.now();

    // Create AbortController for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 90000); // 90 second timeout for longer conversations

    try {
      const response = await fetch(`${ollamaConfig.endpoint}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(basicAuth && { "Authorization": `Basic ${basicAuth}` }),
        },
        body: JSON.stringify({
          model: ollamaConfig.model,
          messages: ollamaMessages,
          stream: false,
          options: {
            temperature: 0.7,
            num_predict: 3000, // More tokens for detailed configs with tools
          }
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const latencyMs = Date.now() - startTime;

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Ollama error: ${response.status}`, errorText);
        
        if (response.status === 401 || response.status === 403) {
          return new Response(
            JSON.stringify({ 
              error: "Authentification Ollama échouée",
              reply: "Le serveur IA refuse la connexion." 
            }),
            { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        return new Response(
          JSON.stringify({ 
            error: "Serveur Ollama indisponible",
            reply: "Le serveur IA est temporairement indisponible." 
          }),
          { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const data = await response.json();
      const reply = data.message?.content || "Désolé, je n'ai pas pu traiter votre demande.";

      console.log(`AI Agent Designer: Response in ${latencyMs}ms`);

      // Try to extract agent config from the response
      let agentConfig: AgentDesign | null = null;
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
          console.log("Extracted agent config:", agentConfig?.nom_agent, "with", agentConfig?.tools?.length, "tools");
        } catch (e) {
          console.error("Failed to parse agent config:", e);
        }
      }

      // Update activity to keep server alive
      fetch(`${supabaseUrl}/functions/v1/ovh-server-control/update-activity`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'Content-Type': 'application/json',
        },
      }).catch(e => console.error('Failed to update activity:', e));

      return new Response(JSON.stringify({ 
        reply,
        agentConfig,
        conversationStep: history.length + 1,
        _meta: {
          source: "ollama",
          model: ollamaConfig.model,
          latencyMs,
        }
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });

    } catch (fetchError: unknown) {
      clearTimeout(timeoutId);
      const errorMessage = fetchError instanceof Error ? fetchError.message : "Unknown error";
      
      if (errorMessage.includes('timed out') || errorMessage.includes('abort') || errorMessage.includes('Connection')) {
        console.log('Ollama connection failed, server may need to start:', errorMessage);
        
        try {
          await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/start`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${supabaseServiceKey}`,
              'Content-Type': 'application/json',
            },
          });
        } catch (e) {
          console.error('Failed to start server:', e);
        }

        return new Response(JSON.stringify({ 
          serverStarting: true,
          message: 'Le serveur IA démarre, veuillez patienter (~2-5 min)...',
          reply: null
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      throw fetchError;
    }

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Error in ai-agent-designer function:", errorMessage);
    return new Response(JSON.stringify({ 
      error: errorMessage,
      reply: "Une erreur s'est produite."
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
