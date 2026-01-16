import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ReminderRequest {
  documentId: string;
  method: "email" | "sms" | "both";
  customMessage?: string;
}

const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
};

const formatDate = (date: string): string => {
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const handler = async (req: Request): Promise<Response> => {
  console.log("send-invoice-reminder function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { documentId, method, customMessage }: ReminderRequest = await req.json();

    if (!documentId || !method) {
      return new Response(
        JSON.stringify({ error: "documentId et method sont requis" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Fetch document with client info
    const { data: document, error: docError } = await supabaseAdmin
      .from("documents")
      .select(`
        *,
        clients:client_id (
          id,
          nom_entreprise,
          email_contact,
          telephone_contact
        )
      `)
      .eq("id", documentId)
      .single();

    if (docError || !document) {
      console.error("Document not found:", docError);
      return new Response(
        JSON.stringify({ error: "Document non trouvé" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate document type
    if (!["invoice", "deposit_invoice"].includes(document.type_document || "")) {
      return new Response(
        JSON.stringify({ error: "Ce type de document ne peut pas faire l'objet d'une relance" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const client = document.clients;
    if (!client) {
      return new Response(
        JSON.stringify({ error: "Client non trouvé pour ce document" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const results: { email?: boolean; sms?: boolean; errors: string[] } = { errors: [] };

    // Prepare reminder content
    const docTypeLabel = document.type_document === "invoice" ? "facture" : "facture d'acompte";
    const amount = document.montant_ttc || 0;
    const dueDate = document.date_echeance ? formatDate(document.date_echeance) : "non spécifiée";
    const docNumber = document.numero_document || document.id.slice(0, 8);

    // Send Email
    if (method === "email" || method === "both") {
      if (!client.email_contact) {
        results.errors.push("Aucun email de contact pour ce client");
      } else {
        try {
          const emailHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <div style="background: linear-gradient(135deg, #0cc5dd, #0891b2); padding: 20px; text-align: center;">
                <h1 style="color: white; margin: 0;">IA-Partners</h1>
                <p style="color: rgba(255,255,255,0.9); margin: 5px 0 0 0;">Relance de paiement</p>
              </div>
              
              <div style="padding: 30px; background: #f9fafb;">
                <p style="margin-bottom: 20px;">Bonjour,</p>
                
                <p style="margin-bottom: 20px;">
                  Nous nous permettons de vous rappeler que la ${docTypeLabel} n°<strong>${docNumber}</strong> 
                  d'un montant de <strong>${formatCurrency(amount)}</strong> 
                  ${document.date_echeance ? `arrivée à échéance le <strong>${dueDate}</strong>` : ""} 
                  reste en attente de règlement.
                </p>
                
                ${customMessage ? `<p style="margin-bottom: 20px; padding: 15px; background: #fff; border-left: 4px solid #0cc5dd;">${customMessage}</p>` : ""}
                
                <p style="margin-bottom: 20px;">
                  Nous vous remercions de bien vouloir procéder au règlement dans les meilleurs délais.
                </p>
                
                <p style="margin-bottom: 20px;">
                  Si vous avez déjà effectué ce règlement, nous vous prions de ne pas tenir compte de ce message.
                </p>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
                  <h3 style="margin-top: 0; color: #0891b2;">Récapitulatif</h3>
                  <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb;">Document</td>
                      <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; text-align: right; font-weight: bold;">${docTypeLabel.charAt(0).toUpperCase() + docTypeLabel.slice(1)} n°${docNumber}</td>
                    </tr>
                    <tr>
                      <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb;">Montant TTC</td>
                      <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; text-align: right; font-weight: bold;">${formatCurrency(amount)}</td>
                    </tr>
                    ${document.date_echeance ? `
                    <tr>
                      <td style="padding: 8px 0;">Date d'échéance</td>
                      <td style="padding: 8px 0; text-align: right; font-weight: bold; color: #dc2626;">${dueDate}</td>
                    </tr>
                    ` : ""}
                  </table>
                </div>
                
                <p style="margin-bottom: 20px;">
                  Pour toute question, n'hésitez pas à nous contacter.
                </p>
                
                <p style="margin-bottom: 0;">
                  Cordialement,<br>
                  <strong>L'équipe IA-Partners</strong>
                </p>
              </div>
              
              <div style="background: #1f2937; color: #9ca3af; padding: 20px; text-align: center; font-size: 12px;">
                <p style="margin: 0;">IA-Partners | 50 avenue des Champs-Élysées, 75008 Paris</p>
                <p style="margin: 5px 0 0 0;">contact@i-a.partners</p>
              </div>
            </div>
          `;

          const emailResponse = await resend.emails.send({
            from: "IA-Partners <noreply@i-a.partners>",
            to: [client.email_contact],
            subject: `Relance - ${docTypeLabel.charAt(0).toUpperCase() + docTypeLabel.slice(1)} n°${docNumber} - ${formatCurrency(amount)}`,
            html: emailHtml,
          });

          console.log("Email sent:", emailResponse);
          results.email = true;
        } catch (emailError: any) {
          console.error("Email error:", emailError);
          results.errors.push(`Erreur email: ${emailError.message}`);
        }
      }
    }

    // Send SMS
    if (method === "sms" || method === "both") {
      const phone = client.telephone_contact;
      
      if (!phone) {
        results.errors.push("Aucun numéro de téléphone pour ce client");
      } else {
        const twilioAccountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
        const twilioAuthToken = Deno.env.get("TWILIO_AUTH_TOKEN");
        const twilioPhoneNumber = Deno.env.get("TWILIO_PHONE_NUMBER");

        if (!twilioAccountSid || !twilioAuthToken || !twilioPhoneNumber) {
          results.errors.push("Service SMS non configuré");
        } else {
          try {
            // Format phone for Twilio (E.164 format)
            let formattedPhone = phone.replace(/\s/g, '');
            if (formattedPhone.startsWith('0')) {
              formattedPhone = '+33' + formattedPhone.substring(1);
            } else if (formattedPhone.startsWith('0033')) {
              formattedPhone = '+33' + formattedPhone.substring(4);
            } else if (!formattedPhone.startsWith('+')) {
              formattedPhone = '+33' + formattedPhone;
            }

            const smsBody = customMessage 
              ? `IA-Partners: Relance ${docTypeLabel} n°${docNumber} - ${formatCurrency(amount)}. ${customMessage}`
              : `IA-Partners: Relance ${docTypeLabel} n°${docNumber} - ${formatCurrency(amount)} en attente de règlement${document.date_echeance ? ` (échéance: ${dueDate})` : ""}. Merci de procéder au paiement.`;

            const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Messages.json`;
            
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
              results.errors.push("Erreur lors de l'envoi du SMS");
            } else {
              console.log("SMS sent to:", formattedPhone.substring(0, 6) + "****");
              results.sms = true;
            }
          } catch (smsError: any) {
            console.error("SMS error:", smsError);
            results.errors.push(`Erreur SMS: ${smsError.message}`);
          }
        }
      }
    }

    // Log the reminder in activity journal
    await supabaseAdmin.from("journal_activite").insert({
      type_objet: "document",
      objet_id: documentId,
      action: "relance_envoyee",
      details: JSON.stringify({
        method,
        email_sent: results.email || false,
        sms_sent: results.sms || false,
        errors: results.errors,
        custom_message: customMessage || null,
      }),
    });

    // Create admin notification
    await supabaseAdmin.from("notifications_admin").insert({
      type: "relance",
      titre: `Relance envoyée - ${docTypeLabel} n°${docNumber}`,
      message: `Relance ${method === "both" ? "email + SMS" : method} envoyée à ${client.nom_entreprise}`,
      lien: "/admin/finances",
      metadata: { document_id: documentId, client_id: client.id },
    });

    // Determine overall success
    const success = (method === "email" && results.email) ||
                    (method === "sms" && results.sms) ||
                    (method === "both" && (results.email || results.sms));

    return new Response(
      JSON.stringify({
        success,
        results,
        message: success 
          ? `Relance envoyée avec succès${results.errors.length > 0 ? ` (${results.errors.length} avertissement(s))` : ""}`
          : "Échec de l'envoi de la relance",
      }),
      {
        status: success ? 200 : 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (error: any) {
    console.error("Error in send-invoice-reminder:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
};

serve(handler);
