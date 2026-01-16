import jsPDF from "jspdf";

export interface DocumentPreviewData {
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
  documentNumber?: string;
  lineItems?: {
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    selected?: boolean;
  }[];
  subtotalHT?: number;
  vatRate?: number;
  vatAmount?: number;
  totalTTC?: number;
  notes?: string;
}

const COLORS = {
  primary: { r: 12, g: 197, b: 221 },
  primaryDark: { r: 8, g: 140, b: 157 },
  dark: { r: 15, g: 20, b: 25 },
  black: { r: 0, g: 0, b: 0 },
  white: { r: 255, g: 255, b: 255 },
  gray: { r: 120, g: 120, b: 120 },
  grayLight: { r: 245, g: 245, b: 245 },
  grayMedium: { r: 200, g: 200, b: 200 },
};

const DESIGN = {
  headerHeight: 55,
  footerHeight: 35,
  margin: 20,
  tableHeaderHeight: 14,
  tableRowHeight: 12,
};

const documentTypeLabels: Record<string, string> = {
  nda: "Accord de confidentialité (NDA)",
  subcontract: "Contrat de sous-traitance",
  quote: "Devis",
  invoice: "Facture",
  deposit_invoice: "Facture d'acompte",
  support_contract: "Contrat d'accompagnement",
  bpi_file: "Dossier BPI",
};

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(value);
};

const formatNumber = (num: number, decimals: number = 0): string => {
  const fixed = num.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decPart ? `${formattedInt},${decPart}` : formattedInt;
};

