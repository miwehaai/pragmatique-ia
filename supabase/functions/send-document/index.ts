import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const documentTypeLabels: Record<string, string> = {
  nda: "Accord de confidentialité (NDA)",
  subcontract: "Contrat de sous-traitance",
  quote: "Devis",
  invoice: "Facture",
  support_contract: "Contrat d'accompagnement",
  bpi_file: "Dossier BPI",
};

interface DocumentRequest {
  documentType: string;
  recipientName: string;
  recipientEmail: string;
  recipientCompany?: string;
  // NDA fields
  projectDescription?: string;
  confidentialityDuration?: string;
  // Quote/Invoice fields
  description?: string;
  amount?: string;
  paymentTerms?: string;
  validityDays?: string;
  // Contract fields
  serviceDescription?: string;
  startDate?: string;
  endDate?: string;
  paymentSchedule?: string;
  // BPI fields
  projectName?: string;
  fundingAmount?: string;
  projectDuration?: string;
  objectives?: string;
}

function generateNDAContent(data: DocumentRequest): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px;">
      <div style="text-align: center; margin-bottom: 40px;">
        <h1 style="color: #1a1a1a; margin: 0;">ACCORD DE CONFIDENTIALITÉ</h1>
        <p style="color: #666; margin-top: 10px;">(Non-Disclosure Agreement)</p>
      </div>
      
      <div style="margin-bottom: 30px;">
        <p><strong>Entre les soussignés :</strong></p>
        <p>I.A. Partners, représenté par ses dirigeants,</p>
        <p>Ci-après dénommée "La Partie Divulgatrice"</p>
        <p style="margin-top: 15px;"><strong>Et :</strong></p>
        <p>${data.recipientName}${data.recipientCompany ? `, représentant ${data.recipientCompany}` : ""}</p>
        <p>Ci-après dénommée "La Partie Réceptrice"</p>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">Article 1 - Objet</h2>
        <p>Le présent accord a pour objet de définir les conditions de confidentialité applicables au projet suivant :</p>
        <div style="background: #f5f5f5; padding: 15px; border-radius: 5px; margin: 15px 0;">
          <p style="margin: 0;"><strong>Description du projet :</strong></p>
          <p style="margin: 10px 0 0 0;">${data.projectDescription}</p>
        </div>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">Article 2 - Durée</h2>
        <p>Les obligations de confidentialité prévues par le présent accord s'appliquent pendant une durée de <strong>${data.confidentialityDuration}</strong> à compter de la date de signature.</p>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">Article 3 - Obligations</h2>
        <p>La Partie Réceptrice s'engage à :</p>
        <ul>
          <li>Garder strictement confidentielles toutes les informations communiquées</li>
          <li>Ne pas divulguer ces informations à des tiers sans accord préalable écrit</li>
          <li>Utiliser les informations uniquement dans le cadre du projet défini</li>
          <li>Restituer ou détruire les documents confidentiels sur demande</li>
        </ul>
      </div>
      
      <div style="margin-top: 50px; display: flex; justify-content: space-between;">
        <div style="width: 45%;">
          <p><strong>Pour I.A. Partners :</strong></p>
          <p style="margin-top: 50px; border-top: 1px solid #333; padding-top: 10px;">Date et signature</p>
        </div>
        <div style="width: 45%;">
          <p><strong>Pour ${data.recipientCompany || data.recipientName} :</strong></p>
          <p style="margin-top: 50px; border-top: 1px solid #333; padding-top: 10px;">Date et signature</p>
        </div>
      </div>
    </div>
  `;
}

function generateQuoteInvoiceContent(data: DocumentRequest, isInvoice: boolean): string {
  const title = isInvoice ? "FACTURE" : "DEVIS";
  const today = new Date();
  const validUntil = data.validityDays 
    ? new Date(today.getTime() + parseInt(data.validityDays) * 24 * 60 * 60 * 1000)
    : null;
  
  const amountHT = parseFloat(data.amount || "0");
  const tva = amountHT * 0.20;
  const totalTTC = amountHT + tva;

  return `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 40px;">
        <div>
          <h1 style="color: #0066cc; margin: 0;">I.A. Partners</h1>
          <p style="color: #666; margin: 5px 0;">Experts en Intelligence Artificielle</p>
        </div>
        <div style="text-align: right;">
          <h2 style="color: #1a1a1a; margin: 0;">${title}</h2>
          <p style="color: #666; margin: 5px 0;">Date : ${today.toLocaleDateString('fr-FR')}</p>
          ${validUntil ? `<p style="color: #666; margin: 5px 0;">Valide jusqu'au : ${validUntil.toLocaleDateString('fr-FR')}</p>` : ""}
        </div>
      </div>
      
      <div style="background: #f5f5f5; padding: 20px; border-radius: 5px; margin-bottom: 30px;">
        <p style="margin: 0;"><strong>Destinataire :</strong></p>
        <p style="margin: 5px 0;">${data.recipientName}</p>
        ${data.recipientCompany ? `<p style="margin: 5px 0;">${data.recipientCompany}</p>` : ""}
        <p style="margin: 5px 0;">${data.recipientEmail}</p>
      </div>
      
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
        <thead>
          <tr style="background: #0066cc; color: white;">
            <th style="padding: 15px; text-align: left;">Description</th>
            <th style="padding: 15px; text-align: right; width: 150px;">Montant HT</th>
          </tr>
        </thead>
        <tbody>
          <tr style="border-bottom: 1px solid #ddd;">
            <td style="padding: 15px;">${data.description}</td>
            <td style="padding: 15px; text-align: right;">${amountHT.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td style="padding: 10px; text-align: right;"><strong>Total HT</strong></td>
            <td style="padding: 10px; text-align: right;">${amountHT.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €</td>
          </tr>
          <tr>
            <td style="padding: 10px; text-align: right;">TVA (20%)</td>
            <td style="padding: 10px; text-align: right;">${tva.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €</td>
          </tr>
          <tr style="background: #f5f5f5;">
            <td style="padding: 15px; text-align: right;"><strong>Total TTC</strong></td>
            <td style="padding: 15px; text-align: right;"><strong>${totalTTC.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €</strong></td>
          </tr>
        </tfoot>
      </table>
      
      <div style="background: #e8f4fc; padding: 15px; border-radius: 5px;">
        <p style="margin: 0;"><strong>Conditions de paiement :</strong> ${data.paymentTerms}</p>
      </div>
    </div>
  `;
}

function generateContractContent(data: DocumentRequest, isSupport: boolean): string {
  const title = isSupport ? "CONTRAT D'ACCOMPAGNEMENT" : "CONTRAT DE SOUS-TRAITANCE";
  const amountHT = parseFloat(data.amount || "0");

  return `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px;">
      <div style="text-align: center; margin-bottom: 40px;">
        <h1 style="color: #1a1a1a; margin: 0;">${title}</h1>
      </div>
      
      <div style="margin-bottom: 30px;">
        <p><strong>Entre les soussignés :</strong></p>
        <p><strong>I.A. Partners</strong>, ci-après dénommée "Le Prestataire"</p>
        <p style="margin-top: 15px;"><strong>Et :</strong></p>
        <p><strong>${data.recipientName}</strong>${data.recipientCompany ? ` (${data.recipientCompany})` : ""}</p>
        <p>Ci-après dénommée "Le Client"</p>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">Article 1 - Objet</h2>
        <p>Le présent contrat a pour objet les prestations suivantes :</p>
        <div style="background: #f5f5f5; padding: 15px; border-radius: 5px;">
          ${data.serviceDescription}
        </div>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">Article 2 - Durée</h2>
        <p><strong>Date de début :</strong> ${data.startDate}</p>
        ${data.endDate ? `<p><strong>Date de fin :</strong> ${data.endDate}</p>` : "<p><strong>Durée :</strong> Indéterminée</p>"}
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">Article 3 - Rémunération</h2>
        <p><strong>Montant HT :</strong> ${amountHT.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €</p>
        <p><strong>Échéancier de paiement :</strong> ${data.paymentSchedule}</p>
      </div>
      
      <div style="margin-top: 50px; display: flex; justify-content: space-between;">
        <div style="width: 45%;">
          <p><strong>Le Prestataire :</strong></p>
          <p style="margin-top: 50px; border-top: 1px solid #333; padding-top: 10px;">Date et signature</p>
        </div>
        <div style="width: 45%;">
          <p><strong>Le Client :</strong></p>
          <p style="margin-top: 50px; border-top: 1px solid #333; padding-top: 10px;">Date et signature</p>
        </div>
      </div>
    </div>
  `;
}

function generateBPIContent(data: DocumentRequest): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px;">
      <div style="text-align: center; margin-bottom: 40px; background: linear-gradient(135deg, #0066cc 0%, #004499 100%); color: white; padding: 30px; border-radius: 10px;">
        <h1 style="margin: 0;">DOSSIER DE DEMANDE DE FINANCEMENT</h1>
        <p style="margin: 10px 0 0 0; opacity: 0.9;">BPI France - Innovation</p>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #0066cc;">1. Identification du projet</h2>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 10px; background: #f5f5f5; width: 200px;"><strong>Nom du projet</strong></td>
            <td style="padding: 10px;">${data.projectName}</td>
          </tr>
          <tr>
            <td style="padding: 10px; background: #f5f5f5;"><strong>Porteur du projet</strong></td>
            <td style="padding: 10px;">${data.recipientName}${data.recipientCompany ? ` - ${data.recipientCompany}` : ""}</td>
          </tr>
          <tr>
            <td style="padding: 10px; background: #f5f5f5;"><strong>Montant demandé</strong></td>
            <td style="padding: 10px;">${parseFloat(data.fundingAmount || "0").toLocaleString('fr-FR')} €</td>
          </tr>
          <tr>
            <td style="padding: 10px; background: #f5f5f5;"><strong>Durée du projet</strong></td>
            <td style="padding: 10px;">${data.projectDuration}</td>
          </tr>
        </table>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #0066cc;">2. Description du projet</h2>
        <div style="background: #f9f9f9; padding: 20px; border-left: 4px solid #0066cc;">
          ${data.projectDescription}
        </div>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #0066cc;">3. Objectifs</h2>
        <div style="background: #f9f9f9; padding: 20px; border-left: 4px solid #0066cc;">
          ${data.objectives}
        </div>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #0066cc;">4. Accompagnement I.A. Partners</h2>
        <p>Ce dossier est préparé avec l'accompagnement de I.A. Partners, expert en solutions d'Intelligence Artificielle pour les entreprises.</p>
        <p><strong>Contact :</strong> ${data.recipientEmail}</p>
      </div>
      
      <div style="text-align: center; margin-top: 40px; padding: 20px; background: #f5f5f5; border-radius: 5px;">
        <p style="margin: 0; color: #666;">Document généré le ${new Date().toLocaleDateString('fr-FR')}</p>
      </div>
    </div>
  `;
}

function generateDocumentHTML(data: DocumentRequest): string {
  switch (data.documentType) {
    case "nda":
      return generateNDAContent(data);
    case "quote":
      return generateQuoteInvoiceContent(data, false);
    case "invoice":
      return generateQuoteInvoiceContent(data, true);
    case "subcontract":
      return generateContractContent(data, false);
    case "support_contract":
      return generateContractContent(data, true);
    case "bpi_file":
      return generateBPIContent(data);
    default:
      return "<p>Type de document non reconnu</p>";
  }
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Non autorisé");
    }

    // Create Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify user is admin
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      throw new Error("Non autorisé");
    }

    const { data: roleData } = await supabase
      .rpc("has_role", { _user_id: user.id, _role: "admin" });

    if (!roleData) {
      throw new Error("Droits d'administration requis");
    }

    const documentData: DocumentRequest = await req.json();
    console.log("Generating document:", documentData.documentType, "for:", documentData.recipientEmail);

    // Generate HTML content
    const htmlContent = generateDocumentHTML(documentData);
    const documentLabel = documentTypeLabels[documentData.documentType] || documentData.documentType;

    // Send email using Resend API
    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "I.A. Partners <onboarding@resend.dev>",
        to: [documentData.recipientEmail],
        subject: `${documentLabel} - I.A. Partners`,
        html: `
          <div style="font-family: Arial, sans-serif;">
            <p>Bonjour ${documentData.recipientName},</p>
            <p>Veuillez trouver ci-dessous votre ${documentLabel.toLowerCase()} :</p>
            <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;" />
            ${htmlContent}
            <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;" />
            <p style="color: #666; font-size: 12px;">
              Ce document a été généré automatiquement par I.A. Partners.<br />
              Pour toute question, contactez-nous à contact@ia-partners.fr
            </p>
          </div>
        `,
      }),
    });

    if (!emailRes.ok) {
      const errorText = await emailRes.text();
      console.error("Resend API error:", errorText);
      throw new Error("Erreur lors de l'envoi de l'email");
    }

    const emailResponse = await emailRes.json();
    console.log("Email sent successfully:", emailResponse);

    // Save to database
    const { error: dbError } = await supabase
      .from("generated_documents")
      .insert({
        document_type: documentData.documentType,
        recipient_name: documentData.recipientName,
        recipient_email: documentData.recipientEmail,
        recipient_company: documentData.recipientCompany || null,
        document_data: documentData,
        created_by: user.id,
      });

    if (dbError) {
      console.error("Error saving document to database:", dbError);
      // Don't throw - email was already sent successfully
    }

    return new Response(
      JSON.stringify({ success: true, message: "Document envoyé avec succès" }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in send-document function:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Erreur lors de l'envoi du document" }),
      {
        status: error.message === "Non autorisé" || error.message === "Droits d'administration requis" ? 401 : 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
