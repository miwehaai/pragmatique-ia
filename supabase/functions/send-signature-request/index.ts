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

const handler = async (req: Request): Promise<Response> => {
  console.log("send-signature-request function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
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

    const { document_id, signataire_email, signataire_nom, message_personnalise }: SignatureRequest = await req.json();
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
    const baseUrl = Deno.env.get("SITE_URL") || "https://ia-partners.com";
    const signatureUrl = `${baseUrl}/signature/${signatureRequest.token}`;

    // Send email
    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #d4af37; color: #1e3a5f; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; margin: 20px 0; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          .document-info { background: white; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #d4af37; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Demande de signature</h1>
          </div>
          <div class="content">
            <p>Bonjour ${signataire_nom},</p>
            
            <p>${utilisateur.nom_complet} vous invite à signer le document suivant :</p>
            
            <div class="document-info">
              <strong>📄 ${document.titre_affiche}</strong>
            </div>
            
            ${message_personnalise ? `<p><em>"${message_personnalise}"</em></p>` : ""}
            
            <p style="text-align: center;">
              <a href="${signatureUrl}" class="button">Signer le document</a>
            </p>
            
            <p>Ce lien de signature est valable 30 jours.</p>
            
            <p>Si vous avez des questions, n'hésitez pas à contacter ${utilisateur.nom_complet} à l'adresse ${utilisateur.email}.</p>
          </div>
          <div class="footer">
            <p>IA Partners - Accompagnement en Intelligence Artificielle</p>
            <p>Ce document a été envoyé via notre plateforme sécurisée de signature électronique.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const emailResponse = await resend.emails.send({
      from: "IA Partners <noreply@ia-partners.com>",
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