export function generateDocumentPreviewPDF(data: DocumentPreviewData): jsPDF {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = DESIGN.margin;
  const contentWidth = pageWidth - 2 * margin;
  let y = DESIGN.headerHeight + 20;
  let articleNumber = 0;

  const docRef = data.documentNumber || `DOC-${new Date().getFullYear()}-XXXXXX`;

  // ==================== HEADER ====================
  const addHeader = () => {
    doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.rect(0, 0, pageWidth, 4, "F");
    
    doc.setFillColor(COLORS.dark.r, COLORS.dark.g, COLORS.dark.b);
    doc.rect(0, 4, pageWidth, DESIGN.headerHeight - 4, "F");
    
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.text("IA-Partners", margin, 22);
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b);
    doc.text("L'IA au service de votre performance", margin, 30);
    
    doc.setFontSize(7);
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text("50 avenue des Champs-Élysées, 75008 Paris", margin, 38);
    doc.text("contact@i-a.partners", margin, 44);
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.text(`Réf: ${docRef}`, pageWidth - margin, 22, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text(new Date().toLocaleDateString("fr-FR"), pageWidth - margin, 30, { align: "right" });
    
    doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.setLineWidth(0.5);
    doc.line(margin, DESIGN.headerHeight + 2, pageWidth - margin, DESIGN.headerHeight + 2);
  };

  // ==================== FOOTER ====================
  const addFooter = (pageNum: number, totalPages: number) => {
    const footerY = pageHeight - DESIGN.footerHeight;
    
    doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.setLineWidth(0.5);
    doc.line(margin, footerY, pageWidth - margin, footerY);
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.text(`${pageNum} / ${totalPages}`, pageWidth / 2, footerY + 12, { align: "center" });
    
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text(`Document généré le ${new Date().toLocaleDateString("fr-FR")} | Réf: ${docRef}`, pageWidth / 2, footerY + 20, { align: "center" });
    
    doc.setFontSize(6);
    doc.text("Document confidentiel - IA-Partners © " + new Date().getFullYear(), pageWidth / 2, footerY + 27, { align: "center" });
  };

  // ==================== HELPER FUNCTIONS ====================
  const checkPageBreak = (neededSpace: number) => {
    if (y - neededSpace < DESIGN.footerHeight + 20) {
      doc.addPage();
      addHeader();
      y = DESIGN.headerHeight + 20;
    }
  };

  const addInfoBox = (lines: string[]) => {
    const boxHeight = lines.length * 6 + 10;
    checkPageBreak(boxHeight);
    
    doc.setFillColor(COLORS.grayLight.r, COLORS.grayLight.g, COLORS.grayLight.b);
    doc.rect(margin, y - 5, contentWidth, boxHeight, "F");
    doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.rect(margin, y - 5, 3, boxHeight, "F");
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    
    lines.forEach((line, i) => {
      doc.text(line, margin + 10, y + 3 + i * 6);
    });
    
    y += boxHeight + 5;
  };

  const addArticle = (title: string) => {
    articleNumber++;
    checkPageBreak(20);
    
    doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.circle(margin + 5, y, 5, "F");
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b);
    doc.text(String(articleNumber), margin + 5, y + 3, { align: "center" });
    
    doc.setTextColor(COLORS.primaryDark.r, COLORS.primaryDark.g, COLORS.primaryDark.b);
    doc.text(title, margin + 15, y + 3);
    
    y += 12;
  };

  const addText = (text: string, indent: number = 0, isBullet: boolean = false) => {
    const maxWidth = contentWidth - indent - 5;
    const lines = doc.splitTextToSize(text, maxWidth);
    const lineHeight = 5;
    
    checkPageBreak(lines.length * lineHeight);
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    
    if (isBullet) {
      doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
      doc.circle(margin + indent - 3, y - 1, 1.5, "F");
    }
    
    doc.text(lines, margin + indent, y);
    y += lines.length * lineHeight + 2;
  };

  const addBoldText = (text: string) => {
    checkPageBreak(10);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text(text, margin, y);
    y += 8;
  };

  const addSubtitle = (text: string) => {
    checkPageBreak(12);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primaryDark.r, COLORS.primaryDark.g, COLORS.primaryDark.b);
    doc.text(text, margin + 5, y);
    y += 8;
  };

  // ==================== DOCUMENT TYPE GENERATORS ====================
  
  const generateNDAPDF = () => {
    const nonSolicitationAmount = data.nonSolicitationAmount || "30000";
    
    addInfoBox([
      "IA-Partners",
      "50 avenue des Champs-Élysées, 75008 Paris",
      "SIREN en cours d'obtention",
      "Représentée par Mimouni Rubens, Directeur commercial",
    ]);
    
    addBoldText("Entre les soussignés :");
    y -= 5;
    
    addText("1. IA-Partners,", 5);
    addText("Société SAS, située 50 avenue des Champs-Élysées, 75008 Paris, en cours d'immatriculation au RCS de Paris, représentée par Mimouni Rubens, en qualité de Directeur commercial,", 15);
    addText("(ci-après dénommée \"la Partie Divulgatrice\" ou \"IA-Partners\"),", 15);
    y -= 5;
    
    addText(`2. ${data.recipientCompany || data.recipientName},`, 5);
    addText(`${data.recipientLegalForm || "Société"}, dont le siège / domicile est situé ${data.recipientAddress || "[Adresse]"}, représentée par ${data.recipientRepresentative || data.recipientName}, en qualité de ${data.recipientFunction || "[Fonction]"},`, 15);
    addText("(ci-après dénommée \"la Partie Réceptrice\"),", 15);
    y -= 5;
    addText("Ensemble désignées les Parties.");
    y -= 10;
    
    addArticle("Objet du présent accord");
    addText("Le présent accord a pour objet de définir les conditions dans lesquelles IA-Partners communique des informations confidentielles dans le cadre de :");
    addText(data.projectDescription || "[Finalité de l'accord]", 15);
    addText("Les Parties reconnaissent que cet échange nécessite un niveau élevé de protection et d'engagement.");
    
    addArticle("Définition des Informations Confidentielles");
    addText("Sont considérées comme Informations Confidentielles toutes données, quelle qu'en soit la forme (orale, écrite, électronique, visuelle), notamment :");
    addText("données techniques, algorithmes, modèles IA, prompts, scripts, architectures logicielles", 20, true);
    addText("documents internes, process métier, roadmaps, schémas, présentations", 20, true);
    addText("informations commerciales, stratégiques, financières, marketing", 20, true);
    addText("données relatives aux clients, prospects, partenaires, prix, conditions commerciales", 20, true);
    addText("identifiants, accès, environnements de test, API keys, tokens", 20, true);
    addText("toute donnée personnelle au sens du RGPD", 20, true);
    
    addArticle("Obligations de la Partie Réceptrice");
    addSubtitle("3.1. Confidentialité stricte");
    addText("ne divulguer aucune Information Confidentielle à des tiers, sauf autorisation écrite", 20, true);
    addText("n'utiliser ces informations qu'aux fins strictes du présent accord", 20, true);
    addText("ne pas exploiter ces informations pour son propre compte ou celui d'un tiers", 20, true);
    
    addSubtitle("3.2. Sécurité et protection");
    addText("La Partie Réceptrice mettra en œuvre toutes les mesures techniques et organisationnelles nécessaires.", 10);
    
    addArticle("Durée de l'obligation de confidentialité");
    addText("La présente obligation demeure en vigueur pendant 10 ans après la fin de la relation.");
    addText("Les données qualifiées de secrets d'affaires sont protégées sans limite de durée.");
    
    addArticle("Non-sollicitation");
    addText("Pendant la durée du présent accord et 12 mois après, la Partie Réceptrice s'interdit de solliciter, débaucher ou tenter de recruter tout salarié, consultant ou partenaire d'IA-Partners.");
    addBoldText(`Indemnité forfaitaire en cas de violation : ${formatNumber(parseFloat(nonSolicitationAmount))} euros.`);
    
    addArticle("Droit applicable");
    addText("Le présent accord est soumis au droit français. Tout litige sera porté devant les tribunaux compétents de Paris.");
  };

  const generateQuoteInvoicePDF = (isInvoice: boolean) => {
    const subtotalHT = data.subtotalHT || 0;
    const vatRate = data.vatRate || 20;
    const vatAmount = data.vatAmount || (subtotalHT * vatRate / 100);
    const totalTTC = data.totalTTC || (subtotalHT + vatAmount);

    // Destinataire box
    doc.setFillColor(COLORS.grayLight.r, COLORS.grayLight.g, COLORS.grayLight.b);
    doc.rect(margin, y - 5, contentWidth, 30, "F");
    doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.rect(margin, y - 5, 3, 30, "F");

    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primaryDark.r, COLORS.primaryDark.g, COLORS.primaryDark.b);
    doc.text("Destinataire", margin + 10, y + 2);
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text(data.recipientCompany || data.recipientName || "[Client]", margin + 10, y + 10);
    doc.text(data.recipientEmail || "[Email]", margin + 10, y + 18);
    y += 35;

    // Validity for quotes
    if (!isInvoice && data.validityDays) {
      const validUntil = new Date(Date.now() + parseInt(data.validityDays) * 24 * 60 * 60 * 1000);
      doc.setFontSize(9);
      doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
      doc.text(`Valide jusqu'au : ${validUntil.toLocaleDateString("fr-FR")}`, margin, y);
      y += 10;
    }

    // Line items table
    if (data.lineItems && data.lineItems.length > 0) {
      const colWidths = [contentWidth * 0.5, contentWidth * 0.12, contentWidth * 0.08, contentWidth * 0.15, contentWidth * 0.15];
      
      // Function to draw table header
      const drawTableHeader = () => {
        doc.setFillColor(COLORS.dark.r, COLORS.dark.g, COLORS.dark.b);
        doc.rect(margin, y, contentWidth, DESIGN.tableHeaderHeight, "F");
        
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
        
        let xPos = margin + 3;
        doc.text("Description", xPos, y + 9);
        xPos += colWidths[0];
        doc.text("P.U. HT", xPos, y + 9);
        xPos += colWidths[1];
        doc.text("Qté", xPos, y + 9);
        xPos += colWidths[2];
        doc.text("Unité", xPos, y + 9);
        xPos += colWidths[3];
        doc.text("Total HT", xPos, y + 9, { align: "right" });
        
        y += DESIGN.tableHeaderHeight + 2;
      };
      
      // Check space for header + at least one row
      checkPageBreak(DESIGN.tableHeaderHeight + DESIGN.tableRowHeight + 10);
      drawTableHeader();

      const selectedItems = data.lineItems.filter(item => item.selected !== false);
      
      selectedItems.forEach((item, i) => {
        const isEven = i % 2 === 0;
        const lineTotal = (item.quantity || 1) * (item.unitPrice || 0);
        
        const descText = item.description || "Prestation";
        const descLines = doc.splitTextToSize(descText, colWidths[0] - 8);
        const lineHeight = 4;
        const padding = 6;
        const rowHeight = Math.max(DESIGN.tableRowHeight, descLines.length * lineHeight + padding);
        
        // Check if we need a page break, and if so, redraw header
        const needsPageBreak = y + rowHeight > pageHeight - DESIGN.footerHeight - 20;
        if (needsPageBreak) {
          doc.addPage();
          addHeader();
          y = DESIGN.headerHeight + 20;
          drawTableHeader();
        }
        
        if (isEven) {
          doc.setFillColor(COLORS.grayLight.r, COLORS.grayLight.g, COLORS.grayLight.b);
          doc.rect(margin, y, contentWidth, rowHeight, "F");
        }
        
        doc.setFont("helvetica", "normal");
        doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
        doc.setFontSize(8);
        
        const textY = y + lineHeight + 1;
        let currentX = margin + 3;
        doc.text(descLines, currentX, textY);
        
        const centerY = y + rowHeight / 2 + 1;
        currentX = margin + colWidths[0] + 3;
        doc.text(formatCurrency(item.unitPrice || 0), currentX, centerY);
        
        currentX += colWidths[1];
        doc.text(String(item.quantity || 1), currentX, centerY);
        
        currentX += colWidths[2];
        doc.text(item.unit || "forfait", currentX, centerY);
        
        doc.text(formatCurrency(lineTotal), pageWidth - margin - 3, centerY, { align: "right" });
        
        y += rowHeight;
      });

      // Totals - ensure they stay together
      checkPageBreak(50);
      y += 5;
      doc.setDrawColor(COLORS.grayMedium.r, COLORS.grayMedium.g, COLORS.grayMedium.b);
      doc.line(margin + colWidths[0] + colWidths[1] + colWidths[2], y, pageWidth - margin, y);
      y += 8;

      const totalsX = margin + colWidths[0] + colWidths[1];
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
      doc.text("Total HT", totalsX, y);
      doc.text(formatCurrency(subtotalHT), pageWidth - margin - 3, y, { align: "right" });
      y += 8;

      doc.text(`TVA (${vatRate}%)`, totalsX, y);
      doc.text(formatCurrency(vatAmount), pageWidth - margin - 3, y, { align: "right" });
      y += 8;

      doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
      doc.rect(totalsX - 5, y - 5, pageWidth - margin - totalsX + 8, 14, "F");
      
      doc.setFont("helvetica", "bold");
      doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b);
      doc.text("TOTAL TTC", totalsX, y + 4);
      doc.text(formatCurrency(totalTTC), pageWidth - margin - 3, y + 4, { align: "right" });
      
      y += 20;
    }

    // Payment terms
    if (data.paymentTerms) {
      const paymentLines = doc.splitTextToSize(data.paymentTerms, contentWidth);
      checkPageBreak(16 + paymentLines.length * 4);
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(COLORS.primaryDark.r, COLORS.primaryDark.g, COLORS.primaryDark.b);
      doc.text("Conditions de paiement", margin, y);
      y += 6;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
      doc.text(paymentLines, margin, y);
      y += paymentLines.length * 4 + 10;
    }

    // Notes
    if (data.notes) {
      const noteLines = doc.splitTextToSize(data.notes, contentWidth);
      checkPageBreak(16 + noteLines.length * 4);
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(COLORS.primaryDark.r, COLORS.primaryDark.g, COLORS.primaryDark.b);
      doc.text("Notes", margin, y);
      y += 6;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
      doc.text(noteLines, margin, y);
      y += noteLines.length * 4 + 5;
    }

    // Legal mentions
    checkPageBreak(25);
    y += 10;
    doc.setFontSize(7);
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text("En cas de retard de paiement, une pénalité de 3 fois le taux d'intérêt légal sera appliquée.", margin, y);
    y += 4;
    doc.text("Indemnité forfaitaire pour frais de recouvrement : 40€ (art. L441-6 du Code de commerce).", margin, y);
    y += 4;
    doc.text("SIRET : 123 456 789 00012 - TVA : FR12 123456789", margin, y);
  };

  const generateContractPDF = (isSupport: boolean) => {
    addInfoBox([
      "IA-Partners",
      "50 avenue des Champs-Élysées, 75008 Paris",
      "Représentée par Mimouni Rubens, Directeur commercial",
    ]);
    
    addInfoBox([
      `Client: ${data.recipientName}${data.recipientCompany ? ` - ${data.recipientCompany}` : ""}`,
      `Email: ${data.recipientEmail}`,
    ]);
    
    addArticle("Objet du contrat");
    addText(data.serviceDescription || "Prestation d'accompagnement en intelligence artificielle");
    y -= 10;
    
    if (data.startDate || data.endDate) {
      addArticle("Durée");
      if (data.startDate) addText(`Date de début : ${data.startDate}`);
      if (data.endDate) addText(`Date de fin : ${data.endDate}`);
    }
    
    if (data.amount) {
      addArticle("Rémunération");
      const amountHT = parseFloat(data.amount);
      const tva = amountHT * 0.20;
      const totalTTC = amountHT + tva;
      
      addText(`Montant HT : ${formatNumber(amountHT, 2)} EUR`);
      addText(`TVA (20%) : ${formatNumber(tva, 2)} EUR`);
      addBoldText(`Total TTC : ${formatNumber(totalTTC, 2)} EUR`);
      
      if (data.paymentSchedule) {
        addText(`Échéancier : ${data.paymentSchedule}`);
      }
    }
    
    addArticle("Confidentialité");
    addText("Les parties s'engagent à respecter une stricte confidentialité concernant toutes les informations échangées dans le cadre de ce contrat.");
  };

  const generateBPIPDF = () => {
    addInfoBox([
      `Projet: ${data.projectName || "À définir"}`,
      `Porteur: ${data.recipientName}${data.recipientCompany ? ` - ${data.recipientCompany}` : ""}`,
    ]);
    
    if (data.objectives) {
      addArticle("Objectifs du projet");
      addText(data.objectives);
    }
    
    addArticle("Financement demandé");
    addText(`Montant : ${data.fundingAmount ? formatNumber(parseFloat(data.fundingAmount)) + " euros" : "À définir"}`);
    addText(`Durée du projet : ${data.projectDuration || "À définir"}`);
    
    addArticle("Accompagnement IA-Partners");
    addText("IA-Partners s'engage à accompagner le porteur de projet dans sa démarche auprès de BPI France, notamment pour :");
    addText("La constitution du dossier de demande de financement", 20, true);
    addText("La définition des objectifs et jalons du projet", 20, true);
    addText("L'accompagnement technique sur les aspects IA", 20, true);
    addText("Le suivi et reporting auprès de BPI France", 20, true);
  };

  // ==================== MAIN GENERATION ====================
  addHeader();

  // Document title
  const docLabel = documentTypeLabels[data.documentType] || data.documentType;
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.text(docLabel.toUpperCase(), pageWidth / 2, y, { align: "center" });
  y += 15;

  // Generate content based on type
  switch (data.documentType) {
    case "nda":
      generateNDAPDF();
      break;
    case "quote":
    case "invoice":
    case "deposit_invoice":
      generateQuoteInvoicePDF(data.documentType === "invoice" || data.documentType === "deposit_invoice");
      break;
    case "subcontract":
    case "support_contract":
      generateContractPDF(data.documentType === "support_contract");
      break;
    case "bpi_file":
      generateBPIPDF();
      break;
    default:
      // Generic document
      if (data.recipientCompany || data.recipientName) {
        addInfoBox([
          `Destinataire: ${data.recipientCompany || data.recipientName}`,
          `Email: ${data.recipientEmail}`,
        ]);
      }
      if (data.description) {
        addText(data.description);
      }
  }

  // Add footers to all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    addFooter(i, pageCount);
  }

  return doc;
}

export function generateDocumentPreviewURL(data: DocumentPreviewData): string {
  const doc = generateDocumentPreviewPDF(data);
  const blob = doc.output("blob");
  return URL.createObjectURL(blob);
}