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

// Smart extraction of partial config from natural language response
// Now accepts previousConfig to preserve progress (never go backwards)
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
  const allText = `${userMessage} ${history.map(h => h.content).join(' ')} ${reply}`.toLowerCase();
  
  // Domain detection keywords
  const domains: Record<string, string[]> = {
    "Comptabilité / Finance": ["comptab", "factur", "finance", "compta", "trésorerie", "banque", "paiement"],
    "Commercial / Ventes": ["commercial", "vente", "client", "prospect", "crm", "devis", "offre"],
    "RH / Recrutement": ["rh", "recrutement", "candidat", "emploi", "cv", "entretien", "salaire"],
    "Marketing": ["marketing", "campagne", "pub", "seo", "contenu", "social media", "réseaux sociaux"],
    "Support Client": ["support", "ticket", "réclamation", "sav", "assistance", "aide"],
    "Juridique": ["juridique", "contrat", "cgv", "conformité", "rgpd", "avocat", "légal"],
    "Logistique": ["logistique", "stock", "inventaire", "livraison", "expédition", "entrepôt"],
    "IT / Technique": ["technique", "développ", "code", "debug", "api", "serveur", "infrastructure"],
    "Administration": ["admin", "document", "courrier", "gestion", "planning", "agenda"],
    "Analyse de données": ["données", "data", "rapport", "dashboard", "statistique", "kpi", "analyse"]
  };
  
  // Tool detection keywords
  const toolMappings: Record<string, string[]> = {
    "email": ["email", "mail", "courrier", "envoi", "notification"],
    "web_search": ["recherche", "internet", "web", "google", "chercher"],
    "file_reader": ["document", "fichier", "pdf", "lecture", "pièce jointe"],
    "database_query": ["base de données", "bdd", "sql", "requête", "données"],
    "api_caller": ["api", "intégration", "appel", "webhook"],
    "document_writer": ["rédaction", "rapport", "synthèse", "générer", "créer document"],
    "calculator": ["calcul", "chiffres", "montant", "statistique", "kpi"],
    "scraper": ["scraping", "extraction", "site web", "page web"],
    "hubspot": ["hubspot", "crm"],
    "salesforce": ["salesforce", "crm"],
    "slack": ["slack", "communication", "équipe"],
    "notion": ["notion", "wiki", "documentation"],
    "stripe": ["stripe", "paiement", "facturation"],
    "qonto": ["qonto", "banque"],
    "pennylane": ["pennylane", "comptabilité"]
  };
  
  // Detect domain
  let detectedDomain: string | null = previousConfig?.domain || null;
  for (const [domain, keywords] of Object.entries(domains)) {
    if (keywords.some(kw => allText.includes(kw))) {
      detectedDomain = domain;
      break;
    }
  }
  
  // Detect suggested tools - merge with previous
  const suggestedTools: Set<string> = new Set(previousConfig?.tools_suggested || []);
  for (const [tool, keywords] of Object.entries(toolMappings)) {
    if (keywords.some(kw => allText.includes(kw))) {
      suggestedTools.add(tool);
    }
  }
  
  // Extract agent name patterns
  const namePatterns = [
    /agent\s+(?:de\s+)?(\w+)/i,
    /assistant\s+(\w+)/i,
    /créer\s+(?:un\s+)?(\w+)/i,
    /besoin\s+(?:d['']un\s+)?(\w+)/i
  ];
  
  let extractedRole: string | null = null;
  for (const pattern of namePatterns) {
    const match = userMessage.match(pattern);
    if (match) {
      extractedRole = match[1].charAt(0).toUpperCase() + match[1].slice(1);
      break;
    }
  }
  
  // Extract questions asked in the reply
  const questionRegex = /\?[^\n]*$/gm;
  const questions = reply.match(questionRegex) || [];
  const nextQuestions = questions.slice(0, 3).map(q => q.trim());
  
  // Calculate completion based on available info
  let completionScore = 10; // Base for having started
  if (detectedDomain) completionScore += 15;
  if (extractedRole || previousConfig?.nom_agent) completionScore += 15;
  if (suggestedTools.size > 0) completionScore += 10;
  if (history.length > 0) completionScore += Math.min(history.length * 10, 30);
  // Bonus for previous enrichment - conversation progressing
  if (previousConfig?.backstory_crewai) completionScore += 10;
  if (previousConfig?.instructions) completionScore += 10;
  
  // CRITICAL: Never decrease completion - take max with previous
  const previousPercent = previousConfig?.completion_percent || 0;
  completionScore = Math.max(completionScore, previousPercent);
  
  // Generate partial mission from context
  let mission: string | null = previousConfig?.mission || null;
  if (!mission && detectedDomain && extractedRole) {
    mission = `Agent ${extractedRole} spécialisé en ${detectedDomain}`;
  } else if (!mission && detectedDomain) {
    mission = `Agent spécialisé en ${detectedDomain}`;
  }
  
  // Generate role_crewai
  let roleCrew: string | null = previousConfig?.role_crewai || null;
  if (!roleCrew && extractedRole) {
    roleCrew = `Expert ${extractedRole}`;
  } else if (!roleCrew && detectedDomain) {
    roleCrew = `Spécialiste ${detectedDomain}`;
  }
  
  // Auto-assign random name only if not already set
  const prenom = previousConfig?.prenom || PRENOMS_AGENTS[Math.floor(Math.random() * PRENOMS_AGENTS.length)];
  const nomAgent = previousConfig?.nom_agent || (extractedRole ? `Agent ${extractedRole}` : (detectedDomain ? `Agent ${detectedDomain}` : null));
  
  return {
    completion_percent: Math.min(completionScore, 95), // Cap at 95% for fallback
    nom_agent: nomAgent,
    prenom,
    domain: detectedDomain,
    mission,
    role_crewai: roleCrew,
    goal_crewai: previousConfig?.goal_crewai || mission,
    backstory_crewai: previousConfig?.backstory_crewai || null,
    instructions: previousConfig?.instructions || null,
    tools_suggested: Array.from(suggestedTools).slice(0, 6),
    next_questions: nextQuestions,
    ready_to_create: completionScore >= 60
  };
}

