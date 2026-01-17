import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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

interface TeamAgent {
  nom_agent: string;
  role_crewai: string;
  goal_crewai: string;
  backstory_crewai: string;
  instructions: string;
  allow_delegation: boolean;
  tasks: AgentTask[];
}

interface TeamDesign {
  nom: string;
  description: string;
  objectif: string;
  process: "sequential" | "hierarchical";
  agents: TeamAgent[];
}

// Check and start Ollama server if needed
async function ensureOllamaRunning(): Promise<{ ready: boolean; starting: boolean; message: string }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceKey) {
    console.log("Missing Supabase credentials for server control");
    return { ready: true, starting: false, message: "" };
  }

  try {
    // Check current status
    const statusResponse = await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/status`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
    });

    if (!statusResponse.ok) {
      console.log("Could not check server status, assuming ready");
      return { ready: true, starting: false, message: "" };
    }

    const statusData = await statusResponse.json();
    console.log("Server status:", statusData);

    if (statusData.status === "active" || statusData.status === "running") {
      return { ready: true, starting: false, message: "" };
    }

    // Server not running, try to start it
    console.log("Server not running, attempting to start...");
    const startResponse = await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/start`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
    });

    if (startResponse.ok) {
      const startData = await startResponse.json();
      console.log("Start response:", startData);
      return { 
        ready: false, 
        starting: true, 
        message: "Le serveur IA démarre, cela peut prendre 2 à 5 minutes..." 
      };
    }

    return { ready: true, starting: false, message: "" };
  } catch (error) {
    console.error("Error checking/starting server:", error);
    return { ready: true, starting: false, message: "" };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, history } = await req.json() as { message: string; history: Message[] };
    console.log("Received team design request:", message?.substring(0, 100));

    // Check if Ollama server is running
    const serverStatus = await ensureOllamaRunning();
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

    const ollamaEndpoint = Deno.env.get("OLLAMA_ENDPOINT") || "https://ollama.i-a.partners";
    const ollamaModel = Deno.env.get("OLLAMA_MODEL") || "llama3.2";

    const systemPrompt = `Tu es un expert en conception d'équipes d'agents IA CrewAI. Tu aides les utilisateurs à créer des équipes complètes avec plusieurs agents spécialisés.

Ton objectif est de:
1. Comprendre le besoin de l'utilisateur (contexte, objectif, tâches à accomplir)
2. Proposer une structure d'équipe optimale avec plusieurs agents
3. Définir les tâches de chaque agent avec leurs dépendances

IMPORTANT: Quand l'utilisateur a fourni suffisamment d'informations, tu DOIS générer une configuration JSON complète de l'équipe.

Format de réponse avec configuration:
[Ta réponse conversationnelle expliquant l'équipe proposée]

---TEAM_CONFIG_START---
{
  "nom": "Nom de l'équipe",
  "description": "Description de l'équipe",
  "objectif": "Objectif principal",
  "process": "sequential" ou "hierarchical",
  "use_memory": true ou false (mémoire partagée entre agents),
  "agents": [
    {
      "nom_agent": "Nom de l'agent",
      "role_crewai": "Rôle de l'agent",
      "goal_crewai": "Objectif de l'agent",
      "backstory_crewai": "Histoire et expertise de l'agent",
      "instructions": "Instructions détaillées",
      "allow_delegation": true/false,
      "tasks": [
        {
          "nom_task": "Nom de la tâche",
          "description": "Description détaillée",
          "expected_output": "Résultat attendu",
          "human_input": false
        }
      ]
    }
  ]
}
---TEAM_CONFIG_END---

Bonnes pratiques pour les équipes:
- "sequential": les tâches s'exécutent dans l'ordre, le résultat d'une tâche alimente la suivante
- "hierarchical": un agent manager coordonne les autres agents
- "use_memory": true permet aux agents de partager un contexte commun
- Chaque agent doit avoir au moins 1 tâche
- Les tâches critiques doivent avoir "human_input": true pour validation
- Répartir équitablement le travail entre agents (2-5 tâches par agent)
- Nommer les agents de manière descriptive (ex: "Analyste Données", "Rédacteur")`;

    const messagesForOllama = [
      { role: "system", content: systemPrompt },
      ...history.map((m: Message) => ({ role: m.role, content: m.content })),
      { role: "user", content: message }
    ];

    console.log("Calling Ollama with", messagesForOllama.length, "messages");

    // Add timeout for Ollama call
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    let response;
    try {
      response = await fetch(`${ollamaEndpoint}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: ollamaModel,
          messages: messagesForOllama,
          stream: false,
          options: {
            temperature: 0.7,
            num_predict: 4000,
          }
        }),
        signal: controller.signal,
      });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      console.error("Fetch error:", fetchError);
      
      // Connection error - try to start the server
      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      
      if (supabaseUrl && serviceKey) {
        try {
          await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/start`, {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${serviceKey}`,
              "Content-Type": "application/json",
            },
          });
        } catch (e) {
          console.error("Failed to start server:", e);
        }
      }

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

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Ollama error:", response.status, errorText);
      throw new Error(`Ollama error: ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.message?.content || "Désolé, je n'ai pas pu générer de réponse.";

    console.log("AI response length:", aiResponse.length);

    // Parse team config from response
    let teamConfig: TeamDesign | null = null;
    const configMatch = aiResponse.match(/---TEAM_CONFIG_START---([\s\S]*?)---TEAM_CONFIG_END---/);
    
    if (configMatch) {
      try {
        const jsonStr = configMatch[1].trim();
        teamConfig = JSON.parse(jsonStr);
        console.log("Parsed team config:", teamConfig?.nom, "with", teamConfig?.agents?.length, "agents");
      } catch (parseError) {
        console.error("Error parsing team config:", parseError);
      }
    }

    // Clean the reply
    let cleanReply = aiResponse
      .replace(/---TEAM_CONFIG_START---[\s\S]*?---TEAM_CONFIG_END---/g, "")
      .trim();

    // Update activity
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (supabaseUrl && serviceKey) {
      fetch(`${supabaseUrl}/functions/v1/ovh-server-control/update-activity`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
      }).catch(e => console.log("Activity update failed:", e));
    }

    return new Response(
      JSON.stringify({ 
        reply: cleanReply, 
        teamConfig,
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
