import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface NotificationEmailRequest {
  type: "document_validated" | "document_rejected" | "signature_completed" | "signature_refused" | "payment_approved" | "payment_rejected" | "payment_completed";
  recipient_email: string;
  recipient_name: string;
  details: {
    document_name?: string;
    amount?: number;
    comment?: string;
  };
}

const getEmailContent = (type: string, recipientName: string, details: NotificationEmailRequest["details"]) => {
  const templates: Record<string, { subject: string; html: string }> = {
    document_validated: {
      subject: "Votre document a été validé - IA Partners",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">IA Partners</h1>
          </div>
          <div style="padding: 30px; background: #f9fafb;">
            <h2 style="color: #1f2937;">Bonjour ${recipientName},</h2>
            <p style="color: #4b5563; font-size: 16px;">
              Bonne nouvelle ! Votre document <strong>"${details.document_name || 'Document'}"</strong> a été validé par notre équipe.
            </p>
            <div style="background: #10b981; color: white; padding: 15px; border-radius: 8px; text-align: center; margin: 20px 0;">
              ✓ Document validé
            </div>
            <p style="color: #4b5563;">Vous pouvez consulter vos documents sur votre espace client.</p>
            <a href="https://pragmatique-ia.lovable.app/client/documents" style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">
              Voir mes documents
            </a>
          </div>
          <div style="padding: 20px; text-align: center; color: #9ca3af; font-size: 12px;">
            <p>IA Partners - Votre partenaire en intelligence artificielle</p>
          </div>
        </div>
      `,
    },
    document_rejected: {
      subject: "Action requise sur votre document - IA Partners",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">IA Partners</h1>
          </div>
          <div style="padding: 30px; background: #f9fafb;">
            <h2 style="color: #1f2937;">Bonjour ${recipientName},</h2>
            <p style="color: #4b5563; font-size: 16px;">
              Votre document <strong>"${details.document_name || 'Document'}"</strong> nécessite des modifications.
            </p>
            ${details.comment ? `
              <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0;">
                <strong>Commentaire :</strong><br/>
                ${details.comment}
              </div>
            ` : ''}
            <p style="color: #4b5563;">Veuillez corriger et renvoyer votre document.</p>
            <a href="https://pragmatique-ia.lovable.app/client/documents" style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">
              Corriger mon document
            </a>
          </div>
          <div style="padding: 20px; text-align: center; color: #9ca3af; font-size: 12px;">
            <p>IA Partners - Votre partenaire en intelligence artificielle</p>
          </div>
        </div>
      `,
    },
    signature_completed: {
      subject: "Document signé avec succès - IA Partners",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">IA Partners</h1>
          </div>
          <div style="padding: 30px; background: #f9fafb;">
            <h2 style="color: #1f2937;">Bonjour ${recipientName},</h2>
            <p style="color: #4b5563; font-size: 16px;">
              Le document <strong>"${details.document_name || 'Document'}"</strong> a été signé avec succès.
            </p>
            <div style="background: #10b981; color: white; padding: 15px; border-radius: 8px; text-align: center; margin: 20px 0;">
              ✓ Signature validée
            </div>
            <p style="color: #4b5563;">Une copie du document signé est disponible sur votre espace.</p>
            <a href="https://pragmatique-ia.lovable.app/client/documents" style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">
              Voir le document signé
            </a>
          </div>
          <div style="padding: 20px; text-align: center; color: #9ca3af; font-size: 12px;">
            <p>IA Partners - Votre partenaire en intelligence artificielle</p>
          </div>
        </div>
      `,
    },
    signature_refused: {
      subject: "Signature refusée - IA Partners",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">IA Partners</h1>
          </div>
          <div style="padding: 30px; background: #f9fafb;">
            <h2 style="color: #1f2937;">Bonjour ${recipientName},</h2>
            <p style="color: #4b5563; font-size: 16px;">
              La signature du document <strong>"${details.document_name || 'Document'}"</strong> a été refusée.
            </p>
            ${details.comment ? `
              <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0;">
                <strong>Motif :</strong><br/>
                ${details.comment}
              </div>
            ` : ''}
            <a href="https://pragmatique-ia.lovable.app/client/documents" style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">
              Voir mes documents
            </a>
          </div>
          <div style="padding: 20px; text-align: center; color: #9ca3af; font-size: 12px;">
            <p>IA Partners - Votre partenaire en intelligence artificielle</p>
          </div>
        </div>
      `,
    },
    payment_approved: {
      subject: "Demande de paiement approuvée - IA Partners",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">IA Partners</h1>
          </div>
          <div style="padding: 30px; background: #f9fafb;">
            <h2 style="color: #1f2937;">Bonjour ${recipientName},</h2>
            <p style="color: #4b5563; font-size: 16px;">
              Votre demande de paiement de <strong>${details.amount?.toLocaleString('fr-FR')} €</strong> a été approuvée.
            </p>
            <div style="background: #10b981; color: white; padding: 15px; border-radius: 8px; text-align: center; margin: 20px 0;">
              ✓ Demande approuvée
            </div>
            <p style="color: #4b5563;">Le paiement sera effectué dans les plus brefs délais.</p>
            <a href="https://pragmatique-ia.lovable.app/partenaire/demandes-paiement" style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">
              Voir mes demandes
            </a>
          </div>
          <div style="padding: 20px; text-align: center; color: #9ca3af; font-size: 12px;">
            <p>IA Partners - Votre partenaire en intelligence artificielle</p>
          </div>
        </div>
      `,
    },
    payment_rejected: {
      subject: "Demande de paiement refusée - IA Partners",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">IA Partners</h1>
          </div>
          <div style="padding: 30px; background: #f9fafb;">
            <h2 style="color: #1f2937;">Bonjour ${recipientName},</h2>
            <p style="color: #4b5563; font-size: 16px;">
              Votre demande de paiement de <strong>${details.amount?.toLocaleString('fr-FR')} €</strong> a été refusée.
            </p>
            ${details.comment ? `
              <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0;">
                <strong>Motif :</strong><br/>
                ${details.comment}
              </div>
            ` : ''}
            <a href="https://pragmatique-ia.lovable.app/partenaire/demandes-paiement" style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">
              Voir mes demandes
            </a>
          </div>
          <div style="padding: 20px; text-align: center; color: #9ca3af; font-size: 12px;">
            <p>IA Partners - Votre partenaire en intelligence artificielle</p>
          </div>
        </div>
      `,
    },
    payment_completed: {
      subject: "Paiement effectué - IA Partners",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">IA Partners</h1>
          </div>
          <div style="padding: 30px; background: #f9fafb;">
            <h2 style="color: #1f2937;">Bonjour ${recipientName},</h2>
            <p style="color: #4b5563; font-size: 16px;">
              Le paiement de <strong>${details.amount?.toLocaleString('fr-FR')} €</strong> a été effectué.
            </p>
            <div style="background: #10b981; color: white; padding: 15px; border-radius: 8px; text-align: center; margin: 20px 0;">
              ✓ Paiement effectué
            </div>
            <p style="color: #4b5563;">Vous devriez recevoir les fonds sous 2-3 jours ouvrés.</p>
            <a href="https://pragmatique-ia.lovable.app/partenaire/demandes-paiement" style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">
              Voir mes paiements
            </a>
          </div>
          <div style="padding: 20px; text-align: center; color: #9ca3af; font-size: 12px;">
            <p>IA Partners - Votre partenaire en intelligence artificielle</p>
          </div>
        </div>
      `,
    },
  };

  return templates[type] || { subject: "Notification - IA Partners", html: `<p>Bonjour ${recipientName}</p>` };
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { type, recipient_email, recipient_name, details }: NotificationEmailRequest = await req.json();

    if (!recipient_email) {
      throw new Error("Email du destinataire manquant");
    }

    const { subject, html } = getEmailContent(type, recipient_name || "Cher partenaire", details);

    const emailResponse = await resend.emails.send({
      from: "IA Partners <notifications@resend.dev>",
      to: [recipient_email],
      subject,
      html,
    });

    console.log("Email sent successfully:", emailResponse);

    return new Response(JSON.stringify(emailResponse), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in send-notification-email function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
