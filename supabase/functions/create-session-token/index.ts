import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CreateTokenRequest {
  ttlMinutes?: number; // Default 30, max 60
  scope?: "full" | "read_only" | "chat_only" | "crew_only";
  apiKeyId?: string; // Optional: tie to specific API key
}

interface LicenceCheckResult {
  valid: boolean;
  error?: string;
  code?: string;
  gracePeriodEnds?: string;
}

// Helper function to check client licence
async function checkClientLicence(
  supabase: any,
  clientId: string
): Promise<LicenceCheckResult> {
  try {
    const { data: licence, error } = await supabase
      .from("licences")
      .select("id, actif, date_fin, bloque_admin, motif_suspension, grace_period_fin")
      .eq("client_id", clientId)
      .eq("actif", true)
      .order("date_fin", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();

    if (!licence) {
      const { count } = await supabase
        .from("licences")
        .select("id", { count: "exact", head: true })
        .eq("client_id", clientId);
      
      if (count === 0) {
        return { valid: true };
      }
      
      return { valid: false, error: "No active licence", code: "NO_LICENCE" };
    }

    if (licence.bloque_admin) {
      if (licence.grace_period_fin && new Date(licence.grace_period_fin) > new Date()) {
        return {
          valid: true,
          gracePeriodEnds: licence.grace_period_fin,
          error: `Service will be suspended on ${licence.grace_period_fin}`
        };
      }
      return {
        valid: false,
        error: licence.motif_suspension || "Licence suspended",
        code: "LICENCE_SUSPENDED"
      };
    }

    if (licence.date_fin && new Date(licence.date_fin) < new Date()) {
      return {
        valid: false,
        error: "Licence expired",
        code: "LICENCE_EXPIRED"
      };
    }

    return { valid: true };
  } catch (e) {
    console.error("Error checking licence:", e);
    return { valid: true };
  }
}

// Generate a secure random token
function generateSecureToken(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  const hex = Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('');
  return `sst_${hex}_${Date.now().toString(36)}`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization header required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify user
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get user's client
    const { data: clientUser } = await supabase
      .from("utilisateurs_client")
      .select("client_id, role_client")
      .eq("user_id", user.id)
      .single();

    if (!clientUser) {
      return new Response(
        JSON.stringify({ error: "User not associated with a client" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ===== PRIORITY CHECK 1: Licence check (kill switch) =====
    const licenceCheck = await checkClientLicence(supabase, clientUser.client_id);
    if (!licenceCheck.valid) {
      console.log(`Licence check failed for client ${clientUser.client_id}: ${licenceCheck.code}`);
      return new Response(
        JSON.stringify({ 
          error: "Cannot create session token - service suspended",
          reason: licenceCheck.error,
          code: licenceCheck.code
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ===== PRIORITY CHECK 2: Admin block on API keys =====
    const { data: blockedKey } = await supabase
      .from("cles_api")
      .select("id, motif_blocage")
      .eq("client_id", clientUser.client_id)
      .eq("bloque_admin", true)
      .limit(1)
      .maybeSingle();

    if (blockedKey) {
      console.log(`Client ${clientUser.client_id} has blocked API key: ${blockedKey.id}`);
      return new Response(
        JSON.stringify({ 
          error: "Cannot create session token - account blocked",
          reason: blockedKey.motif_blocage || "Account suspended by administrator",
          code: "ADMIN_BLOCKED"
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse request body
    let body: CreateTokenRequest = {};
    try {
      const text = await req.text();
      if (text) {
        body = JSON.parse(text);
      }
    } catch {
      // Empty body is fine
    }

    // Validate TTL (default 30 min, max 60 min)
    const ttlMinutes = Math.min(Math.max(body.ttlMinutes || 30, 5), 60);
    const scope = body.scope || "full";

    // Validate API key if provided
    if (body.apiKeyId) {
      const { data: apiKey, error: apiKeyError } = await supabase
        .from("cles_api")
        .select("id, client_id, active, bloque_admin")
        .eq("id", body.apiKeyId)
        .single();

      if (apiKeyError || !apiKey) {
        return new Response(
          JSON.stringify({ error: "API key not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (apiKey.client_id !== clientUser.client_id) {
        return new Response(
          JSON.stringify({ error: "API key does not belong to your client" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (!apiKey.active || apiKey.bloque_admin) {
        return new Response(
          JSON.stringify({ error: "API key is not active or is blocked" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Generate secure token
    const sessionToken = generateSecureToken();
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    // Get request metadata
    const ipAddress = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || 
                      req.headers.get("cf-connecting-ip") || 
                      "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";

    // Insert session token
    const { data: insertedToken, error: insertError } = await supabase
      .from("session_tokens")
      .insert({
        client_id: clientUser.client_id,
        user_id: user.id,
        api_key_id: body.apiKeyId || null,
        token: sessionToken,
        expires_at: expiresAt.toISOString(),
        ip_address: ipAddress,
        user_agent: userAgent.substring(0, 500),
        scope,
      })
      .select("id, expires_at, scope")
      .single();

    if (insertError) {
      console.error("Failed to create session token:", insertError);
      return new Response(
        JSON.stringify({ error: "Failed to create session token" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Created session token ${insertedToken.id} for client ${clientUser.client_id}, TTL: ${ttlMinutes} min`);

    return new Response(
      JSON.stringify({
        token: sessionToken,
        tokenId: insertedToken.id,
        expiresAt: expiresAt.toISOString(),
        ttlSeconds: ttlMinutes * 60,
        scope,
        licenceWarning: licenceCheck.gracePeriodEnds ? {
          message: licenceCheck.error,
          gracePeriodEnds: licenceCheck.gracePeriodEnds
        } : undefined
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Create session token error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
