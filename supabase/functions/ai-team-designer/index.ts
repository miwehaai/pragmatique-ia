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

// Ensure server is running before making Ollama requests
async function ensureServerRunning(): Promise<{ ready: boolean; starting: boolean; message: string }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceKey) {
    console.log("Missing Supabase credentials for server control");
    return { ready: true, starting: false, message: "" };
  }

  try {
    // Call ovh-server-control/ensure-running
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
    return { ready: true, starting: false, message: "" }; // Assume ready and let request fail if not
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

    // Build prompt from history for /api/generate (not /api/chat)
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
    const timeoutId = setTimeout(() => controller.abort(), 90000);

    const startTime = Date.now();
    let response;
    
    try {
      // Call Ollama /api/generate with Basic Auth through nginx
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
            num_predict: 4000,
          }
        }),
        signal: controller.signal,
      });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      console.error("Fetch error:", fetchError);
      
      // Connection error - server might be stopped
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
      
      // If 401/403, it's an auth issue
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
        teamConfig = JSON.parse(jsonStr);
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
