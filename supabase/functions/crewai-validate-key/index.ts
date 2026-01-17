import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get API key from header or body
    let apiKey = req.headers.get("X-API-Key");
    
    if (!apiKey && req.method === "POST") {
      try {
        const body = await req.json();
        apiKey = body.apiKey;
      } catch {
        // Body parsing failed, continue without it
      }
    }

    if (!apiKey) {
      return new Response(
        JSON.stringify({ 
          valid: false, 
          error: "API key required (header X-API-Key or body.apiKey)" 
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Look up the API key with admin block info
    const { data: keyData, error: keyError } = await supabase
      .from("cles_api")
      .select(`
        id, client_id, projet_id, cle, active, statut,
        date_expiration, date_generation,
        agent_id, crew_id, scope, rate_limit_rpm, total_requests, last_used_at,
        commentaire, bloque_admin, motif_blocage, date_blocage
      `)
      .eq("cle", apiKey)
      .single();

    if (keyError || !keyData) {
      return new Response(
        JSON.stringify({ 
          valid: false, 
          error: "Invalid API key" 
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // PRIORITY CHECK: Admin block (payment default, etc.)
    if (keyData.bloque_admin) {
      console.log(`API key ${keyData.id} blocked by admin: ${keyData.motif_blocage}`);
      return new Response(
        JSON.stringify({ 
          valid: false, 
          error: "API key blocked by administrator",
          reason: keyData.motif_blocage || "Account suspended",
          blockedAt: keyData.date_blocage,
          code: "ADMIN_BLOCKED"
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if key is active
    if (!keyData.active || keyData.statut !== "active") {
      return new Response(
        JSON.stringify({ 
          valid: false, 
          error: `API key is ${keyData.statut || "inactive"}`,
          status: keyData.statut
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check expiration
    const now = new Date();
    const expirationDate = new Date(keyData.date_expiration);
    if (expirationDate < now) {
      // Update status to expired
      await supabase
        .from("cles_api")
        .update({ statut: "expiree" })
        .eq("id", keyData.id);

      return new Response(
        JSON.stringify({ 
          valid: false, 
          error: "API key has expired",
          expiredAt: keyData.date_expiration
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check rate limit
    const rateLimit = keyData.rate_limit_rpm || 60;
    const { data: withinLimit } = await supabase
      .rpc("check_api_rate_limit", { 
        p_api_key_id: keyData.id, 
        p_rate_limit: rateLimit 
      });

    if (!withinLimit) {
      return new Response(
        JSON.stringify({ 
          valid: false, 
          error: "Rate limit exceeded",
          rateLimit: {
            limit: rateLimit,
            window: "1 minute",
            retryAfter: 60
          }
        }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get remaining requests in current window
    const { count: requestCount } = await supabase
      .from("api_request_logs")
      .select("id", { count: "exact", head: true })
      .eq("api_key_id", keyData.id)
      .gte("created_at", new Date(Date.now() - 60000).toISOString());

    const remaining = Math.max(0, rateLimit - (requestCount ?? 0));

    // Increment usage counter
    await supabase.rpc("increment_api_key_usage", { p_api_key_id: keyData.id });

    // Get client info for the response
    const { data: clientData } = await supabase
      .from("clients")
      .select("id, nom_entreprise, crewai_endpoint")
      .eq("id", keyData.client_id)
      .single();

    // Build permissions object
    const permissions: any = {
      scope: keyData.scope || "full",
    };

    if (keyData.agent_id) {
      const { data: agent } = await supabase
        .from("agents_ia")
        .select("id, nom_agent, actif")
        .eq("id", keyData.agent_id)
        .single();
      permissions.agent = agent;
    }

    if (keyData.crew_id) {
      const { data: crew } = await supabase
        .from("crews_crewai")
        .select("id, nom_crew, actif")
        .eq("id", keyData.crew_id)
        .single();
      permissions.crew = crew;
    }

    return new Response(
      JSON.stringify({
        valid: true,
        keyId: keyData.id,
        clientId: keyData.client_id,
        clientName: clientData?.nom_entreprise,
        projetId: keyData.projet_id,
        permissions,
        rateLimit: {
          limit: rateLimit,
          remaining,
          window: "1 minute",
          resetAt: new Date(Date.now() + 60000).toISOString()
        },
        usage: {
          totalRequests: (keyData.total_requests || 0) + 1,
          lastUsedAt: new Date().toISOString()
        },
        expiresAt: keyData.date_expiration,
        hasCrewAIEndpoint: !!clientData?.crewai_endpoint
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Error in crewai-validate-key:", error);
    return new Response(
      JSON.stringify({ valid: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
