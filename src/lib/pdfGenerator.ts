import jsPDF from "jspdf";

interface DocumentData {
  documentType: string;
  recipientName: string;
  recipientEmail: string;
  recipientCompany?: string;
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

const documentTypeLabels: Record<string, string> = {
  nda: "Accord de confidentialité (NDA)",
  subcontract: "Contrat de sous-traitance",
  quote: "Devis",
  invoice: "Facture",
  support_contract: "Contrat d'accompagnement",
  bpi_file: "Dossier BPI",
};

export function generatePDF(data: DocumentData): void {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - 2 * margin;
  let y = 20;

  // Helper functions
  const addTitle = (text: string, size: number = 16) => {
    doc.setFontSize(size);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 102, 204);
    doc.text(text, pageWidth / 2, y, { align: "center" });
    y += size * 0.5;
  };

  const addSubtitle = (text: string) => {
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 51, 51);
    doc.text(text, margin, y);
    y += 8;
  };

  const addText = (text: string, indent: number = 0) => {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    const lines = doc.splitTextToSize(text, contentWidth - indent);
    doc.text(lines, margin + indent, y);
    y += lines.length * 5 + 3;
  };

  const addLine = () => {
    doc.setDrawColor(0, 102, 204);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  const checkPageBreak = (neededSpace: number = 30) => {
    if (y > 270 - neededSpace) {
      doc.addPage();
      y = 20;
    }
  };

  // Header
  doc.setFillColor(0, 102, 204);
  doc.rect(0, 0, pageWidth, 40, "F");
  
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text("I.A. Partners", pageWidth / 2, 18, { align: "center" });
  
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("Experts en Intelligence Artificielle", pageWidth / 2, 28, { align: "center" });

  y = 55;

  // Document type title
  const docLabel = documentTypeLabels[data.documentType] || data.documentType;
  addTitle(docLabel.toUpperCase(), 18);
  y += 10;

  // Date
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);
  doc.text(`Date: ${new Date().toLocaleDateString("fr-FR")}`, pageWidth - margin, y, { align: "right" });
  y += 15;

  // Content based on document type
  switch (data.documentType) {
    case "nda":
      generateNDAPDF(doc, data, { addSubtitle, addText, addLine, checkPageBreak, margin, y: () => y, setY: (val: number) => { y = val; } });
      break;
    case "quote":
    case "invoice":
      generateQuoteInvoicePDF(doc, data, data.documentType === "invoice", { addSubtitle, addText, addLine, checkPageBreak, margin, pageWidth, y: () => y, setY: (val: number) => { y = val; } });
      break;
    case "subcontract":
    case "support_contract":
      generateContractPDF(doc, data, data.documentType === "support_contract", { addSubtitle, addText, addLine, checkPageBreak, margin, y: () => y, setY: (val: number) => { y = val; } });
      break;
    case "bpi_file":
      generateBPIPDF(doc, data, { addSubtitle, addText, addLine, checkPageBreak, margin, y: () => y, setY: (val: number) => { y = val; } });
      break;
  }

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(128, 128, 128);
    doc.text(
      `Page ${i} sur ${pageCount} - Document généré le ${new Date().toLocaleDateString("fr-FR")}`,
      pageWidth / 2,
      285,
      { align: "center" }
    );
  }

  // Download
  const filename = `${data.documentType}_${data.recipientName.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.pdf`;
  doc.save(filename);
}

interface PDFHelpers {
  addSubtitle: (text: string) => void;
  addText: (text: string, indent?: number) => void;
  addLine: () => void;
  checkPageBreak: (neededSpace?: number) => void;
  margin: number;
  y: () => number;
  setY: (val: number) => void;
  pageWidth?: number;
}

function generateNDAPDF(doc: jsPDF, data: DocumentData, helpers: PDFHelpers) {
  const { addSubtitle, addText, addLine, checkPageBreak, setY, y } = helpers;

  addSubtitle("Entre les soussignés :");
  addText("I.A. Partners, représenté par ses dirigeants,");
  addText('Ci-après dénommée "La Partie Divulgatrice"');
  setY(y() + 5);

  addSubtitle("Et :");
  addText(`${data.recipientName}${data.recipientCompany ? `, représentant ${data.recipientCompany}` : ""}`);
  addText('Ci-après dénommée "La Partie Réceptrice"');
  setY(y() + 10);

  checkPageBreak();
  addLine();
  addSubtitle("Article 1 - Objet");
  addText("Le présent accord a pour objet de définir les conditions de confidentialité applicables au projet suivant :");
  addText(data.projectDescription || "", 10);
  setY(y() + 5);

  checkPageBreak();
  addLine();
  addSubtitle("Article 2 - Durée");
  addText(`Les obligations de confidentialité prévues par le présent accord s'appliquent pendant une durée de ${data.confidentialityDuration} à compter de la date de signature.`);
  setY(y() + 5);

  checkPageBreak();
  addLine();
  addSubtitle("Article 3 - Obligations");
  addText("La Partie Réceptrice s'engage à :");
  addText("• Garder strictement confidentielles toutes les informations communiquées", 5);
  addText("• Ne pas divulguer ces informations à des tiers sans accord préalable écrit", 5);
  addText("• Utiliser les informations uniquement dans le cadre du projet défini", 5);
  addText("• Restituer ou détruire les documents confidentiels sur demande", 5);
}

