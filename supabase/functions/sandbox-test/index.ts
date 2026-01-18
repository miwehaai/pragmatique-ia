import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
      console.error('OVH server status error:', statusResponse.status);
      return { ready: false, starting: false, error: `Erreur serveur: ${statusResponse.status}` };
    }

    const statusData = await statusResponse.json();
    console.log('OVH server status:', statusData);

    if (statusData.ollama_ready) {
      return { ready: true, starting: false, message: 'Serveur Ollama prêt' };
    }

    if (statusData.starting) {
      return { ready: false, starting: true, message: 'Le serveur démarre, veuillez patienter...' };
    }

    // Start server if not active
    if (statusData.ovh_status !== 'ACTIVE') {
      console.log('Starting OVH server...');
      await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/start`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'Content-Type': 'application/json',
        },
      });
      return { ready: false, starting: true, message: 'Démarrage du serveur en cours...' };
    }

    return { ready: false, starting: true, message: 'Ollama en cours d\'initialisation...' };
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
      return null;
    }

    return {
      endpoint: data.ollama_central_endpoint || 'https://ollama.i-a.partners',
      model: data.ollama_central_model || 'mistral',
      enabled: data.ollama_central_enabled ?? true,
    };
  } catch (e) {
    return null;
  }
}

// Call Lovable AI as fallback
async function callLovableAI(systemPrompt: string, userPrompt: string): Promise<string> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  
  if (!LOVABLE_API_KEY) {
    throw new Error("LOVABLE_API_KEY not configured");
  }

  const response = await fetch("https://api.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${LOVABLE_API_KEY}`,
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 500,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Lovable AI error:", response.status, errorText);
    throw new Error(`Lovable AI error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || "Aucune réponse générée.";
}

// Try Ollama with timeout
async function tryOllama(
  endpoint: string,
  model: string,
  messages: any[],
  basicAuth: string | null
): Promise<{ reply: string; latencyMs: number } | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout for Ollama

  try {
    const startTime = Date.now();
    const response = await fetch(`${endpoint}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(basicAuth && { "Authorization": `Basic ${basicAuth}` }),
      },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        options: {
          temperature: 0.7,
          num_predict: 400,
        }
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.log(`Ollama returned ${response.status}, falling back to Lovable AI`);
      return null;
    }

    const data = await response.json();
    const reply = data.message?.content || "";
    
    if (!reply) {
      return null;
    }

    return {
      reply,
      latencyMs: Date.now() - startTime,
    };
  } catch (error) {
    clearTimeout(timeoutId);
    console.log("Ollama unavailable, falling back to Lovable AI:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { prompt, systemPrompt, agentName } = await req.json();

    if (!prompt || typeof prompt !== "string") {
      return new Response(
        JSON.stringify({ error: "Le prompt est requis" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (prompt.length > 2000) {
      return new Response(
        JSON.stringify({ error: "Le prompt est trop long (max 2000 caractères)" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const finalSystemPrompt = systemPrompt || `Tu es ${agentName || "un assistant IA"}. Réponds de manière professionnelle et utile.`;
    
    console.log(`Sandbox test for agent: ${agentName}, prompt length: ${prompt.length}`);

    // Get Ollama config first
    const ollamaConfig = await getOllamaCentralConfig(supabase);
    
    if (!ollamaConfig || !ollamaConfig.enabled) {
      return new Response(
        JSON.stringify({ 
          error: "Service IA non disponible",
          reply: "Le service Ollama n'est pas configuré ou désactivé." 
        }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Ensure Ollama server is running before calling
    const serverStatus = await ensureOllamaRunning(supabaseUrl, supabaseServiceKey);
    
    if (!serverStatus.ready) {
      if (serverStatus.starting) {
        return new Response(
          JSON.stringify({ 
            serverStarting: true,
            message: serverStatus.message || 'Le serveur IA démarre...',
            reply: null
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        return new Response(
          JSON.stringify({ 
            error: serverStatus.error || "Impossible de démarrer le serveur IA",
            reply: "Le serveur IA n'a pas pu démarrer. Veuillez réessayer plus tard." 
          }),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const startTime = Date.now();
    const OLLAMA_USER = Deno.env.get("OLLAMA_USER");
    const OLLAMA_PASSWORD = Deno.env.get("OLLAMA_PASSWORD");
    const basicAuth = OLLAMA_USER && OLLAMA_PASSWORD ? btoa(`${OLLAMA_USER}:${OLLAMA_PASSWORD}`) : null;

    console.log(`Sandbox test: Using Ollama ${ollamaConfig.endpoint}, model: ${ollamaConfig.model}`);

    const messages = [
      { role: "system", content: finalSystemPrompt },
      { role: "user", content: prompt },
    ];

    const ollamaResult = await tryOllama(
      ollamaConfig.endpoint,
      ollamaConfig.model,
      messages,
      basicAuth
    );

    let reply: string;
    let source: string;
    let model: string;

    if (ollamaResult) {
      reply = ollamaResult.reply;
      source = "ollama";
      model = ollamaConfig.model;
      console.log(`Ollama responded in ${ollamaResult.latencyMs}ms`);
      
      // Update activity to keep server alive
      fetch(`${supabaseUrl}/functions/v1/ovh-server-control/update-activity`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'Content-Type': 'application/json',
        },
      }).catch(e => console.error('Failed to update activity:', e));
    } else {
      // Ollama failed even after server check - try to restart
      console.log("Ollama failed after server check, attempting restart...");
      await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/start`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'Content-Type': 'application/json',
        },
      }).catch(e => console.error('Failed to start server:', e));
      
      return new Response(
        JSON.stringify({ 
          serverStarting: true,
          message: 'Le serveur IA redémarre, veuillez réessayer dans quelques instants...',
          reply: null
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const latencyMs = Date.now() - startTime;
    console.log(`Sandbox test completed in ${latencyMs}ms using ${source}, reply length: ${reply.length}`);

    return new Response(
      JSON.stringify({ 
        reply,
        _meta: {
          source,
          model,
          latencyMs,
        }
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in sandbox-test function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erreur inconnue" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});