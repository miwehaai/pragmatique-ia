import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SendOtpRequest {
  token: string;
  telephone: string;
}

const handler = async (req: Request): Promise<Response> => {
  console.log("send-sms-otp function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { token, telephone }: SendOtpRequest = await req.json();
    console.log("Sending OTP for token:", token?.substring(0, 8) + "...");

    if (!token || !telephone) {
      return new Response(
        JSON.stringify({ error: "Token et numéro de téléphone requis" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate phone format (French mobile)
    const phoneRegex = /^(\+33|0033|0)[67]\d{8}$/;
    const cleanPhone = telephone.replace(/\s/g, '');
    if (!phoneRegex.test(cleanPhone)) {
      return new Response(
        JSON.stringify({ error: "Numéro de téléphone mobile invalide" }),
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
      .select("id, statut, signataire_nom")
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

    // Generate 6-digit OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 minutes

    // Format phone for Twilio (E.164 format)
    let formattedPhone = cleanPhone;
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '+33' + formattedPhone.substring(1);
    } else if (formattedPhone.startsWith('0033')) {
      formattedPhone = '+' + formattedPhone.substring(2);
    }

    // Store OTP in database
    const { error: updateError } = await supabaseAdmin
      .from("demandes_signature")
      .update({
        sms_code: otpCode,
        sms_code_expires_at: expiresAt,
        signataire_telephone: formattedPhone,
      })
      .eq("id", signatureRequest.id);

    if (updateError) {
      console.error("Update error:", updateError);
      return new Response(
        JSON.stringify({ error: "Erreur lors de la génération du code" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Send SMS via Twilio
    const twilioAccountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
    const twilioAuthToken = Deno.env.get("TWILIO_AUTH_TOKEN");
    const twilioPhoneNumber = Deno.env.get("TWILIO_PHONE_NUMBER");

    if (!twilioAccountSid || !twilioAuthToken || !twilioPhoneNumber) {
      console.error("Twilio credentials not configured");
      return new Response(
        JSON.stringify({ error: "Service SMS non configuré" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Messages.json`;
    
    const smsBody = `i-a.partners - Votre code de vérification pour la signature électronique : ${otpCode}. Valable 5 minutes.`;

    const twilioResponse = await fetch(twilioUrl, {
      method: "POST",
      headers: {
        "Authorization": "Basic " + btoa(`${twilioAccountSid}:${twilioAuthToken}`),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        To: formattedPhone,
        From: twilioPhoneNumber,
        Body: smsBody,
      }),
    });

    if (!twilioResponse.ok) {
      const twilioError = await twilioResponse.text();
      console.error("Twilio error:", twilioError);
      return new Response(
        JSON.stringify({ error: "Erreur lors de l'envoi du SMS" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("SMS sent successfully to:", formattedPhone.substring(0, 6) + "****");

    // Log audit trail
    await supabaseAdmin.from("audit_signatures").insert({
      demande_signature_id: signatureRequest.id,
      action: "sms_envoye",
      metadata: { telephone_masked: formattedPhone.substring(0, 6) + "****" },
      ip_address: req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown",
      user_agent: req.headers.get("user-agent") || "unknown",
    });

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Code de vérification envoyé par SMS",
        expires_in_seconds: 300,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Error in send-sms-otp:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
};

serve(handler);
