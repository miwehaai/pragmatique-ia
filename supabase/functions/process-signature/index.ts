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
  consentement_explicite?: boolean;
  signataire_prenom?: string;
  signataire_nom?: string;
}

// Generate PDF certificate content as base64
async function generateSignatureCertificate(data: {
  documentTitle: string;
  documentHash: string | null;
  signataireName: string;
  signataireEmail: string;
  signataireTelephone: string | null;
  demandeurEmail: string;
  dateSignature: string;
  ipAddress: string;
  userAgent: string;
  consentementExplicite: boolean;
  dateConsentement: string;
  smsVerified: boolean;
  signatureImageData: string;
}): Promise<string> {
  // Create a simple text-based certificate (PDF generation would require a library)
  // This creates a structured JSON that can be used to generate PDF client-side
  const certificate = {
    type: "CERTIFICAT_SIGNATURE_ELECTRONIQUE",
    version: "1.0",
    norme: "eIDAS (UE) N° 910/2014",
    document: {
      titre: data.documentTitle,
      hash_sha256: data.documentHash || "Non calculé",
    },
    signataire: {
      nom: data.signataireName,
      email: data.signataireEmail,
      telephone: data.signataireTelephone || null,
      telephone_verifie: data.smsVerified,
    },
    demandeur: {
      email: data.demandeurEmail,
    },
    signature: {
      date: data.dateSignature,
      ip_address: data.ipAddress,
      user_agent: data.userAgent,
      consentement_explicite: data.consentementExplicite,
      date_consentement: data.dateConsentement,
      image_data_length: data.signatureImageData?.length || 0,
    },
    mentions_legales: "Cette signature électronique a été apposée conformément au règlement (UE) N° 910/2014 du Parlement européen et du Conseil (eIDAS). Le signataire a expressément consenti à signer ce document électroniquement.",
    genere_le: new Date().toISOString(),
  };

  return btoa(JSON.stringify(certificate, null, 2));
}

const handler = async (req: Request): Promise<Response> => {
  console.log("process-signature function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { token, action, signature_data, commentaire_refus, consentement_explicite, signataire_prenom, signataire_nom }: ProcessSignatureRequest = await req.json();
    console.log("Processing signature:", { token: token.substring(0, 8) + "...", action, signataire_prenom, signataire_nom });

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

    // Get client IP and User-Agent from request
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0] || 
                     req.headers.get("x-real-ip") || 
                     "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";

    const now = new Date().toISOString();

    // Update signature request based on action
    let updateData: Record<string, any>;
    
    if (action === "sign") {
      // Check SMS verification is done
      if (!signatureRequest.sms_verified) {
        return new Response(
          JSON.stringify({ error: "La vérification SMS est obligatoire" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check name is provided
      if (!signataire_prenom || !signataire_nom) {
        return new Response(
          JSON.stringify({ error: "Le prénom et le nom sont obligatoires" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const fullName = `${signataire_prenom} ${signataire_nom}`;

      // Generate certificate data
      const certificateData = await generateSignatureCertificate({
        documentTitle: signatureRequest.documents?.titre_affiche || "Document",
        documentHash: signatureRequest.document_hash,
        signataireName: fullName,
        signataireEmail: signatureRequest.signataire_email,
        signataireTelephone: signatureRequest.signataire_telephone,
        demandeurEmail: signatureRequest.demandeur_email,
        dateSignature: now,
        ipAddress: clientIp,
        userAgent: userAgent,
        consentementExplicite: consentement_explicite || false,
        dateConsentement: now,
        smsVerified: signatureRequest.sms_verified || false,
        signatureImageData: signature_data || "",
      });

      updateData = {
        statut: "signe",
        date_signature: now,
        signature_data,
        signataire_nom: fullName,
        ip_signature: clientIp,
        user_agent: userAgent,
        consentement_explicite: consentement_explicite || false,
        date_consentement: now,
        // Store certificate data as base64 JSON (can be decoded and used to generate PDF)
        certificat_signature_url: `data:application/json;base64,${certificateData}`,
      };
    } else {
      updateData = {
        statut: "refuse",
        commentaire_refus,
        user_agent: userAgent,
      };
    }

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

    // Log audit trail
    await supabaseAdmin.from("audit_signatures").insert({
      demande_signature_id: signatureRequest.id,
      action: action === "sign" ? "signature_apposee" : "signature_refusee",
      metadata: {
        consentement_explicite: consentement_explicite || false,
        sms_verified: signatureRequest.sms_verified || false,
        has_document_hash: !!signatureRequest.document_hash,
      },
      ip_address: clientIp,
      user_agent: userAgent,
    });

    // Send confirmation email to requester
    const documentTitle = signatureRequest.documents?.titre_affiche || "Document";
    const emailSubject = action === "sign"
      ? `✅ Document signé : ${documentTitle}`
      : `❌ Signature refusée : ${documentTitle}`;

    const smsVerifiedBadge = signatureRequest.sms_verified
      ? '<span style="background: #dcfce7; color: #166534; padding: 2px 8px; border-radius: 4px; font-size: 12px;">📱 Vérifié par SMS</span>'
      : '';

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
            .metadata { background: #f1f5f9; padding: 15px; border-radius: 5px; margin: 15px 0; font-size: 13px; }
            .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>✅ Document signé</h1>
              <p style="margin: 5px 0 0 0; font-size: 14px;">Conforme eIDAS (UE) N° 910/2014</p>
            </div>
            <div class="content">
              <p>Bonne nouvelle !</p>
              
              <p><strong>${signatureRequest.signataire_nom}</strong> ${smsVerifiedBadge} a signé le document :</p>
              
              <div class="info-box">
                <strong>📄 ${documentTitle}</strong><br>
                <small>Signé le ${new Date().toLocaleDateString("fr-FR")} à ${new Date().toLocaleTimeString("fr-FR")}</small>
              </div>
              
              <div class="metadata">
                <strong>Métadonnées de preuve :</strong><br>
                • Consentement explicite : ${consentement_explicite ? 'Oui' : 'Non'}<br>
                • Vérification SMS : ${signatureRequest.sms_verified ? 'Oui' : 'Non'}<br>
                • Adresse IP : ${clientIp}<br>
                ${signatureRequest.document_hash ? `• Hash document : ${signatureRequest.document_hash.substring(0, 16)}...` : ''}
              </div>
              
              <p>Vous pouvez consulter le document signé et télécharger le certificat de signature dans votre espace client.</p>
            </div>
            <div class="footer">
              <p>i-a.partners - Signature électronique sécurisée</p>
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
              <p>i-a.partners - Signature électronique sécurisée</p>
            </div>
          </div>
        </body>
        </html>
      `;

    await resend.emails.send({
      from: "i-a.partners <noreply@i-a.partners>",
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
