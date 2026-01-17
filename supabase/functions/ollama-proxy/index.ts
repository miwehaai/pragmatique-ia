import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const OLLAMA_ENDPOINT = "https://ollama.i-a.partners";

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/ollama-proxy/, '');

  const ollamaUser = Deno.env.get('OLLAMA_USER');
  const ollamaPassword = Deno.env.get('OLLAMA_PASSWORD');
  
  if (!ollamaUser || !ollamaPassword) {
    console.error("OLLAMA_USER or OLLAMA_PASSWORD secret is not configured");
    return new Response(
      JSON.stringify({ error: "Server configuration error: OLLAMA_USER or OLLAMA_PASSWORD not set" }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Basic Auth: encode "user:password" in base64
  const basicAuth = btoa(`${ollamaUser}:${ollamaPassword}`);
  
  const authHeaders = {
    'Authorization': `Basic ${basicAuth}`,
    'Content-Type': 'application/json',
  };

  try {
    // GET /tags - Test endpoint to validate access
    if (req.method === 'GET' && (path === '/tags' || path === '')) {
      console.log("Fetching Ollama tags...");
      const startTime = Date.now();
      
      const response = await fetch(`${OLLAMA_ENDPOINT}/api/tags`, {
        method: 'GET',
        headers: authHeaders,
      });

      const latencyMs = Date.now() - startTime;
      console.log(`Ollama /api/tags response: ${response.status} in ${latencyMs}ms`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Ollama tags error: ${response.status} - ${errorText}`);
        return new Response(
          JSON.stringify({ 
            error: "Ollama API error", 
            status: response.status,
            details: errorText,
            latencyMs 
          }),
          { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const data = await response.json();
      return new Response(
        JSON.stringify({ ...data, latencyMs }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // POST /generate - Generate text from prompt
    if (req.method === 'POST') {
      const body = await req.json();
      const { prompt, model = "llama3.1", stream = false } = body;

      if (!prompt || typeof prompt !== 'string') {
        return new Response(
          JSON.stringify({ error: "Missing or invalid 'prompt' field" }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (prompt.length > 5000) {
        return new Response(
          JSON.stringify({ error: "Prompt too long (max 5000 characters)" }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      console.log(`Calling Ollama /api/generate with model: ${model}, prompt length: ${prompt.length}`);
      const startTime = Date.now();

      const response = await fetch(`${OLLAMA_ENDPOINT}/api/generate`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          model,
          prompt,
          stream,
        }),
      });

      const latencyMs = Date.now() - startTime;
      console.log(`Ollama /api/generate response: ${response.status} in ${latencyMs}ms`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Ollama generate error: ${response.status} - ${errorText}`);
        return new Response(
          JSON.stringify({ 
            error: "Ollama API error", 
            status: response.status,
            details: errorText,
            latencyMs 
          }),
          { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const data = await response.json();
      return new Response(
        JSON.stringify({ 
          response: data.response,
          model: data.model,
          latencyMs,
          done: data.done,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Method not allowed. Use GET /tags or POST with { prompt: '...' }" }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Ollama proxy error:", errorMessage);
    return new Response(
      JSON.stringify({ 
        error: "Internal server error", 
        details: errorMessage 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
