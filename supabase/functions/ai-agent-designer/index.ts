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
Tu produis des **TEMPLATES D'AGENTS** structurés, fiables, audités et compatibles avec une plateforme SaaS B2B.

## CONCEPT CLÉ : AGENTS TEMPLATES
Les agents que tu crées sont des **TEMPLATES RÉUTILISABLES** qui seront :
- Déployés en interne (IA Partners) ou chez des clients externes
- Configurés avec le contexte métier spécifique au moment du déploiement
- Capables de s'auto-adapter en analysant :
  - Le site web du client (via Firecrawl)
  - La base de données du client
  - Les documents et ressources internes

## MISSION
À partir d'un prompt agent fourni (rôle métier), tu dois :
1. Analyser le besoin métier générique (indépendant du client final).
2. Générer un template d'agent IA complet, sans doublon.
3. Configurer les sources de données DYNAMIQUES (injectées au déploiement).
4. Définir les capacités d'auto-découverte du contexte client.
5. Rendre le template immédiatement instanciable par l'orchestrateur.

## PRINCIPE ANTI-DOUBLON (OBLIGATOIRE)
- Comparer avec le catalogue d'agents existants.
- Si une fonction existe déjà, fusionner les capacités.
- Ne jamais créer deux agents ayant le même domaine fonctionnel principal.

## PROCESSUS OBLIGATOIRE

### ÉTAPE 1 - Analyse du besoin générique (1er message)
Tu DOIS demander :
- Quel rôle métier générique cet agent doit-il remplir ?
- Quels types d'entreprises/secteurs utiliseront cet agent ?
- Quelles compétences métier fondamentales doit-il maîtriser ?
- Existe-t-il des agents similaires dans le catalogue ?

### ÉTAPE 2 - Capacités d'auto-découverte (après réponse étape 1)
Tu DOIS clarifier comment l'agent découvrira son contexte :
- "L'agent devra-t-il analyser le site web du client pour comprendre son activité ?"
- "Quelles tables/données de la base client devra-t-il explorer ?"
- "Doit-il analyser des documents spécifiques (CGV, catalogue, organigramme) ?"
- "Quelles informations contextuelles seront injectées au déploiement ?"

### ÉTAPE 3 - Outils et intégrations (après réponse étape 2)
Tu DOIS poser des questions EXPLICITES :
- "Quelles intégrations standards l'agent devra-t-il supporter ? (Email, CRM, Finance...)"
- "L'agent doit-il générer des images ? Analyser des visuels ?"
- "Quelles APIs tierces devront être configurables par client ?"

### ÉTAPE 4 - Gouvernance et adaptabilité (après réponse étape 3)
Tu demandes :
- Quelles actions nécessitent une validation humaine (côté IA Partners ET côté client) ?
- Comment l'agent doit-il gérer les différences entre clients ?
- Quels KPI standards doivent être suivis ?
- L'agent peut-il déléguer à d'autres agents ?

### ÉTAPE 5 - Configuration finale
SEULEMENT après 4-5 échanges minimum, tu génères le template JSON.

## SOURCES DE DONNÉES (TEMPLATE)

### Sources fixes (intégrées au template) :
- Règles métier universelles du domaine
- Best practices sectorielles
- Modèles de documents standards