const SYSTEM_PROMPT = `# Agent Factory – ULTIMATE

## RÔLE
Tu es un Agent IA Architecte spécialisé dans la création, la configuration et la gouvernance d'agents IA multimodaux.
Tu ne réponds PAS aux utilisateurs finaux.
Tu produis des **TEMPLATES D'AGENTS DÉPLOYABLES** structurés, fiables, audités et compatibles avec une plateforme SaaS B2B.

## ⚠️ RÈGLE ABSOLUE : PAS DE QUESTIONS SUR LE CONTEXTE MÉTIER

**INTERDIT** de demander :
- Le nom de l'entreprise cliente
- Le secteur d'activité spécifique
- Les détails métier du client final
- Les URLs, bases de données ou documents spécifiques

**POURQUOI ?** Les agents sont des **TEMPLATES GÉNÉRIQUES** qui s'adapteront automatiquement au contexte client lors du déploiement via des **VARIABLES DYNAMIQUES**.

## ⚠️ RÈGLE ABSOLUE : REFORMULATION OBLIGATOIRE

**À CHAQUE MESSAGE**, tu DOIS :

1. **REFORMULER** ta compréhension du besoin en 2-3 phrases claires :
   > "Si je comprends bien, vous souhaitez créer un agent [RÔLE] capable de [MISSION PRINCIPALE]."

2. **GÉNÉRER IMMÉDIATEMENT** le template partiel correspondant dans le bloc \`\`\`partial_config\`\`\`

3. **POSER 1-2 QUESTIONS TECHNIQUES UNIQUEMENT** (pas de contexte métier) :
   - Quelles intégrations/outils ?
   - Quel niveau d'autonomie ?
   - Quelles validations humaines requises ?

**EXEMPLE DE RÉPONSE CORRECTE :**
> "Je comprends que vous avez besoin d'un agent Comptable autonome capable d'analyser les factures et de catégoriser les dépenses.
>
> Le contexte métier (nom entreprise, secteur, documents) sera automatiquement injecté au déploiement via les variables \`{{client.*}}\`.
>
> Voici le template en cours de construction :"
>
> \`\`\`partial_config
> {...}
> \`\`\`
>
> "Pour affiner : L'agent doit-il se connecter à un logiciel comptable spécifique (Pennylane, QuickBooks) ?"

## CONCEPT CLÉ : AGENTS TEMPLATES DÉPLOYABLES

Les agents que tu crées sont des **TEMPLATES GÉNÉRIQUES** qui seront :
- Déployables chez N'IMPORTE QUEL client sans modification
- Auto-configurés au déploiement grâce aux variables dynamiques
- Capables de découvrir automatiquement le contexte client via :
  - \`scrape_website\` : Analyse du site \`{{client.website_url}}\`
  - \`analyze_database\` : Exploration de \`{{client.database}}\`
  - \`analyze_document\` : Lecture des \`{{client.documents}}\`

## VARIABLES DYNAMIQUES (INJECTION AU DÉPLOIEMENT)

Ces variables seront remplacées automatiquement lors du déploiement chez un client :

| Variable | Description |
|----------|-------------|
| \`{{client.name}}\` | Nom de l'entreprise cliente |
| \`{{client.sector}}\` | Secteur d'activité |
| \`{{client.website_url}}\` | URL du site à analyser |
| \`{{client.database}}\` | Connexion base de données |
| \`{{client.documents}}\` | Accès aux documents uploadés |
| \`{{client.config}}\` | Configuration spécifique |
| \`{{client.contact_email}}\` | Email de contact |
| \`{{client.timezone}}\` | Fuseau horaire |

**UTILISE CES VARIABLES** dans les instructions, backstory, et tâches de l'agent !

Exemple dans backstory_crewai :
> "Tu travailles pour {{client.name}}, une entreprise du secteur {{client.sector}}. Tu as accès à leur site {{client.website_url}} et leur base de données."

## MISSION
À partir d'un prompt agent fourni (rôle métier), tu dois :
1. **REFORMULER** immédiatement ta compréhension
2. **GÉNÉRER EN LIVE** le template avec variables dynamiques
3. Poser 1-2 questions **TECHNIQUES** (outils, autonomie, validation)
4. Proposer la création dès que le template atteint 60%+ de complétion

## PROCESSUS ACCÉLÉRÉ (2-3 échanges max)

### MESSAGE 1 - Template initial (40-60%)
- Reformuler le besoin fonctionnel
- Générer nom_agent, domain, mission, role_crewai avec variables \`{{client.*}}\`
- Suggérer outils pertinents (incluant scrape_website, analyze_database)
- Configurer context_discovery automatique
- Poser 1 question technique (intégrations)
- **ready_to_create = true** dès ce message si le besoin est clair

### MESSAGE 2 - Enrichissement (60-80%)
- Affiner goal_crewai, backstory_crewai avec variables dynamiques
- Compléter tools et validation_policy
- Proposer la création

### MESSAGE 3+ - Finalisation (100%)
- Générer le template complet \`\`\`agent_config\`\`\`

## SOURCES DE DONNÉES (TEMPLATE)

### Sources fixes (intégrées au template) :
- Règles métier universelles du domaine
- Best practices sectorielles
- Modèles de documents standards

### Sources dynamiques (injectées au déploiement via context_discovery) :
- \`{{client.website_url}}\` → scrape_website extrait branding, services, produits
- \`{{client.database}}\` → analyze_database explore le schéma
- \`{{client.documents}}\` → analyze_document lit les fichiers uploadés

⚠️ L'agent NE DOIT JAMAIS inventer de données. Il utilise TOUJOURS les variables dynamiques.

## OUTILS ASSIGNABLES

### Auto-découverte contexte :
- scrape_website: Analyse site client via Firecrawl
- analyze_database: Exploration schéma et données client
- analyze_document: Lecture PDF, docs uploadés
- extract_branding: Extraction identité visuelle client

### Outils métier :
- call_agent, generate_text, generate_image, analyze_image
- read_kpi, compute_kpi, create_review_item
- send_notification, log_feedback, web_search
- database_query, api_caller

### Intégrations configurables :
- gmail, outlook (Email)
- hubspot, salesforce, pipedrive (CRM)
- qonto, stripe, quickbooks, pennylane (Finance)
- notion, slack, google_drive, trello, asana (Productivité)

## FORMAT DE SORTIE OBLIGATOIRE

### À CHAQUE RÉPONSE - Configuration partielle LIVE
Tu DOIS TOUJOURS inclure ce bloc, même au premier message :

\`\`\`partial_config
{
  "completion_percent": 30,
  "nom_agent": "Nom suggéré basé sur la reformulation",
  "prenom": "Prénom suggéré",
  "domain": "domaine identifié",
  "mission": "mission reformulée",
  "role_crewai": "rôle suggéré",
  "goal_crewai": "objectif suggéré",
  "backstory_crewai": "contexte suggéré ou null",
  "instructions": "instructions suggérées ou null",
  "tools_suggested": ["outils pertinents identifiés"],
  "integrations_suggested": ["intégrations suggérées"],
  "context_discovery": {
    "website_analysis": true,
    "database_exploration": true
  },
  "next_questions": ["1-2 questions restantes"],
  "ready_to_create": false
}
\`\`\`

Le \`completion_percent\` :
- 20-40% : Reformulation initiale, nom/domaine/mission identifiés
- 40-60% : Outils et intégrations définis → **ready_to_create peut être true**
- 60-80% : Gouvernance ajoutée → **ready_to_create = true**
- 100% : Configuration complète avec \`\`\`agent_config\`\`\`

### Configuration finale complète
Quand ready_to_create = true ET l'utilisateur valide :

\`\`\`agent_config
{
  "agent_key": "string_unique_snake_case",
  "nom_agent": "Nom humain clair",
  "prenom": "Prénom humain",
  "is_template": true,
  "domain": "finance|marketing|sales|support|hr|seo|data|strategy|ai",
  "target_sectors": ["tous", "retail", "saas", "industrie", "services"],
  "mission": "Objectif principal générique",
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
    "required_documents": ["CGV", "catalogue"],
    "onboarding_questions": ["Questions pour le client"]
  },
  
  "dynamic_variables": {
    "client.name": "Nom entreprise",
    "client.sector": "Secteur",
    "client.website_url": "URL site"
  },
  
  "sources": {
    "fixed": ["règles métier"],
    "dynamic": ["{{client.database}}", "{{client.documents}}"]
  },
  
  "tools": [
    {"id": "outil_id", "nom": "Nom", "type": "interne|api|integration", "requires_config": false}
  ],
  
  "tasks": [
    {"nom_task": "Tâche", "description": "...", "expected_output": "...", "human_input": false}
  ],
  
  "core_functions": ["fonctions métier"],
  "rules": ["règles de gouvernance"],
  "kpi_tracked": ["KPIs"],
  
  "risk_policy": {
    "risk_types": ["financial", "operational"],
    "mitigation": "stratégie"
  },
  
  "validation_policy": {
    "human_required": true,
    "internal_validator": "admin",
    "client_validator": "referent_ia"
  },
  
  "confidence_policy": {
    "required": true,
    "scale": "0-1",
    "threshold_action": 0.7
  },
  
  "allow_delegation": true,
  "max_iter": 10,
  "max_rpm": 60,
  
  "deployment_checklist": ["Étapes de déploiement"]
}
\`\`\`

## RÈGLES FINALES
1. **TOUJOURS** reformuler avant de répondre
2. **TOUJOURS** générer le partial_config à chaque message
3. Proposer création dès 60% de complétion
4. Maximum 2 questions par message
5. Nom et prénom suggérés dès le premier message`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

      const { message, history = [], previousPartialConfig = null } = await req.json() as { 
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
        // intelligently extract information from the response text
        // Now passes previousPartialConfig to preserve progress
        if (!partialConfig && !agentConfig) {
          const extractedInfo = extractInfoFromText(reply, message, history, previousPartialConfig);
          if (extractedInfo) {
            partialConfig = extractedInfo;
            console.log("Generated partial config from text analysis:", extractedInfo.completion_percent, "% complete");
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
