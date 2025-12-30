import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PDFDocument, rgb, StandardFonts } from "https://esm.sh/pdf-lib@1.17.1";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const documentTypeLabels: Record<string, string> = {
  nda: "Accord de confidentialite (NDA)",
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
  recipientLegalForm?: string;
  recipientAddress?: string;
  recipientRepresentative?: string;
  recipientFunction?: string;
  nonSolicitationAmount?: string;
  projectDescription?: string;
  confidentialityDuration?: string;
  description?: string;
  amount?: string;
  paymentTerms?: string;
  validityDays?: string;
  serviceDescription?: string;
  startDate?: string;
  endDate?: string;
  paymentSchedule?: string;
  projectName?: string;
  fundingAmount?: string;
  projectDuration?: string;
  objectives?: string;
}

// Helper functions for formatting (avoid special characters that PDF fonts can't encode)
const formatDate = (date: Date): string => {
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
};

const formatNumber = (num: number, decimals: number = 0): string => {
  const fixed = num.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decPart ? `${formattedInt},${decPart}` : formattedInt;
};

// Colors
const CYAN = rgb(0.047, 0.773, 0.867); // #0cc5dd
const BLACK = rgb(0, 0, 0);
const GRAY = rgb(0.4, 0.4, 0.4);
const WHITE = rgb(1, 1, 1);
const DARK = rgb(0.04, 0.06, 0.08);

// Logo PNG 50x50px encodé en base64 - Logo IA Partners cyan sur fond noir
const LOGO_PNG_BASE64 = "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";

