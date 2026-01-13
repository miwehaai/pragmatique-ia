import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface VerifyOtpRequest {
  token: string;
  code: string;
}

const handler = async (req: Request): Promise<Response> => {
  console.log("verify-sms-otp function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { token, code }: VerifyOtpRequest = await req.json();
    console.log("Verifying OTP for token:", token?.substring(0, 8) + "...");

    if (!token || !code) {
      return new Response(
        JSON.stringify({ error: "Token et code requis" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate code format (6 digits)
    if (!/^\d{6}$/.test(code)) {
      return new Response(
        JSON.stringify({ error: "Le code doit contenir 6 chiffres" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Get signature request by token
    const { data: signatureRequest, error: fetchError } = await supabaseAdmin
      .from("demandes_signature")
      .select("id, statut, sms_code, sms_code_expires_at")
      .eq("token", token)
      .single();

    if (fetchError || !signatureRequest) {
      console.error("Token lookup error:", fetchError);
      return new Response(
        JSON.stringify({ error: "Demande de signature non trouvée" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (signatureRequest.statut !== "en_attente") {
      return new Response(
        JSON.stringify({ error: "Cette demande a déjà été traitée" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if OTP exists
    if (!signatureRequest.sms_code) {
      return new Response(
        JSON.stringify({ error: "Aucun code n'a été envoyé" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if OTP is expired
    if (new Date(signatureRequest.sms_code_expires_at) < new Date()) {
      return new Response(
        JSON.stringify({ error: "Le code a expiré. Veuillez en demander un nouveau." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify OTP
    if (signatureRequest.sms_code !== code) {
      return new Response(
        JSON.stringify({ error: "Code incorrect" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Mark SMS as verified
    const { error: updateError } = await supabaseAdmin
      .from("demandes_signature")
      .update({
        sms_verified: true,
        sms_code: null, // Clear the code after successful verification
      })
      .eq("id", signatureRequest.id);

    if (updateError) {
      console.error("Update error:", updateError);
      return new Response(
        JSON.stringify({ error: "Erreur lors de la vérification" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("SMS OTP verified successfully");

    // Log audit trail
    await supabaseAdmin.from("audit_signatures").insert({
      demande_signature_id: signatureRequest.id,
      action: "sms_verifie",
      metadata: { verified_at: new Date().toISOString() },
      ip_address: req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown",
      user_agent: req.headers.get("user-agent") || "unknown",
    });

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Code vérifié avec succès",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Error in verify-sms-otp:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
};

serve(handler);
