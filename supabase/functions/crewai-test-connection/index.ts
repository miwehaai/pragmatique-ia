import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TestConnectionRequest {
  clientId: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify admin authorization
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid authorization" }),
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
        JSON.stringify({ error: "Admin access required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { clientId }: TestConnectionRequest = await req.json();

    if (!clientId) {
      return new Response(
        JSON.stringify({ error: "clientId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get client configuration
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("crewai_endpoint, crewai_cert_client, crewai_cert_ca, crewai_key_client_secret, ollama_model")
      .eq("id", clientId)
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

    // Test connection to CrewAI server
    const fetchOptions: RequestInit = {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    };

    // Add mTLS headers if configured
    if (client.crewai_cert_client && client.crewai_cert_ca) {
      (fetchOptions.headers as Record<string, string>)["X-Client-Cert"] = btoa(client.crewai_cert_client);
      (fetchOptions.headers as Record<string, string>)["X-CA-Cert"] = btoa(client.crewai_cert_ca);
      
      if (client.crewai_key_client_secret) {
        const privateKey = Deno.env.get(client.crewai_key_client_secret);
        if (privateKey) {
          (fetchOptions.headers as Record<string, string>)["X-Client-Key"] = btoa(privateKey);
        }
      }
    }

    const startTime = Date.now();

    try {
      const response = await fetch(
        `${client.crewai_endpoint}/api/health`,
        fetchOptions
      );

      const endTime = Date.now();
      const latencyMs = endTime - startTime;

      if (!response.ok) {
        const errorText = await response.text();
        return new Response(
          JSON.stringify({ 
            success: false, 
            error: `Server returned ${response.status}: ${errorText}`,
            latencyMs 
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const healthData = await response.json();

      return new Response(
        JSON.stringify({
          success: true,
          endpoint: client.crewai_endpoint,
          ollamaModel: client.ollama_model,
          ollamaStatus: healthData.ollama || "unknown",
          latencyMs,
          serverStatus: healthData.status || "ok",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } catch (fetchError) {
      const endTime = Date.now();
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Connection failed: ${fetchError}`,
          latencyMs: endTime - startTime
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

  } catch (error) {
    console.error("Error in crewai-test-connection:", error);
    return new Response(
      JSON.stringify({ success: false, error: String(error) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
