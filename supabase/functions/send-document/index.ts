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

// Logo PNG 50x50px encodé en base64 (optimisé pour éviter les limites CPU)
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