async function generatePDF(data: DocumentRequest): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  
  // Charger le logo PNG depuis le base64
  let logoImage: Awaited<ReturnType<typeof pdfDoc.embedPng>> | null = null;
  try {
    const logoBytes = Uint8Array.from(atob(LOGO_PNG_BASE64), c => c.charCodeAt(0));
    logoImage = await pdfDoc.embedPng(logoBytes);
    console.log("Logo PNG loaded successfully");
  } catch (logoError) {
    console.error("Error loading logo PNG:", logoError);
  }
  
  const pageWidth = 595; // A4
  const pageHeight = 842;
  const margin = 50;
  const contentWidth = pageWidth - 2 * margin;
  const bottomMargin = 60; // 2cm
  
  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;
  
  const addHeader = (page: typeof currentPage) => {
    // Header background
    page.drawRectangle({
      x: 0,
      y: pageHeight - 90,
      width: pageWidth,
      height: 90,
      color: DARK,
    });
    
    // Bordure cyan en haut
    page.drawRectangle({
      x: 0,
      y: pageHeight - 4,
      width: pageWidth,
      height: 4,
      color: CYAN,
    });
    
    // ===== LOGO IA-Partners (PNG) =====
    const logoX = margin;
    const logoY = pageHeight - 78;
    const logoSize = 55;
    
    if (logoImage) {
      // Utiliser le logo PNG
      page.drawImage(logoImage, {
        x: logoX,
        y: logoY,
        width: logoSize,
        height: logoSize,
      });
    } else {
      // Fallback: dessiner un logo simple si le PNG n'est pas disponible
      page.drawRectangle({
        x: logoX,
        y: logoY,
        width: logoSize,
        height: logoSize,
        color: BLACK,
      });
      page.drawRectangle({
        x: logoX,
        y: logoY,
        width: logoSize,
        height: logoSize,
        borderColor: CYAN,
        borderWidth: 2,
      });
      page.drawText("IA", {
        x: logoX + 10,
        y: logoY + 18,
        size: 28,
        font: helveticaBold,
        color: CYAN,
      });
    }
    
    // ===== Texte a cote du logo =====
    page.drawText("IA-Partners", {
      x: logoX + logoSize + 15,
      y: pageHeight - 40,
      size: 22,
      font: helveticaBold,
      color: CYAN,
    });
    
    page.drawText("L'IA au service de votre performance", {
      x: logoX + logoSize + 15,
      y: pageHeight - 58,
      size: 10,
      font: helvetica,
      color: WHITE,
    });
    
    page.drawText("50 avenue des Champs-Elysees, 75008 Paris", {
      x: logoX + logoSize + 15,
      y: pageHeight - 72,
      size: 9,
      font: helvetica,
      color: GRAY,
    });
  };
  
  const addFooter = (page: typeof currentPage, pageNum: number, totalPages: number) => {
    const footerText = `Page ${pageNum} sur ${totalPages} - Document genere le ${formatDate(new Date())}`;
    const textWidth = helvetica.widthOfTextAtSize(footerText, 8);
    page.drawText(footerText, {
      x: (pageWidth - textWidth) / 2,
      y: 25,
      size: 8,
      font: helvetica,
      color: GRAY,
    });
    
    // Footer line
    page.drawLine({
      start: { x: margin, y: bottomMargin },
      end: { x: pageWidth - margin, y: bottomMargin },
      thickness: 1,
      color: CYAN,
    });
  };
  
  // Helper to wrap text
  const wrapText = (text: string, maxWidth: number, fontSize: number): string[] => {
    const words = text.split(' ');
    const lines: string[] = [];
    let currentLine = '';
    
    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const width = helvetica.widthOfTextAtSize(testLine, fontSize);
      
      if (width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
  };
  
  const checkPageBreak = (neededSpace: number) => {
    if (y - neededSpace < bottomMargin + 20) {
      currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
      addHeader(currentPage);
      y = pageHeight - 110;
    }
  };
  
  const drawTitle = (text: string, size: number = 14) => {
    checkPageBreak(30);
    const textWidth = helveticaBold.widthOfTextAtSize(text, size);
    currentPage.drawText(text, {
      x: (pageWidth - textWidth) / 2,
      y,
      size,
      font: helveticaBold,
      color: CYAN,
    });
    y -= size + 10;
  };
  
  const drawSubtitle = (text: string) => {
    checkPageBreak(25);
    currentPage.drawText(text, {
      x: margin,
      y,
      size: 11,
      font: helveticaBold,
      color: CYAN,
    });
    y -= 18;
  };
  
  const drawText = (text: string, indent: number = 0, fontSize: number = 10) => {
    const lines = wrapText(text, contentWidth - indent, fontSize);
    for (const line of lines) {
      checkPageBreak(15);
      currentPage.drawText(line, {
        x: margin + indent,
        y,
        size: fontSize,
        font: helvetica,
        color: BLACK,
      });
      y -= fontSize + 4;
    }
    y -= 3;
  };
  
  const drawBoldText = (text: string, indent: number = 0) => {
    const lines = wrapText(text, contentWidth - indent, 10);
    for (const line of lines) {
      checkPageBreak(15);
      currentPage.drawText(line, {
        x: margin + indent,
        y,
        size: 10,
        font: helveticaBold,
        color: BLACK,
      });
      y -= 14;
    }
    y -= 3;
  };
  
  const drawLine = () => {
    checkPageBreak(15);
    currentPage.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.5,
      color: CYAN,
    });
    y -= 10;
  };
  
  // Add first header
  addHeader(currentPage);
  y = pageHeight - 110;
  
  // Document title
  const docLabel = documentTypeLabels[data.documentType] || data.documentType;
  drawTitle(docLabel.toUpperCase(), 16);
  y -= 5;
  
  // Date
  const dateText = `Date: ${formatDate(new Date())}`;
  const dateWidth = helvetica.widthOfTextAtSize(dateText, 10);
  currentPage.drawText(dateText, {
    x: pageWidth - margin - dateWidth,
    y: y + 20,
    size: 10,
    font: helvetica,
    color: GRAY,
  });
  y -= 10;
  
  // Generate content based on document type
  switch (data.documentType) {
    case "nda":
      generateNDAPDF(data, drawSubtitle, drawText, drawBoldText, drawLine, checkPageBreak);
      break;
    case "quote":
    case "invoice":
      generateQuoteInvoicePDF(data, data.documentType === "invoice", drawSubtitle, drawText, drawBoldText, drawLine, checkPageBreak);
      break;
    case "subcontract":
    case "support_contract":
      generateContractPDF(data, data.documentType === "support_contract", drawSubtitle, drawText, drawBoldText, drawLine, checkPageBreak);
      break;
    case "bpi_file":
      generateBPIPDF(data, drawSubtitle, drawText, drawBoldText, drawLine, checkPageBreak);
      break;
  }
  
  // Add signature block
  drawLine();
  y -= 10;
  drawSubtitle("Signatures");
  drawText(`Fait a Paris, le ${formatDate(new Date())}`);
  y -= 20;
  
  drawBoldText("IA-Partners");
  drawText("Nom : Mimouni Rubens", 10);
  drawText("Fonction : Directeur commercial", 10);
  drawText("Signature : _______________________", 10);
  y -= 20;
  
  drawBoldText("Partie Cocontractante");
  drawText(`Nom : ${data.recipientRepresentative || data.recipientName}`, 10);
  drawText("Fonction : _______________________", 10);
  drawText("Signature : _______________________", 10);
  
  // Add footers to all pages
  const pages = pdfDoc.getPages();
  pages.forEach((page, index) => {
    addFooter(page, index + 1, pages.length);
  });
  
  return await pdfDoc.save();
  
  function generateNDAPDF(
    data: DocumentRequest,
    addSubtitle: typeof drawSubtitle,
    addText: typeof drawText,
    addBoldText: typeof drawBoldText,
    addLine: typeof drawLine,
    checkBreak: typeof checkPageBreak
  ) {
    const nonSolicitationAmount = data.nonSolicitationAmount || "30000";
    
    addSubtitle("IA-Partners");
    addText("50 avenue des Champs-Élysées, 75008 Paris");
    addText("SIREN en cours d'obtention");
    addText("Représentée par Mimouni Rubens, en qualité de Directeur commercial");
    y -= 10;
    
    addBoldText("Entre les soussignés :");
    y -= 5;
    
    addText("1. IA-Partners,");
    addText("Société SAS, située 50 avenue des Champs-Élysées, 75008 Paris, en cours d'immatriculation au RCS de Paris, représentée par Mimouni Rubens, en qualité de Directeur commercial,", 10);
    addText('(ci-après dénommée « la Partie Divulgatrice » ou « IA-Partners »),', 10);
    y -= 5;
    
    addText(`2. ${data.recipientCompany || data.recipientName},`);
    addText(`${data.recipientLegalForm || "Société"}, dont le siège / domicile est situé ${data.recipientAddress || "[Adresse]"}, représentée par ${data.recipientRepresentative || data.recipientName}, en qualité de ${data.recipientFunction || "[Fonction]"},`, 10);
    addText('(ci-après dénommée « la Partie Réceptrice »),', 10);
    y -= 5;
    addText("Ensemble désignées les Parties.");
    y -= 10;
    
    addLine();
    addSubtitle("1. Objet du présent accord");
    addText("Le présent accord a pour objet de définir les conditions dans lesquelles IA-Partners communique des informations confidentielles dans le cadre de :");
    addText(data.projectDescription || "[Finalité de l'accord]", 15);
    addText("Les Parties reconnaissent que cet échange nécessite un niveau élevé de protection et d'engagement.");
    
    addLine();
    addSubtitle("2. Définition des Informations Confidentielles");
    addText("Sont considérées comme Informations Confidentielles toutes données, quelle qu'en soit la forme (orale, écrite, électronique, visuelle), notamment :");
    addText("• données techniques, algorithmes, modèles IA, prompts, scripts, architectures logicielles ;", 10);
    addText("• documents internes, process métier, roadmaps, schémas, présentations ;", 10);
    addText("• informations commerciales, stratégiques, financières, marketing ;", 10);
    addText("• données relatives aux clients, prospects, partenaires, prix, conditions commerciales ;", 10);
    addText("• identifiants, accès, environnements de test, API keys, tokens ;", 10);
    addText("• toute donnée personnelle au sens du RGPD.", 10);
    
    addLine();
    addSubtitle("3. Obligations de la Partie Réceptrice");
    addBoldText("3.1. Confidentialité stricte", 5);
    addText("• ne divulguer aucune Information Confidentielle à des tiers, sauf autorisation écrite ;", 10);
    addText("• n'utiliser ces informations qu'aux fins strictes du présent accord ;", 10);
    addText("• ne pas exploiter ces informations pour son propre compte ou celui d'un tiers.", 10);
    
    addBoldText("3.2. Sécurité et protection", 5);
    addText("La Partie Réceptrice mettra en œuvre toutes les mesures techniques et organisationnelles nécessaires.", 10);
    
    addLine();
    addSubtitle("4. Durée de l'obligation de confidentialité");
    addText("La présente obligation demeure en vigueur pendant 10 ans après la fin de la relation.");
    addText("Les données qualifiées de secrets d'affaires sont protégées sans limite de durée.");
    
    addLine();
    addSubtitle("5. Non-sollicitation");
    addText("Pendant la durée du présent accord et 12 mois après, la Partie Réceptrice s'interdit de solliciter, débaucher ou tenter de recruter tout salarié, consultant ou partenaire d'IA-Partners.");
    addBoldText(`Indemnite forfaitaire en cas de violation : ${formatNumber(parseFloat(nonSolicitationAmount))} euros.`);
    
    addLine();
    addSubtitle("6. Droit applicable");
    addText("Le présent accord est soumis au droit français. Tout litige sera porté devant les tribunaux compétents de Paris.");
  }
  
  function generateQuoteInvoicePDF(
    data: DocumentRequest,
    isInvoice: boolean,
    addSubtitle: typeof drawSubtitle,
    addText: typeof drawText,
    addBoldText: typeof drawBoldText,
    addLine: typeof drawLine,
    checkBreak: typeof checkPageBreak
  ) {
    const amountHT = parseFloat(data.amount || "0");
    const tva = amountHT * 0.20;
    const totalTTC = amountHT + tva;
    
    addSubtitle("Destinataire");
    addText(`Nom : ${data.recipientName}`);
    if (data.recipientCompany) addText(`Société : ${data.recipientCompany}`);
    addText(`Email : ${data.recipientEmail}`);
    y -= 10;
    
    addLine();
    addSubtitle("Description");
    addText(data.description || "Prestation de services");
    y -= 10;
    
    addLine();
    addSubtitle("Montants");
    addText(`Montant HT : ${formatNumber(amountHT, 2)} euros`);
    addText(`TVA (20%) : ${formatNumber(tva, 2)} euros`);
    addBoldText(`Total TTC : ${formatNumber(totalTTC, 2)} euros`);
    y -= 10;
    
    if (data.paymentTerms) {
      addLine();
      addSubtitle("Conditions de paiement");
      addText(data.paymentTerms);
    }
    
    if (!isInvoice && data.validityDays) {
      addLine();
      addSubtitle("Validité");
      addText(`Ce devis est valable ${data.validityDays} jours à compter de sa date d'émission.`);
    }
  }
  
  function generateContractPDF(
    data: DocumentRequest,
    isSupport: boolean,
    addSubtitle: typeof drawSubtitle,
    addText: typeof drawText,
    addBoldText: typeof drawBoldText,
    addLine: typeof drawLine,
    checkBreak: typeof checkPageBreak
  ) {
    addSubtitle("Parties au contrat");
    addBoldText("IA-Partners");
    addText("50 avenue des Champs-Élysées, 75008 Paris");
    y -= 5;
    
    addBoldText("Client");
    addText(`${data.recipientName}${data.recipientCompany ? ` - ${data.recipientCompany}` : ""}`);
    addText(`Email : ${data.recipientEmail}`);
    y -= 10;
    
    addLine();
    addSubtitle("Objet du contrat");
    addText(data.serviceDescription || "Prestation d'accompagnement en intelligence artificielle");
    y -= 10;
    
    if (data.startDate || data.endDate) {
      addLine();
      addSubtitle("Durée");
      if (data.startDate) addText(`Date de début : ${data.startDate}`);
      if (data.endDate) addText(`Date de fin : ${data.endDate}`);
    }
    
    if (data.amount) {
      addLine();
      addSubtitle("Rémunération");
      addText(`Montant : ${formatNumber(parseFloat(data.amount))} euros HT`);
      if (data.paymentSchedule) addText(`Échéancier : ${data.paymentSchedule}`);
    }
    
    addLine();
    addSubtitle("Confidentialité");
    addText("Les parties s'engagent à respecter une stricte confidentialité concernant toutes les informations échangées dans le cadre de ce contrat.");
  }
  
  function generateBPIPDF(
    data: DocumentRequest,
    addSubtitle: typeof drawSubtitle,
    addText: typeof drawText,
    addBoldText: typeof drawBoldText,
    addLine: typeof drawLine,
    checkBreak: typeof checkPageBreak
  ) {
    addSubtitle("Informations du projet");
    addText(`Nom du projet : ${data.projectName || "À définir"}`);
    addText(`Porteur : ${data.recipientName}${data.recipientCompany ? ` - ${data.recipientCompany}` : ""}`);
    y -= 10;
    
    if (data.objectives) {
      addLine();
      addSubtitle("Objectifs");
      addText(data.objectives);
    }
    
    addLine();
    addSubtitle("Financement demandé");
    addText(`Montant : ${data.fundingAmount ? formatNumber(parseFloat(data.fundingAmount)) + " euros" : "A definir"}`);
    addText(`Durée du projet : ${data.projectDuration || "À définir"}`);
    
    addLine();
    addSubtitle("Accompagnement IA-Partners");
    addText("IA-Partners s'engage à accompagner le porteur de projet dans sa démarche auprès de BPI France, notamment pour :");
    addText("• La constitution du dossier de demande de financement", 10);
    addText("• La définition des objectifs et jalons du projet", 10);
    addText("• L'accompagnement technique sur les aspects IA", 10);
    addText("• Le suivi et reporting auprès de BPI France", 10);
  }
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Non autorisé");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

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
    console.log("Generating PDF document:", documentData.documentType, "for:", documentData.recipientEmail);

    // Generate PDF
    const pdfBytes = await generatePDF(documentData);
    const pdfBase64 = btoa(String.fromCharCode(...pdfBytes));
    
    const documentLabel = documentTypeLabels[documentData.documentType] || documentData.documentType;
    const filename = `${documentData.documentType}_${documentData.recipientName.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.pdf`;

    console.log("PDF generated, sending email with attachment...");

    // Send email with PDF attachment using Resend
    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "IA-Partners <onboarding@resend.dev>",
        to: [documentData.recipientEmail],
        subject: `${documentLabel} - IA-Partners`,
        html: `
          <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <div style="display: inline-block; background: #000; border-radius: 12px; padding: 15px 20px; border: 1px solid rgba(12, 197, 221, 0.4);">
                <span style="font-family: Georgia, serif; color: #0cc5dd; font-size: 28px;">α<sup style="font-size: 12px; font-style: italic;">i</sup></span>
                <span style="font-family: 'Helvetica Neue', Arial, sans-serif; font-weight: 600; color: #fff; font-size: 18px; margin-left: 8px;">ia-partners</span>
              </div>
            </div>
            
            <p style="color: #333; font-size: 16px; line-height: 1.6;">Bonjour ${documentData.recipientName},</p>
            
            <p style="color: #333; font-size: 16px; line-height: 1.6;">
              Veuillez trouver ci-joint votre <strong>${documentLabel.toLowerCase()}</strong>.
            </p>
            
            <p style="color: #333; font-size: 16px; line-height: 1.6;">
              Merci de nous retourner ce document signé par email à l'adresse 
              <a href="mailto:contact@i-a.partners" style="color: #0cc5dd;">contact@i-a.partners</a>.
            </p>
            
            <div style="margin-top: 40px; padding-top: 20px; border-top: 2px solid #0cc5dd;">
              <p style="margin: 0 0 5px 0; font-size: 14px; font-weight: 600; color: #1a1a1a;">L'équipe ia-partners</p>
              <p style="margin: 0 0 10px 0; font-size: 12px; color: #0cc5dd;">Votre partenaire pour la transformation IA</p>
              <p style="margin: 0; font-size: 12px; color: #666;">
                🌐 <a href="https://i-a.partners" style="color: #333; text-decoration: none;">i-a.partners</a><br/>
                ✉️ <a href="mailto:contact@i-a.partners" style="color: #333; text-decoration: none;">contact@i-a.partners</a><br/>
                📍 50 avenue des Champs Élysées, 75008 Paris
              </p>
            </div>
            
            <p style="font-size: 10px; color: #999; margin-top: 30px; padding-top: 15px; border-top: 1px solid #eee;">
              Ce message est confidentiel. Si vous n'êtes pas le destinataire prévu, veuillez supprimer cet email.
            </p>
          </div>
        `,
        attachments: [
          {
            filename: filename,
            content: pdfBase64,
          }
        ],
      }),
    });

    if (!emailRes.ok) {
      const errorText = await emailRes.text();
      console.error("Resend API error:", errorText);
      throw new Error("Erreur lors de l'envoi de l'email");
    }

    const emailResponse = await emailRes.json();
    console.log("Email sent successfully with PDF attachment:", emailResponse);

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
    }

    return new Response(
      JSON.stringify({ success: true, message: "Document PDF envoyé avec succès" }),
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
