import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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

    // Initialize Supabase client to get Ollama config
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get Ollama configuration from database
    const ollamaConfig = await getOllamaCentralConfig(supabase);

    if (!ollamaConfig || !ollamaConfig.enabled) {
      console.error("Ollama central server not configured or disabled");
      return new Response(
        JSON.stringify({ error: "Service IA non configuré" }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get Ollama credentials for Basic authentication
    const OLLAMA_USER = Deno.env.get("OLLAMA_USER");
    const OLLAMA_PASSWORD = Deno.env.get("OLLAMA_PASSWORD");
    const basicAuth = OLLAMA_USER && OLLAMA_PASSWORD ? btoa(`${OLLAMA_USER}:${OLLAMA_PASSWORD}`) : null;
    
    console.log(`Sandbox test for agent: ${agentName}, prompt length: ${prompt.length}`);
    console.log(`Using Ollama: ${ollamaConfig.endpoint}, model: ${ollamaConfig.model}, auth: ${basicAuth ? 'basic' : 'none'}`);

    const messages = [
      {
        role: "system",
        content: systemPrompt || `Tu es ${agentName || "un assistant IA"}. Réponds de manière professionnelle et utile.`,
      },
      { role: "user", content: prompt },
    ];

    const startTime = Date.now();
    
    // Create an AbortController for timeout (30s)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    let response: Response;
    try {
      response = await fetch(`${ollamaConfig.endpoint}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(basicAuth && { "Authorization": `Basic ${basicAuth}` }),
        },
        body: JSON.stringify({
          model: ollamaConfig.model,
          messages,
          stream: false,
          options: {
            temperature: 0.7,
            num_predict: 400, // Reduced for faster responses
          }
        }),
        signal: controller.signal,
      });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      if (fetchError instanceof Error && fetchError.name === 'AbortError') {
        return new Response(
          JSON.stringify({ error: "Timeout - le serveur IA ne répond pas assez vite" }),
          { status: 504, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      throw fetchError;
    } finally {
      clearTimeout(timeoutId);
    }

    const latencyMs = Date.now() - startTime;

    if (!response.ok) {
      // Handle authentication errors specifically
      if (response.status === 401 || response.status === 403) {
        console.error("Ollama authentication failed - check OLLAMA_PASSWORD secret");
        return new Response(
          JSON.stringify({ error: "Authentification Ollama échouée. Vérifiez le token d'accès." }),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Trop de requêtes, veuillez réessayer plus tard" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const errorText = await response.text();
      console.error("Ollama server error:", response.status, errorText);
      throw new Error(`Ollama server error: ${response.status}`);
    }

    const data = await response.json();
    const reply = data.message?.content || "Aucune réponse générée.";

    console.log(`Sandbox test completed in ${latencyMs}ms, reply length: ${reply.length}`);

    return new Response(
      JSON.stringify({ 
        reply,
        _meta: {
          source: "ollama",
          model: ollamaConfig.model,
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