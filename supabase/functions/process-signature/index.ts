import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ProcessSignatureRequest {
  token: string;
  action: "sign" | "refuse";
  signature_data?: string;
  commentaire_refus?: string;
}

const handler = async (req: Request): Promise<Response> => {
  console.log("process-signature function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { token, action, signature_data, commentaire_refus }: ProcessSignatureRequest = await req.json();
    console.log("Processing signature:", { token: token.substring(0, 8) + "...", action });

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Get signature request by token
    const { data: signatureRequest, error: fetchError } = await supabaseAdmin
      .from("demandes_signature")
      .select(`
        *,
        documents:document_id (titre_affiche, fichier_joint)
      `)
      .eq("token", token)
      .single();

    if (fetchError || !signatureRequest) {
      console.error("Token lookup error:", fetchError);
      return new Response(
        JSON.stringify({ error: "Demande de signature non trouvée ou expirée" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if already processed
    if (signatureRequest.statut !== "en_attente") {
      return new Response(
        JSON.stringify({ error: "Cette demande a déjà été traitée" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check expiration
    if (new Date(signatureRequest.date_expiration) < new Date()) {
      await supabaseAdmin
        .from("demandes_signature")
        .update({ statut: "expire" })
        .eq("id", signatureRequest.id);

      return new Response(
        JSON.stringify({ error: "Cette demande de signature a expiré" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get client IP from request
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0] || 
                     req.headers.get("x-real-ip") || 
                     "unknown";

    // Update signature request
    const updateData = action === "sign"
      ? {
          statut: "signe",
          date_signature: new Date().toISOString(),
          signature_data,
          ip_signature: clientIp,
        }
      : {
          statut: "refuse",
          commentaire_refus,
        };

    const { error: updateError } = await supabaseAdmin
      .from("demandes_signature")
      .update(updateData)
      .eq("id", signatureRequest.id);

    if (updateError) {
      console.error("Update error:", updateError);
      return new Response(
        JSON.stringify({ error: "Erreur lors du traitement" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Signature processed successfully");

    // Send confirmation email to requester
    const documentTitle = signatureRequest.documents?.titre_affiche || "Document";
    const emailSubject = action === "sign"
      ? `✅ Document signé : ${documentTitle}`
      : `❌ Signature refusée : ${documentTitle}`;

    const emailHtml = action === "sign"
      ? `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
            .info-box { background: white; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #22c55e; }
            .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>✅ Document signé</h1>
            </div>
            <div class="content">
              <p>Bonne nouvelle !</p>
              
              <p><strong>${signatureRequest.signataire_nom}</strong> a signé le document :</p>
              
              <div class="info-box">
                <strong>📄 ${documentTitle}</strong><br>
                <small>Signé le ${new Date().toLocaleDateString("fr-FR")} à ${new Date().toLocaleTimeString("fr-FR")}</small>
              </div>
              
              <p>Vous pouvez consulter le document signé dans votre espace client.</p>
            </div>
            <div class="footer">
              <p>IA Partners - Accompagnement en Intelligence Artificielle</p>
            </div>
          </div>
        </body>
        </html>
      `
      : `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
            .info-box { background: white; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #ef4444; }
            .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>❌ Signature refusée</h1>
            </div>
            <div class="content">
              <p><strong>${signatureRequest.signataire_nom}</strong> a refusé de signer le document :</p>
              
              <div class="info-box">
                <strong>📄 ${documentTitle}</strong>
                ${commentaire_refus ? `<br><br><em>Motif : "${commentaire_refus}"</em>` : ""}
              </div>
              
              <p>Vous pouvez le contacter pour plus d'informations.</p>
            </div>
            <div class="footer">
              <p>IA Partners - Accompagnement en Intelligence Artificielle</p>
            </div>
          </div>
        </body>
        </html>
      `;

    await resend.emails.send({
      from: "IA Partners <noreply@ia-partners.com>",
      to: [signatureRequest.demandeur_email],
      subject: emailSubject,
      html: emailHtml,
    });

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: action === "sign" ? "Document signé avec succès" : "Signature refusée",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Error in process-signature:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
};

serve(handler);
