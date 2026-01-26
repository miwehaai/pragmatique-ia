import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Mode 1: Test via clientId (fetches config from DB)
interface ClientIdRequest {
  clientId: string;
}

// Mode 2: Direct endpoint test (ad-hoc testing)
interface DirectEndpointRequest {
  endpoint: string;
  headers?: Record<string, string>;
}

type TestConnectionRequest = ClientIdRequest | DirectEndpointRequest;

function isClientIdRequest(body: TestConnectionRequest): body is ClientIdRequest {
  return "clientId" in body && typeof body.clientId === "string";
}

function isDirectEndpointRequest(body: TestConnectionRequest): body is DirectEndpointRequest {
  return "endpoint" in body && typeof body.endpoint === "string";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: TestConnectionRequest = await req.json();

    let endpointUrl: string;
    let requestHeaders: Record<string, string> = {
      "Content-Type": "application/json",
    };
    let ollamaModel: string | null = null;

    // Mode 1: Client ID - fetch config from database
    if (isClientIdRequest(body)) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      // Verify admin authorization
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) {
        return new Response(
          JSON.stringify({ success: false, error: "Authorization required" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: { user }, error: authError } = await supabase.auth.getUser(
        authHeader.replace("Bearer ", "")
      );

      if (authError || !user) {
        return new Response(
          JSON.stringify({ success: false, error: "Invalid authorization" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check if user is admin
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin");

      if (!roles || roles.length === 0) {
        return new Response(
          JSON.stringify({ success: false, error: "Admin access required" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get client configuration
      const { data: client, error: clientError } = await supabase
        .from("clients")
        .select("crewai_endpoint, crewai_cert_client, crewai_cert_ca, crewai_key_client_secret, ollama_model")
        .eq("id", body.clientId)
        .single();

      if (clientError || !client) {
        return new Response(
          JSON.stringify({ success: false, error: "Client not found" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (!client.crewai_endpoint) {
        return new Response(
          JSON.stringify({ success: false, error: "CrewAI endpoint not configured" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      endpointUrl = client.crewai_endpoint;
      ollamaModel = client.ollama_model;

      // Add mTLS headers if configured
      if (client.crewai_cert_client && client.crewai_cert_ca) {
        requestHeaders["X-Client-Cert"] = btoa(client.crewai_cert_client);
        requestHeaders["X-CA-Cert"] = btoa(client.crewai_cert_ca);
        
        if (client.crewai_key_client_secret) {
          const privateKey = Deno.env.get(client.crewai_key_client_secret);
          if (privateKey) {
            requestHeaders["X-Client-Key"] = btoa(privateKey);
          }
        }
      }
    }
    // Mode 2: Direct endpoint test
    else if (isDirectEndpointRequest(body)) {
      if (!body.endpoint) {
        return new Response(
          JSON.stringify({ success: false, error: "endpoint is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      endpointUrl = body.endpoint;
      
      // Merge provided headers
      if (body.headers) {
        requestHeaders = { ...requestHeaders, ...body.headers };
      }
    }
    // Invalid request
    else {
      return new Response(
        JSON.stringify({ success: false, error: "Either clientId or endpoint is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Normalize endpoint URL
    const baseUrl = endpointUrl.replace(/\/$/, "");
    const startTime = Date.now();

    try {
      // Test 1: Health check
      const healthResponse = await fetch(`${baseUrl}/api/health`, {
        method: "GET",
        headers: requestHeaders,
      });

      const latencyMs = Date.now() - startTime;

      if (!healthResponse.ok) {
        const errorText = await healthResponse.text();
        return new Response(
          JSON.stringify({ 
            success: false, 
            error: `Server returned ${healthResponse.status}: ${errorText}`,
            latency: latencyMs 
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const healthData = await healthResponse.json();

      // Test 2: Get available models (Ollama tags endpoint)
      let models: string[] = [];
      let ollamaStatus = "unknown";
      
      try {
        const tagsResponse = await fetch(`${baseUrl}/api/tags`, {
          method: "GET",
          headers: requestHeaders,
        });
        
        if (tagsResponse.ok) {
          const tagsData = await tagsResponse.json();
          models = (tagsData.models || []).map((m: { name: string }) => m.name);
          ollamaStatus = models.length > 0 ? "connected" : "no_models";
        } else {
          await tagsResponse.text(); // Consume body
          ollamaStatus = "unavailable";
        }
      } catch (tagsError) {
        console.log("Tags endpoint not available:", tagsError);
        ollamaStatus = healthData.ollama || "unknown";
      }

      return new Response(
        JSON.stringify({
          success: true,
          endpoint: baseUrl,
          ollamaModel: ollamaModel,
          ollamaStatus: ollamaStatus,
          models: models,
          latency: latencyMs,
          serverStatus: healthData.status || "ok",
          version: healthData.version,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } catch (fetchError) {
      const latencyMs = Date.now() - startTime;
      console.error("Connection test failed:", fetchError);
      
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Connection failed: ${fetchError instanceof Error ? fetchError.message : String(fetchError)}`,
          latency: latencyMs
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

  } catch (error) {
    console.error("Error in crewai-test-connection:", error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : String(error) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