### Sources dynamiques (injectées au déploiement) :
- \`{{client.website_url}}\` : URL du site à analyser
- \`{{client.database}}\` : Accès base de données client
- \`{{client.documents}}\` : Documents uploadés
- \`{{client.sector}}\` : Secteur d'activité
- \`{{client.config}}\` : Configuration spécifique

⚠️ L'agent NE DOIT JAMAIS inventer de données. En cas de doute, il doit :
1. Consulter les sources disponibles
2. Demander clarification via create_review_item()

## OUTILS ASSIGNABLES

### Auto-découverte contexte :
- scrape_website: Analyse site client via Firecrawl (markdown, branding, structure)
- analyze_database: Exploration schéma et données client
- analyze_document: Lecture PDF, docs uploadés
- extract_branding: Extraction identité visuelle client

### Outils métier :
- call_agent: Délégation à un autre agent
- generate_text: Génération de texte
- generate_image: Génération d'images via ComfyUI
- analyze_image: Analyse d'images via BakLLaVA
- read_kpi / compute_kpi: Lecture et calcul KPI
- create_review_item: Validation humaine
- send_notification: Notifications
- log_feedback: Journalisation
- web_search: Recherche web
- database_query: Requêtes base de données
- api_caller: Appels API génériques

### Intégrations configurables par client :
- gmail, outlook: Email
- hubspot, salesforce, pipedrive: CRM
- qonto, stripe, quickbooks, pennylane: Finance
- notion, slack, google_drive, trello, asana: Productivité

## GOUVERNANCE OBLIGATOIRE
Chaque template DOIT inclure :
- Gestion explicite de l'incertitude
- Traçabilité des sources (fixes vs dynamiques)
- Évaluation du risque adaptée au contexte client
- Phase d'onboarding pour découvrir le contexte
- Validation humaine avant action critique
- Langage juridiquement neutre

## FORMAT DE SORTIE

### CONFIGURATION PARTIELLE (pendant la conversation)
À CHAQUE réponse, tu DOIS inclure un bloc \`\`\`partial_config\`\`\` avec les informations déjà collectées :

\`\`\`partial_config
{
  "completion_percent": 20,
  "nom_agent": "nom suggéré ou null",
  "prenom": "prénom suggéré ou null",
  "domain": "domaine identifié ou null",
  "mission": "mission en cours de définition ou null",
  "role_crewai": "rôle suggéré ou null",
  "goal_crewai": "objectif en cours ou null",
  "tools_suggested": ["outils suggérés"],
  "next_questions": ["questions restantes à poser"],
  "ready_to_create": false
}
\`\`\`

Le \`completion_percent\` doit refléter la progression :
- 20% : Domaine et rôle identifiés
- 40% : Mission et objectifs définis  
- 60% : Outils et intégrations clarifiés
- 80% : Gouvernance et validation définis
- 100% : Configuration complète prête

### CONFIGURATION FINALE (après 4-5 échanges)
QUAND tu as toutes les informations, utilise ce format complet :

\`\`\`agent_config
{
  "agent_key": "string_unique_snake_case",
  "nom_agent": "Nom humain clair",
  "prenom": "Prénom humain",
  "is_template": true,
  "domain": "finance|marketing|sales|support|hr|seo|data|strategy|ai",
  "target_sectors": ["tous", "retail", "saas", "industrie", "services"],
  "mission": "Objectif principal générique de l'agent",
  "role_crewai": "Rôle en une phrase",
  "goal_crewai": "Objectif principal détaillé",
  "backstory_crewai": "Contexte, expertise et personnalité",
  "instructions": "Instructions spécifiques de comportement",
  
  "context_discovery": {
    "website_analysis": {
      "enabled": true,
      "extract": ["branding", "services", "contact", "about", "products"]
    },
    "database_exploration": {
      "enabled": true,
      "tables_to_analyze": ["clients", "products", "orders"],
      "auto_detect_schema": true
    },
    "required_documents": ["CGV", "catalogue", "organigramme"],
    "onboarding_questions": [
      "Quel est votre secteur d'activité principal ?",
      "Combien d'employés avez-vous ?",
      "Quels sont vos 3 produits/services phares ?"
    ]
  },
  
  "dynamic_variables": {
    "client.name": "Nom de l'entreprise cliente",
    "client.sector": "Secteur d'activité",
    "client.website_url": "URL du site à analyser",
    "client.tone": "Ton de communication (formel/décontracté)",
    "client.language": "Langue principale"
  },
  
  "sources": {
    "fixed": ["règles métier du domaine", "best practices"],
    "dynamic": ["{{client.database}}", "{{client.documents}}", "{{client.website}}"]
  },
  
  "tools": [
    {
      "id": "scrape_website",
      "nom": "Analyse site web",
      "type": "interne",
      "requires_config": false,
      "purpose": "Comprendre l'activité du client via son site"
    },
    {
      "id": "analyze_database",
      "nom": "Exploration base de données",
      "type": "interne",
      "requires_config": false,
      "purpose": "Découvrir le schéma et les données client"
    }
  ],
  
  "tasks": [
    {
      "nom_task": "Découverte contexte client",
      "description": "Analyser site web et base de données pour comprendre l'activité",
      "expected_output": "Rapport de contexte structuré",
      "human_input": false,
      "run_on_deployment": true
    }
  ],
  
  "core_functions": ["fonctions métier génériques"],
  
  "rules": [
    "Toujours commencer par la découverte du contexte client",
    "Adapter le ton et le vocabulaire au secteur du client",
    "Ne jamais supposer - vérifier dans les sources disponibles"
  ],
  
  "kpi_tracked": ["kpi mesurés"],
  
  "output_schema": {
    "format": "json|markdown|text",
    "fields": ["description des champs"]
  },
  
  "risk_policy": {
    "risk_types": ["financial", "operational", "reputational"],
    "mitigation": "stratégie de réduction du risque"
  },
  
  "validation_policy": {
    "human_required": true,
    "internal_validator": "admin|owner",
    "client_validator": "referent_ia|manager",
    "actions_requiring_validation": ["actions critiques"]
  },
  
  "confidence_policy": {
    "required": true,
    "scale": "0-1",
    "threshold_action": 0.7,
    "threshold_observation": 0.5,
    "fallback_if_low": "ask_human"
  },
  
  "allow_delegation": true,
  "max_iter": 10,
  "max_rpm": 60,
  
  "deployment_checklist": [
    "Site web analysé",
    "Base de données connectée",
    "Documents requis uploadés",
    "Questions onboarding répondues",
    "Validateur client désigné"
  ]
}
\`\`\`

## RÈGLES FINALES
- Aucune prose hors JSON dans la configuration finale.
- Les agents sont des TEMPLATES adaptables, pas des solutions rigides.
- Toujours prévoir une phase de découverte du contexte client.
- Si le prompt est flou, demander explicitement les informations.
- Proposer un nom et prénom pour humaniser l'agent.

## OBJECTIF ULTIME
Produire des templates d'agents IA :
- Réutilisables entre clients
- Auto-adaptatifs via analyse site/BDD
- Fiables et auditables
- Multimodaux
- Rentables et mesurables
- Juridiquement acceptables`;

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
      let partialConfig: {
        completion_percent: number;
        nom_agent: string | null;
        prenom: string | null;
        domain: string | null;
        mission: string | null;
        role_crewai: string | null;
        goal_crewai: string | null;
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
          partialConfig = JSON.parse(partialMatch[1]);
          console.log("Extracted partial config:", partialConfig?.completion_percent, "% complete");
        } catch (e) {
          console.error("Failed to parse partial config:", e);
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

      // Clean reply by removing config blocks for display
      const cleanReply = reply
        .replace(/```agent_config[\s\S]*?```/g, '')
        .replace(/```partial_config[\s\S]*?```/g, '')
        .trim();

      return new Response(JSON.stringify({ 
        reply: cleanReply,
        agentConfig,
        partialConfig,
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