function generateQuoteInvoicePDF(doc: jsPDF, data: DocumentData, isInvoice: boolean, helpers: PDFHelpers & { pageWidth: number }) {
  const { addSubtitle, addText, addLine, checkPageBreak, margin, pageWidth, setY, y } = helpers;

  const amountHT = parseFloat(data.amount || "0");
  const tva = amountHT * 0.20;
  const totalTTC = amountHT + tva;

  addSubtitle("Destinataire");
  addText(data.recipientName);
  if (data.recipientCompany) addText(data.recipientCompany);
  addText(data.recipientEmail);
  setY(y() + 10);

  if (data.validityDays && !isInvoice) {
    const validUntil = new Date(Date.now() + parseInt(data.validityDays) * 24 * 60 * 60 * 1000);
    addText(`Valide jusqu'au : ${validUntil.toLocaleDateString("fr-FR")}`);
    setY(y() + 5);
  }

  checkPageBreak();
  addLine();
  addSubtitle("Description");
  addText(data.description || "");
  setY(y() + 10);

  // Table
  const tableY = y();
  doc.setFillColor(0, 102, 204);
  doc.rect(margin, tableY, pageWidth - 2 * margin, 10, "F");
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text("Description", margin + 5, tableY + 7);
  doc.text("Montant HT", pageWidth - margin - 5, tableY + 7, { align: "right" });

  setY(tableY + 15);
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "normal");
  doc.text(data.description || "Prestation", margin + 5, y());
  doc.text(`${amountHT.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`, pageWidth - margin - 5, y(), { align: "right" });

  setY(y() + 15);
  addLine();

  doc.setFont("helvetica", "normal");
  doc.text("Total HT", margin + 5, y());
  doc.text(`${amountHT.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`, pageWidth - margin - 5, y(), { align: "right" });
  setY(y() + 6);

  doc.text("TVA (20%)", margin + 5, y());
  doc.text(`${tva.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`, pageWidth - margin - 5, y(), { align: "right" });
  setY(y() + 6);

  doc.setFont("helvetica", "bold");
  doc.text("Total TTC", margin + 5, y());
  doc.text(`${totalTTC.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`, pageWidth - margin - 5, y(), { align: "right" });
  setY(y() + 15);

  if (data.paymentTerms) {
    addSubtitle("Conditions de paiement");
    addText(data.paymentTerms);
  }
}

function generateContractPDF(doc: jsPDF, data: DocumentData, isSupport: boolean, helpers: PDFHelpers) {
  const { addSubtitle, addText, addLine, checkPageBreak, setY, y } = helpers;

  addSubtitle("Entre les soussignés :");
  addText('I.A. Partners, ci-après dénommée "Le Prestataire"');
  setY(y() + 5);

  addSubtitle("Et :");
  addText(`${data.recipientName}${data.recipientCompany ? ` (${data.recipientCompany})` : ""}, ci-après dénommée "Le Client"`);
  setY(y() + 10);

  checkPageBreak();
  addLine();
  addSubtitle("Article 1 - Objet");
  addText("Le présent contrat a pour objet les prestations suivantes :");
  addText(data.serviceDescription || "", 10);
  setY(y() + 5);

  checkPageBreak();
  addLine();
  addSubtitle("Article 2 - Durée");
  addText(`Date de début : ${data.startDate}`);
  if (data.endDate) {
    addText(`Date de fin : ${data.endDate}`);
  } else {
    addText("Durée : Indéterminée");
  }
  setY(y() + 5);

  checkPageBreak();
  addLine();
  addSubtitle("Article 3 - Rémunération");
  const amount = parseFloat(data.amount || "0");
  addText(`Montant HT : ${amount.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`);
  if (data.paymentSchedule) {
    addText(`Échéancier de paiement : ${data.paymentSchedule}`);
  }
}

function generateBPIPDF(doc: jsPDF, data: DocumentData, helpers: PDFHelpers) {
  const { addSubtitle, addText, addLine, checkPageBreak, setY, y } = helpers;

  addSubtitle("1. Identification du projet");
  addText(`Nom du projet : ${data.projectName}`);
  addText(`Porteur du projet : ${data.recipientName}${data.recipientCompany ? ` - ${data.recipientCompany}` : ""}`);
  addText(`Montant demandé : ${parseFloat(data.fundingAmount || "0").toLocaleString("fr-FR")} €`);
  addText(`Durée du projet : ${data.projectDuration}`);
  setY(y() + 10);

  checkPageBreak();
  addLine();
  addSubtitle("2. Description du projet");
  addText(data.projectDescription || "");
  setY(y() + 10);

  checkPageBreak();
  addLine();
  addSubtitle("3. Objectifs");
  addText(data.objectives || "");
  setY(y() + 10);

  checkPageBreak();
  addLine();
  addSubtitle("4. Accompagnement I.A. Partners");
  addText("Ce dossier est préparé avec l'accompagnement de I.A. Partners, expert en solutions d'Intelligence Artificielle pour les entreprises.");
  addText(`Contact : ${data.recipientEmail}`);
}
