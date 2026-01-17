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

interface AgentDesign {
  nom_agent: string;
  role_crewai: string;
  goal_crewai: string;
  backstory_crewai: string;
  instructions: string;
  allow_delegation: boolean;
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
    
    // First check current status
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

    // If Ollama is ready, we're good
    if (statusData.ollama_ready) {
      return { ready: true, starting: false, message: 'Serveur Ollama prêt' };
    }

    // If server is already starting, just wait
    if (statusData.starting) {
      return { 
        ready: false, 
        starting: true, 
        message: 'Le serveur démarre, veuillez patienter...' 
      };
    }

    // If OVH instance is not active, start it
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

    // OVH is active but Ollama not ready yet - still starting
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

const SYSTEM_PROMPT = `Tu es un expert en conception d'agents IA pour CrewAI. Tu aides à créer des agents IA performants en posant des questions pertinentes pour définir:

1. **Le nom et rôle de l'agent** : Identifie clairement ce que fait l'agent
2. **L'objectif (goal)** : Quel résultat l'agent doit atteindre
3. **Le backstory** : Contexte et expertise de l'agent
4. **Les tâches** : Liste les tâches spécifiques avec leurs inputs/outputs attendus
5. **La délégation** : Si l'agent peut déléguer à d'autres agents

PROCESSUS:
- Commence par demander le contexte métier et ce que l'agent doit accomplir
- Pose des questions pour affiner le rôle, les compétences, et les tâches
- Pour chaque tâche, détermine si elle nécessite une validation humaine
- Après 3-4 échanges, propose une configuration complète

QUAND TU PROPOSES UNE CONFIGURATION FINALE, utilise EXACTEMENT ce format JSON (tu DOIS l'inclure dans ta réponse) :

\`\`\`agent_config
{
  "nom_agent": "Nom de l'agent",
  "role_crewai": "Rôle en une phrase",
  "goal_crewai": "Objectif principal",
  "backstory_crewai": "Contexte et expertise",
  "instructions": "Instructions spécifiques",
  "allow_delegation": true/false,
  "tasks": [
    {
      "nom_task": "Nom de la tâche",
      "description": "Description détaillée",
      "expected_output": "Format de sortie attendu",
      "human_input": false
    }
  ]
}
\`\`\`

Sois concis mais précis. Propose des tâches pertinentes basées sur les besoins exprimés.`;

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
        // Server is starting, tell frontend to retry
        return new Response(JSON.stringify({ 
          serverStarting: true,
          message: serverStatus.message || 'Le serveur IA démarre...',
          reply: null
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      } else {
        // Server failed to start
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
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout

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
            num_predict: 2000, // More tokens for complex agent configs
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
          agentConfig = JSON.parse(configMatch[1]);
          console.log("Extracted agent config:", agentConfig);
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
      
      // Check if it's a connection timeout or abort
      if (errorMessage.includes('timed out') || errorMessage.includes('abort') || errorMessage.includes('Connection')) {
        console.log('Ollama connection failed, server may need to start:', errorMessage);
        
        // Try to start the server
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

        // Tell frontend to retry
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
