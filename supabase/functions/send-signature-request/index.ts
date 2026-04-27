import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SignatureRequest {
  document_id: string;
  signataire_email: string;
  signataire_nom: string;
  message_personnalise?: string;
}

interface TestSignatureRequest {
  testMode: boolean;
  signataireName: string;
  signataireEmail: string;
  documentTitle: string;
  demandeurEmail: string;
  signatureUrl: string;
  expirationDate?: string;
  message?: string;
}

const handler = async (req: Request): Promise<Response> => {
  console.log("send-signature-request function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    
    // Check if this is a test mode request from admin
    if (body.testMode || body.signataireName) {
      console.log("Test mode detected, checking admin role...");
      
      const supabaseAdmin = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
      );
      
      // Verify admin role
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) {
        return new Response(
          JSON.stringify({ error: "Non autorisé" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      const token = authHeader.replace("Bearer ", "");
      const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
      
      if (userError || !userData?.user) {
        return new Response(
          JSON.stringify({ error: "Non autorisé" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
        _role: "admin",
        _user_id: userData.user.id,
      });
      
      if (!isAdmin) {
        return new Response(
          JSON.stringify({ error: "Accès réservé aux administrateurs" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      console.log("Admin verified, sending test email...");
      
      const testData = body as TestSignatureRequest;
      
      // Send test email directly without creating DB record
      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="margin: 0; padding: 0; background-color: #f4f4f7;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f7; padding: 40px 20px;">
            <tr>
              <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                  <!-- Header -->
                  <tr>
                    <td style="background: linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%); padding: 30px 40px; text-align: center; border-bottom: 2px solid #0cc5dd;">
                      <div style="margin-bottom: 15px;">
                        <span style="display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; background: #0a0a0f; border-radius: 12px; border: 1px solid rgba(12, 197, 221, 0.4);">
                          <svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 64 64" fill="none" role="img" aria-label="Miweha.ai" style="vertical-align: middle;"><g transform="translate(8 8)"><polygon points="24,0 48,24 24,48 0,24" fill="none" stroke="#0cc5dd" stroke-width="2.4"/><line x1="24" y1="0" x2="24" y2="48" stroke="#0cc5dd" stroke-width="1.2" opacity="0.7"/><line x1="0" y1="24" x2="48" y2="24" stroke="#0cc5dd" stroke-width="1.2" opacity="0.7"/><polygon points="24,8 40,24 24,40 8,24" fill="#0cc5dd" opacity="0.22"/></g></svg>
                        </span>
                      </div>
                      <h1 style="color: #ffffff; margin: 0; font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 24px; font-weight: 600;">
                        ✍️ Demande de signature
                      </h1>
                      <p style="color: rgba(12, 197, 221, 0.9); margin: 10px 0 0 0; font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 14px;">
                        [MODE TEST]
                      </p>
                    </td>
                  </tr>
                  
                  <!-- Content -->
                  <tr>
                    <td style="padding: 40px; font-family: 'Helvetica Neue', Arial, sans-serif;">
                      <p style="font-size: 16px; color: #1a1a1a; margin: 0 0 20px 0;">
                        Bonjour <strong>${testData.signataireName}</strong>,
                      </p>
                      
                      <p style="font-size: 15px; color: #4a4a4a; margin: 0 0 20px 0;">
                        ${testData.demandeurEmail} vous invite à signer le document suivant :
                      </p>
                      
                      <div style="background: #f8fafc; border-left: 4px solid #0cc5dd; padding: 16px; border-radius: 0 8px 8px 0; margin: 20px 0;">
                        <p style="margin: 0; font-size: 16px; font-weight: 600; color: #1a1a1a;">
                          📄 ${testData.documentTitle}
                        </p>
                      </div>
                      
                      ${testData.message ? `
                      <div style="background: #fffbeb; border-left: 4px solid #f59e0b; padding: 16px; border-radius: 0 8px 8px 0; margin: 20px 0;">
                        <p style="margin: 0; font-style: italic; color: #92400e; font-size: 14px;">
                          "${testData.message}"
                        </p>
                      </div>
                      ` : ""}
                      
                      <div style="text-align: center; margin: 30px 0;">
                        <a href="${testData.signatureUrl}" style="display: inline-block; background: linear-gradient(135deg, #0cc5dd 0%, #0aa5b5 100%); color: #0a0a0f; padding: 16px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
                          Signer le document
                        </a>
                      </div>
                      
                      ${testData.expirationDate ? `
                      <p style="font-size: 13px; color: #6b7280; text-align: center; margin: 20px 0 0 0;">
                        ⏰ Ce lien expire le ${new Date(testData.expirationDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                      </p>
                      ` : ""}
                    </td>
                  </tr>
                  
                  <!-- Footer -->
                  <tr>
                    <td style="background: #f9fafb; padding: 20px 40px; border-top: 1px solid #e5e7eb;">
                      <table cellpadding="0" cellspacing="0" style="font-family: 'Helvetica Neue', Arial, sans-serif;">
                        <tr>
                          <td style="vertical-align: top; padding-right: 15px;">
                            <div style="display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; background: #0a0a0f; border-radius: 8px;">
                              <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 64 64" fill="none" role="img" aria-label="Miweha.ai" style="vertical-align: middle;"><g transform="translate(8 8)"><polygon points="24,0 48,24 24,48 0,24" fill="none" stroke="#0cc5dd" stroke-width="2.4"/><line x1="24" y1="0" x2="24" y2="48" stroke="#0cc5dd" stroke-width="1.2" opacity="0.7"/><line x1="0" y1="24" x2="48" y2="24" stroke="#0cc5dd" stroke-width="1.2" opacity="0.7"/><polygon points="24,8 40,24 24,40 8,24" fill="#0cc5dd" opacity="0.22"/></g></svg>
                            </div>
                          </td>
                          <td style="vertical-align: top;">
                            <p style="margin: 0 0 5px 0; font-size: 14px; font-weight: 600; color: #1a1a1a;">Miweha.ai</p>
                            <p style="margin: 0; font-size: 12px; color: #6b7280;">Signature électronique sécurisée</p>
                          </td>
                        </tr>
                      </table>
                      <p style="font-size: 10px; color: #9ca3af; margin: 15px 0 0 0; text-align: center;">
                        Ce document a été envoyé via notre plateforme sécurisée de signature électronique.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `;

      const emailResponse = await resend.emails.send({
        from: "Miweha.ai <signature@miweha.ai>",
        to: [testData.signataireEmail],
        subject: `[TEST] Signature requise : ${testData.documentTitle}`,
        html: emailHtml,
      });

      console.log("Test email sent:", emailResponse);

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Email de test envoyé",
          testMode: true 
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    // Normal flow for production use
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization") ?? "" },
        },
      }
    );

    // Verify user is authenticated
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      console.error("Auth error:", authError);
      return new Response(
        JSON.stringify({ error: "Non autorisé" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { document_id, signataire_email, signataire_nom, message_personnalise }: SignatureRequest = body;
    console.log("Request data:", { document_id, signataire_email, signataire_nom });

    // Get user's client info
    const { data: utilisateur, error: userError } = await supabaseClient
      .from("utilisateurs_client")
      .select("client_id, email, nom_complet")
      .eq("user_id", user.id)
      .single();

    if (userError || !utilisateur) {
      console.error("User lookup error:", userError);
      return new Response(
        JSON.stringify({ error: "Utilisateur non trouvé" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get document info
    const { data: document, error: docError } = await supabaseClient
      .from("documents")
      .select("id, titre_affiche, fichier_joint, client_id")
      .eq("id", document_id)
      .single();

    if (docError || !document) {
      console.error("Document lookup error:", docError);
      return new Response(
        JSON.stringify({ error: "Document non trouvé" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create signature request with service role for insert
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: signatureRequest, error: insertError } = await supabaseAdmin
      .from("demandes_signature")
      .insert({
        document_id: document.id,
        client_id: document.client_id,
        demandeur_email: utilisateur.email,
        signataire_email,
        signataire_nom,
      })
      .select()
      .single();

    if (insertError) {
      console.error("Insert error:", insertError);
      return new Response(
        JSON.stringify({ error: "Erreur lors de la création de la demande" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Signature request created:", signatureRequest.id);

    // Build signature URL
    const baseUrl = Deno.env.get("SITE_URL") || "https://miweha.ai";
    const signatureUrl = `${baseUrl}/signature/${signatureRequest.token}`;

    // Send email with improved design
    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; background-color: #f4f4f7;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f7; padding: 40px 20px;">
          <tr>
            <td align="center">
              <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                <!-- Header -->
                <tr>
                  <td style="background: linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%); padding: 30px 40px; text-align: center; border-bottom: 2px solid #0cc5dd;">
                    <div style="margin-bottom: 15px;">
                      <span style="display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; background: #0a0a0f; border-radius: 12px; border: 1px solid rgba(12, 197, 221, 0.4);">
                        <svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 64 64" fill="none" role="img" aria-label="Miweha.ai" style="vertical-align: middle;"><g transform="translate(8 8)"><polygon points="24,0 48,24 24,48 0,24" fill="none" stroke="#0cc5dd" stroke-width="2.4"/><line x1="24" y1="0" x2="24" y2="48" stroke="#0cc5dd" stroke-width="1.2" opacity="0.7"/><line x1="0" y1="24" x2="48" y2="24" stroke="#0cc5dd" stroke-width="1.2" opacity="0.7"/><polygon points="24,8 40,24 24,40 8,24" fill="#0cc5dd" opacity="0.22"/></g></svg>
                      </span>
                    </div>
                    <h1 style="color: #ffffff; margin: 0; font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 24px; font-weight: 600;">
                      ✍️ Demande de signature
                    </h1>
                  </td>
                </tr>
                
                <!-- Content -->
                <tr>
                  <td style="padding: 40px; font-family: 'Helvetica Neue', Arial, sans-serif;">
                    <p style="font-size: 16px; color: #1a1a1a; margin: 0 0 20px 0;">
                      Bonjour <strong>${signataire_nom}</strong>,
                    </p>
                    
                    <p style="font-size: 15px; color: #4a4a4a; margin: 0 0 20px 0;">
                      ${utilisateur.nom_complet} vous invite à signer le document suivant :
                    </p>
                    
                    <div style="background: #f8fafc; border-left: 4px solid #0cc5dd; padding: 16px; border-radius: 0 8px 8px 0; margin: 20px 0;">
                      <p style="margin: 0; font-size: 16px; font-weight: 600; color: #1a1a1a;">
                        📄 ${document.titre_affiche}
                      </p>
                    </div>
                    
                    ${message_personnalise ? `
                    <div style="background: #fffbeb; border-left: 4px solid #f59e0b; padding: 16px; border-radius: 0 8px 8px 0; margin: 20px 0;">
                      <p style="margin: 0; font-style: italic; color: #92400e; font-size: 14px;">
                        "${message_personnalise}"
                      </p>
                    </div>
                    ` : ""}
                    
                    <div style="text-align: center; margin: 30px 0;">
                      <a href="${signatureUrl}" style="display: inline-block; background: linear-gradient(135deg, #0cc5dd 0%, #0aa5b5 100%); color: #0a0a0f; padding: 16px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
                        Signer le document
                      </a>
                    </div>
                    
                    <p style="font-size: 13px; color: #6b7280; text-align: center; margin: 20px 0 0 0;">
                      ⏰ Ce lien de signature est valable 30 jours.
                    </p>
                    
                    <p style="font-size: 14px; color: #4a4a4a; margin: 20px 0 0 0;">
                      Si vous avez des questions, n'hésitez pas à contacter ${utilisateur.nom_complet} à l'adresse 
                      <a href="mailto:${utilisateur.email}" style="color: #0cc5dd; text-decoration: none;">${utilisateur.email}</a>.
                    </p>
                  </td>
                </tr>
                
                <!-- Footer -->
                <tr>
                  <td style="background: #f9fafb; padding: 20px 40px; border-top: 1px solid #e5e7eb;">
                    <table cellpadding="0" cellspacing="0" style="font-family: 'Helvetica Neue', Arial, sans-serif;">
                      <tr>
                        <td style="vertical-align: top; padding-right: 15px;">
                          <div style="display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; background: #0a0a0f; border-radius: 8px;">
                            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 64 64" fill="none" role="img" aria-label="Miweha.ai" style="vertical-align: middle;"><g transform="translate(8 8)"><polygon points="24,0 48,24 24,48 0,24" fill="none" stroke="#0cc5dd" stroke-width="2.4"/><line x1="24" y1="0" x2="24" y2="48" stroke="#0cc5dd" stroke-width="1.2" opacity="0.7"/><line x1="0" y1="24" x2="48" y2="24" stroke="#0cc5dd" stroke-width="1.2" opacity="0.7"/><polygon points="24,8 40,24 24,40 8,24" fill="#0cc5dd" opacity="0.22"/></g></svg>
                          </div>
                        </td>
                        <td style="vertical-align: top;">
                          <p style="margin: 0 0 5px 0; font-size: 14px; font-weight: 600; color: #1a1a1a;">Miweha.ai</p>
                          <p style="margin: 0; font-size: 12px; color: #6b7280;">Signature électronique sécurisée</p>
                        </td>
                      </tr>
                    </table>
                    <p style="font-size: 10px; color: #9ca3af; margin: 15px 0 0 0; text-align: center;">
                      Ce document a été envoyé via notre plateforme sécurisée de signature électronique.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    const emailResponse = await resend.emails.send({
      from: "Miweha.ai <signature@miweha.ai>",
      to: [signataire_email],
      subject: `Signature requise : ${document.titre_affiche}`,
      html: emailHtml,
    });

    console.log("Email sent:", emailResponse);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Demande de signature envoyée",
        signature_id: signatureRequest.id 
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Error in send-signature-request:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
};

serve(handler);
