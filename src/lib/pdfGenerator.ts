import jsPDF from "jspdf";

// Logo base64 encodé du SVG ia-partners (icône αi)
const logoDataUrl = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIHZpZXdCb3g9IjAgMCAyMjQuODggMjI1IiBoZWlnaHQ9IjMwMCI+PGRlZnM+PGNsaXBQYXRoIGlkPSJhIj48cGF0aCBkPSJNIDAgLjA2IEwgMjI0Ljc2IC4wNiBMIDIyNC43NiAyMjQuOTQgTCAwIDIyNC45NCBaIi8+PC9jbGlwUGF0aD48Y2xpcFBhdGggaWQ9ImIiPjxwYXRoIGQ9Ik0gNi4xNSAxMi40NCBMIDIxOC43NyAxMi40NCBMIDIxOC43NyAyMTIuNTYgTCA2LjE1IDIxMi41NiBaIi8+PC9jbGlwUGF0aD48Y2xpcFBhdGggaWQ9ImMiPjxwYXRoIGQ9Ik0gNTEuMTMgMTIuNDQgTCAxNzMuNzUgMTIuNDQgQyAxOTguNTkgMTIuNDQgMjE4LjczIDMyLjU4IDIxOC43MyA1Ny40MiBMIDIxOC43MyAxNjcuNTggQyAyMTguNzMgMTkyLjQyIDE5OC41OSAyMTIuNTYgMTczLjc1IDIxMi41NiBMIDUxLjEzIDIxMi41NiBDIDI2LjI5IDIxMi41NiA2LjE1IDE5Mi40MiA2LjE1IDE2Ny41OCBMIDYuMTUgNTcuNDIgQyA2LjE1IDMyLjU4IDI2LjI5IDEyLjQ0IDUxLjEzIDEyLjQ0IFoiLz48L2NsaXBQYXRoPjwvZGVmcz48ZyBjbGlwLXBhdGg9InVybCgjYSkiPjxwYXRoIGZpbGw9IiMwMDAiIGQ9Ik0gMCAuMDYgTCAyMjQuODggLjA2IEwgMjI0Ljg4IDIyNC45NCBMIDAIO0yMjQuOTQgWiIvPjwvZz48ZyBjbGlwLXBhdGg9InVybCgjYikiPjxnIGNsaXAtcGF0aD0idXJsKCNjKSI+PHBhdGggc3Ryb2tlLWxpbmVjYXA9ImJ1dHQiIHRyYW5zZm9ybT0ibWF0cml4KC43NSAwIDAgLjc1IDYuMTUgMTIuNDQpIiBmaWxsPSJub25lIiBzdHJva2UtbGluZWpvaW49Im1pdGVyIiBkPSJNIDYwIDAgTCAyMjMuNTggMCBDIDI1Ni43MiAwIDI4My41OCAyNi44NiAyODMuNTggNjAgTCAyODMuNTggMjA2Ljk1IEMgMjgzLjU4IDI0MC4wOSAyNTYuNzIgMjY2Ljk1IDIyMy41OCAyNjYuOTUgTCA2MCAyNjYuOTUgQyAyNi44NiAyNjYuOTUgMCAyNDAuMDkgMCAyMDYuOTUgTCAwIDYwIEMgMCAyNi44NiAyNi44NiAwIDYwIDAgWiIgc3Ryb2tlPSIjMGNjNWRkIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1taXRlcmxpbWl0PSI0Ii8+PC9nPjwvZz48cGF0aCBmaWxsPSIjMGNjNWRkIiBkPSJNIDEzNy43OSA1OC4xNiBMIDE1Ny43MSA1OC4xNiBMIDE0Mi4xNCAxMTIuODMgQyAxNDEuMDcgMTE2LjI3IDEzOS40MyAxMjEuNjggMTM3LjIyIDEyOS4wNiBDIDE0MC4yNSAxNDEuMzUgMTQyLjU1IDE0OC43MyAxNDQuMDIgMTUxLjE4IEMgMTQ2Ljg5IDE1NS42MSAxNTAuNTggMTU3LjgyIDE1NC45MiAxNTcuODIgQyAxNTguMTIgMTU3LjgyIDE2MS4wNyAxNTYuNTEgMTYzLjc3IDE1My44OSBDIDE2Ni40OCAxNTEuMjcgMTY4LjI4IDE0Ny4wOSAxNjkuMTggMTQxLjUyIEwgMTc0LjAyIDE0MS41MiBDIDE3Mi44NyAxNTMuMDcgMTcwLjQ5IDE2MS4wMiAxNjYuNzIgMTY1LjQ1IEMgMTYzLjA0IDE2OS44NyAxNTguNjkgMTcyLjA5IDE1My44NiAxNzIuMDkgQyAxNDkuMjcgMTcyLjA5IDE0NS4xNyAxNzAuMiAxNDEuNCAxNjYuMzUgQyAxMzcuNzEgMTYyLjUgMTM0LjM1IDE1NC4zIDEzMS40IDE0MS42IEMgMTI3Ljg4IDE0OC41NiAxMjQuNDMgMTUzLjgxIDEyMS4wNyAxNTcuNDEgQyAxMTYuMzIgMTYyLjQxIDExMS4yNCAxNjYuMSAxMDUuNjYgMTY4LjQ4IEMgMTAwLjE4IDE3MC45NCA5My44NiAxNzIuMTcgODYuODIgMTcyLjE3IEMgNjkuMTEgMTcyLjE3IDU2LjA4IDE2Ni4yNyA0Ny44IDE1NC41NSBDIDM5LjQ1IDE0Mi43NCAzNS4zNSAxMjkuMzkgMzUuMzUgMTE0LjMgQyAzNS4zNSA5Ni42OCA0MC4yNiA4Mi40MiA1MC4wMiA3MS41MiBDIDU5Ljc3IDYwLjYyIDcxLjI0IDU1LjEzIDg0LjM2IDU1LjEzIEMgOTMuNDUgNTUuMTMgMTAxLjQ4IDU3LjkyIDEwOC40NSA2My40OSBDIDE1LjQyIDY5LjA2IDEyMS43MyA3OS4zOSAxMjcuMzggOTQuNTUgWiBNIDEyMy4yOSAxMDcuNzUgQyAxMTguOTQgOTEuMjcgMTEzLjM3IDc5LjcyIDEwNi41NyA3My4yNCBDIDk5Ljc3IDY2LjY5IDkyLjg4IDYzLjQ5IDg1LjgzIDYzLjQ5IEMgNzcuOTYgNjMuNDkgNzEuNDkgNjcuODQgNjYuMjQgNzYuMzYgQyA2MS4wOCA4NC45NiA1OC40NiA5OC42NSA1OC40NiAxMTcuNSBDIDU4LjQ2IDEyOC42NSA1OS42MSAxMzcuMzQgNjEuODIgMTQzLjczIEMgNjQuMDMgMTUwLjEyIDY3LjQ3IDE1NS4wNCA3MS45OCAxNTguNDggQyA3Ni40OSAxNjEuOTIgODEuMzIgMTYzLjczIDg2LjMyIDE2My43MyBDIDkyLjQ3IDE2My43MyA5OC4xMyAxNjAuODYgMTAzLjI5IDE1NS4yIEMgMTEwLjE3IDE0Ny41IDExNi44MSAxMzEuNjggMTIzLjI5IDEwNy43NSBaIi8+PGcgdHJhbnNmb3JtPSJtYXRyaXgoMSAwIDAgMSAxNjIgNikiPjxnIGZpbGw9IiMwY2M1ZGQiPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDEuMTkgNzYuNDUpIj48cGF0aCBkPSJNIDE1Ljk3IC00NS4zMyBDIDEzLjMgLTQ1LjMzIDExLjk3IC00Ni42MyAxMS45NyAtNDkuMjMgQyAxMS45NyAtNTAuNzMgMTIuMzUgLTUxLjk0IDEzLjEzIC01Mi44NiBDIDEzLjkxIC01My43NyAxNC45NSAtNTQuMjMgMTYuMjUgLTU0LjIzIEMgMTguOTEgLTU0LjIzIDIwLjI1IC01Mi45MyAyMC4yNSAtNTAuMzEgQyAyMC4yNSAtNDguNjkgMTkuODUgLTQ3LjQ1IDE5LjA1IC00Ni41OSBDIDE4LjI0IC00NS43NSAxNy4yMiAtNDUuMzMgMTUuOTcgLTQ1LjMzIFogTSA0LjQyIC0zNS4yIEwgNS4wNSAtMzguMiBMIDE3LjgxIC0zOC4yIEwgMTIuOTggLTE1LjMxIEMgMTIuMjUgLTExLjg5IDExLjg5IC05LjI2IDExLjg5IC03LjQxIEMgMTEuODkgLTUgMTIuNjggLTMuOCAxNC4yNyAtMy44IEMgMTUuNjMgLTMuOCAxNy4zMyAtNC40MSAxOS4zOCAtNS42NCBMIDIwLjY3IC0zLjU1IEMgMTcuMzcgLS43MSAxNC4xNiAuNyAxMS4wMyAuNyBDIDkuMjcgLjcgNy44NCAuMDcgNi43NSAtMS4yIEMgNS42NiAtMi40OCA1LjExIC00LjEgNS4xMSAtNi4wNSBDIDUuMTEgLTguMTggNS42NCAtMTEuOTEgNi43MiAtMTcuMjUgTCA5LjQ3IC0zMC4zNCBDIDkuNjMgLTMxLjEgOS43IC0zMS43MyA5LjcgLTMyLjIyIEMgOS43IC0zNC4yMSA4LjI1IC0zNS4yIDUuMzYgLTM1LjIgWiIvPjwvZz48L2c+PC9nPjwvc3ZnPg==";

interface DocumentData {
  documentType: string;
  recipientName: string;
  recipientEmail: string;
  recipientCompany?: string;
  // NDA specific fields
  recipientLegalForm?: string;
  recipientAddress?: string;
  recipientRepresentative?: string;
  recipientFunction?: string;
  nonSolicitationAmount?: string;
  // Shared fields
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

// Theme colors (matching website)
const COLORS = {
  dark: { r: 10, g: 15, b: 20 },
  cyan: { r: 0, g: 180, b: 180 },
  cyanDark: { r: 0, g: 80, b: 80 },
  gray: { r: 156, g: 163, b: 175 },
  grayDark: { r: 100, g: 100, b: 100 },
  white: { r: 255, g: 255, b: 255 },
  black: { r: 0, g: 0, b: 0 },
};

export function generatePDF(data: DocumentData): void {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - 2 * margin;
  const bottomMargin = 56.7; // 2cm in points (1cm ≈ 28.35 points)
  const footerHeight = bottomMargin;
  const headerHeight = 45;
  let y = headerHeight + 15;

  // Add header to current page
  const addHeader = () => {
    // Dark background header
    doc.setFillColor(COLORS.dark.r, COLORS.dark.g, COLORS.dark.b);
    doc.rect(0, 0, pageWidth, headerHeight, "F");
    
    // Try to add logo
    try {
      doc.addImage(logoDataUrl, "SVG", margin, 8, 30, 30);
    } catch (e) {
      // If logo fails, just use text
    }
    
    // Company name in cyan
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.cyan.r, COLORS.cyan.g, COLORS.cyan.b);
    doc.text("IA-Partners", margin + 35, 22);
    
    // Tagline
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text("Experts en Intelligence Artificielle", margin + 35, 30);
    doc.text("50 avenue des Champs-Élysées, 75008 Paris", margin + 35, 37);
  };

  // Add footer to current page
  const addFooter = (pageNum: number, totalPages: number) => {
    doc.setFontSize(8);
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text(
      `Page ${pageNum} sur ${totalPages} - Document généré le ${new Date().toLocaleDateString("fr-FR")}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: "center" }
    );
    // Footer line
    doc.setDrawColor(COLORS.cyan.r, COLORS.cyan.g, COLORS.cyan.b);
    doc.line(margin, pageHeight - footerHeight, pageWidth - margin, pageHeight - footerHeight);
  };

  // Helper functions
  const addTitle = (text: string, size: number = 16) => {
    doc.setFontSize(size);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.cyan.r, COLORS.cyan.g, COLORS.cyan.b);
    doc.text(text, pageWidth / 2, y, { align: "center" });
    y += size * 0.5;
  };

  const addSubtitle = (text: string) => {
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.cyan.r, COLORS.cyan.g, COLORS.cyan.b);
    doc.text(text, margin, y);
    y += 8;
  };

  const addText = (text: string, indent: number = 0) => {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    const lines = doc.splitTextToSize(text, contentWidth - indent);
    doc.text(lines, margin + indent, y);
    y += lines.length * 5 + 3;
  };

  const addLine = () => {
    doc.setDrawColor(COLORS.cyan.r, COLORS.cyan.g, COLORS.cyan.b);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  const checkPageBreak = (neededSpace: number = 30) => {
    const availableSpace = pageHeight - footerHeight - y;
    if (availableSpace < neededSpace) {
      doc.addPage();
      addHeader();
      y = headerHeight + 15;
    }
  };

  // Add signature block with pre-signed IA-Partners
  const addSignatureBlock = (recipientName: string) => {
    checkPageBreak(70);
    addLine();
    
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text("Signatures", pageWidth / 2, y, { align: "center" });
    y += 8;

    addText(`Fait à Paris, le ${new Date().toLocaleDateString("fr-FR")}`);
    y += 10;

    const signY = y;
    
    // IA-Partners side
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.cyan.r, COLORS.cyan.g, COLORS.cyan.b);
    doc.text("IA-Partners", margin, signY);
    
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text("Nom : Mimouni Rubens", margin, signY + 8);
    doc.text("Fonction : Directeur commercial", margin, signY + 14);
    doc.text("Signature :", margin, signY + 24);
    
    // Pre-signed signature for IA-Partners
    doc.setFont("helvetica", "italic");
    doc.setTextColor(COLORS.cyanDark.r, COLORS.cyanDark.g, COLORS.cyanDark.b);
    doc.setFontSize(12);
    doc.text("Mimouni Rubens", margin + 5, signY + 34);
    doc.setFontSize(9);
    doc.text("Pour IA-Partners", margin + 5, signY + 40);
    
    // Recipient side
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.cyan.r, COLORS.cyan.g, COLORS.cyan.b);
    doc.text("Partie Cocontractante", pageWidth / 2 + 10, signY);
    
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text(`Nom : ${recipientName}`, pageWidth / 2 + 10, signY + 8);
    doc.text("Fonction :", pageWidth / 2 + 10, signY + 14);
    doc.text("Signature :", pageWidth / 2 + 10, signY + 24);
    
    // Signature line for recipient
    doc.setDrawColor(COLORS.grayDark.r, COLORS.grayDark.g, COLORS.grayDark.b);
    doc.line(pageWidth / 2 + 10, signY + 42, pageWidth / 2 + 70, signY + 42);
    
    y = signY + 50;
  };

  // Add first header
  addHeader();

  // Document type title
  const docLabel = documentTypeLabels[data.documentType] || data.documentType;
  addTitle(docLabel.toUpperCase(), 16);
  y += 5;

  // Date aligned right
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
  doc.text(`Date: ${new Date().toLocaleDateString("fr-FR")}`, pageWidth - margin, y, { align: "right" });
  y += 15;

  // Content based on document type
  const helpers: PDFHelpers = {
    addSubtitle,
    addText,
    addLine,
    checkPageBreak,
    margin,
    y: () => y,
    setY: (val: number) => { y = val; },
  };

  switch (data.documentType) {
    case "nda":
      generateNDAPDF(doc, data, { ...helpers, pageWidth });
      break;
    case "quote":
    case "invoice":
      generateQuoteInvoicePDF(doc, data, data.documentType === "invoice", { ...helpers, pageWidth });
      addSignatureBlock(data.recipientName);
      break;
    case "subcontract":
    case "support_contract":
      generateContractPDF(doc, data, data.documentType === "support_contract", { ...helpers, pageWidth });
      addSignatureBlock(data.recipientName);
      break;
    case "bpi_file":
      generateBPIPDF(doc, data, helpers);
      break;
  }

  // Add footers to all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    addFooter(i, pageCount);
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

function generateNDAPDF(doc: jsPDF, data: DocumentData, helpers: PDFHelpers & { pageWidth: number }) {
  const { addSubtitle, addText, addLine, checkPageBreak, setY, y, margin, pageWidth } = helpers;
  const nonSolicitationAmount = data.nonSolicitationAmount || "30000";

  // En-tête IA-Partners
  addSubtitle("IA-Partners");
  addText("50 avenue des Champs-Élysées, 75008 Paris");
  addText("SIREN en cours d'obtention");
  addText("Représentée par Mimouni Rubens, en qualité de Directeur commercial");
  setY(y() + 10);

  // Titre centré
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.cyan.r, COLORS.cyan.g, COLORS.cyan.b);
  doc.text("ACCORD DE CONFIDENTIALITÉ", pageWidth / 2, y(), { align: "center" });
  setY(y() + 12);

  // Parties
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(51, 51, 51);
  doc.text("Entre les soussignés :", margin, y());
  setY(y() + 8);

  addText("1. IA-Partners,");
  addText("Société SAS, située 50 avenue des Champs-Élysées, 75008 Paris, en cours d'immatriculation au RCS de Paris, représentée par Mimouni Rubens, en qualité de Directeur commercial,", 5);
  addText('(ci-après dénommée « la Partie Divulgatrice » ou « IA-Partners »),', 5);
  setY(y() + 5);

  addText(`2. ${data.recipientCompany || data.recipientName},`);
  addText(`${data.recipientLegalForm || "Société"}, dont le siège / domicile est situé ${data.recipientAddress || "[Adresse]"}, représentée par ${data.recipientRepresentative || data.recipientName}, en qualité de ${data.recipientFunction || "[Fonction]"},`, 5);
  addText('(ci-après dénommée « la Partie Réceptrice »),', 5);
  setY(y() + 5);
  addText("Ensemble désignées les Parties.");
  setY(y() + 8);

  // Article 1
  checkPageBreak(50);
  addLine();
  addSubtitle("1. Objet du présent accord");
  addText("Le présent accord a pour objet de définir les conditions dans lesquelles IA-Partners communique des informations confidentielles dans le cadre de :");
  doc.setFont("helvetica", "italic");
  addText(data.projectDescription || "[Finalité de l'accord]", 10);
  doc.setFont("helvetica", "normal");
  addText("Les Parties reconnaissent que cet échange nécessite un niveau élevé de protection et d'engagement.");
  setY(y() + 5);

  // Article 2
  checkPageBreak(60);
  addLine();
  addSubtitle("2. Définition des Informations Confidentielles");
  addText("Sont considérées comme Informations Confidentielles toutes données, quelle qu'en soit la forme (orale, écrite, électronique, visuelle), notamment et sans limitation :");
  addText("• données techniques, algorithmes, modèles IA, prompts, scripts, architectures logicielles ;", 5);
  addText("• documents internes, process métier, roadmaps, schémas, présentations ;", 5);
  addText("• informations commerciales, stratégiques, financières, marketing ;", 5);
  addText("• données relatives aux clients, prospects, partenaires, prix, conditions commerciales ;", 5);
  addText("• identifiants, accès, environnements de test, API keys, tokens ;", 5);
  addText("• informations juridiques, contractuelles, RH ;", 5);
  addText("• toute donnée personnelle au sens du RGPD ;", 5);
  addText("• toute information désignée comme confidentielle par la Partie Divulgatrice.", 5);
  addText("L'ensemble des échanges, y compris oraux, est présumé confidentiel.");
  setY(y() + 5);

  // Article 3
  checkPageBreak(80);
  addLine();
  addSubtitle("3. Obligations de la Partie Réceptrice");
  addText("La Partie Réceptrice s'engage à :");
  setY(y() + 3);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
  addText("3.1. Confidentialité stricte", 5);
  doc.setFont("helvetica", "normal");
  addText("• ne divulguer aucune Information Confidentielle à des tiers, sauf autorisation écrite d'IA-Partners ;", 10);
  addText(`• n'utiliser ces informations qu'aux fins strictes du présent accord : ${data.projectDescription || "[Finalité]"} ;`, 10);
  addText("• ne pas exploiter ces informations pour son propre compte ou celui d'un tiers.", 10);
  setY(y() + 3);

  checkPageBreak(40);
  doc.setFont("helvetica", "bold");
  addText("3.2. Sécurité et protection", 5);
  doc.setFont("helvetica", "normal");
  addText("La Partie Réceptrice mettra en œuvre toutes les mesures techniques et organisationnelles nécessaires, incluant mais non limitées à :", 10);
  addText("• stockage sécurisé, limitation d'accès, chiffrement, mots de passe complexes, systèmes MFA ;", 10);
  addText("• protection physique des documents ;", 10);
  addText("• prévention contre la perte, la fuite ou l'accès non autorisé.", 10);
  setY(y() + 3);

  checkPageBreak(30);
  doc.setFont("helvetica", "bold");
  addText("3.3. Accès limité", 5);
  doc.setFont("helvetica", "normal");
  addText("L'information ne peut être communiquée qu'aux collaborateurs :", 10);
  addText("• strictement nécessaires,", 10);
  addText("• tenus à une obligation équivalente de confidentialité.", 10);
  setY(y() + 3);

  checkPageBreak(40);
  doc.setFont("helvetica", "bold");
  addText("3.4. Prévention des usages dérivés", 5);
  doc.setFont("helvetica", "normal");
  addText("Sont notamment interdits :", 10);
  addText("• l'ingénierie inversée ;", 10);
  addText("• le scraping ;", 10);
  addText("• l'analyse de performance ou de benchmarking non autorisé ;", 10);
  addText("• l'entraînement de modèles IA utilisant les données d'IA-Partners (clause de protection IA).", 10);
  setY(y() + 5);

  // Article 4
  checkPageBreak(50);
  addLine();
  addSubtitle("4. Exceptions");
  addText("Les informations ne sont pas considérées comme confidentielles lorsqu'elles :");
  addText("• sont déjà publiques au moment de leur divulgation ;", 5);
  addText("• deviennent publiques sans violation du présent accord ;", 5);
  addText("• étaient légitimement connues de la Partie Réceptrice avant la divulgation ;", 5);
  addText("• sont obtenues légalement d'un tiers non tenu à une obligation de confidentialité ;", 5);
  addText("• ont été développées indépendamment sans utilisation d'informations confidentielles.", 5);
  addText("La charge de la preuve incombe à la Partie Réceptrice.");
  setY(y() + 5);

  // Article 5
  checkPageBreak(30);
  addLine();
  addSubtitle("5. Durée de l'obligation de confidentialité");
  addText("La présente obligation :");
  addText("• commence à la date de signature ;", 5);
  addText("• demeure en vigueur pendant 10 ans après la fin de la relation ou des échanges entre les Parties.", 5);
  addText("Les données qualifiées de secrets d'affaires sont protégées sans limite de durée.");
  setY(y() + 5);

  // Article 6
  checkPageBreak(30);
  addLine();
  addSubtitle("6. Propriété intellectuelle");
  addText("La divulgation d'Informations Confidentielles :");
  addText("• ne transfère aucun droit de propriété intellectuelle,", 5);
  addText("• n'accorde aucune licence,", 5);
  addText("• n'autorise aucune reproduction, adaptation, diffusion ou création dérivée.", 5);
  addText("Tous les droits restent intégralement la propriété d'IA-Partners.");
  setY(y() + 5);

  // Article 7
  checkPageBreak(40);
  addLine();
  addSubtitle("7. Données personnelles – RGPD");
  addText("Si des données personnelles sont transmises :");
  addText("La Partie Réceptrice s'engage à :");
  addText("• respecter le RGPD et la loi Informatique & Libertés ;", 5);
  addText("• traiter les données uniquement dans le cadre strict de l'objectif du NDA ;", 5);
  addText("• garantir la sécurité et la confidentialité ;", 5);
  addText("• supprimer les données sur simple demande de la Partie Divulgatrice.", 5);
  addText("Aucune sous-traitance de données personnelles n'est autorisée sans accord écrit.");
  setY(y() + 5);

  // Article 8
  checkPageBreak(30);
  addLine();
  addSubtitle("8. Non-sollicitation");
  addText("Pendant la durée du présent accord et 12 mois après, la Partie Réceptrice s'interdit de :");
  addText("• solliciter, débaucher ou tenter de recruter tout salarié, consultant ou partenaire d'IA-Partners.", 5);
  doc.setFont("helvetica", "bold");
  addText(`Indemnité forfaitaire en cas de violation : ${parseFloat(nonSolicitationAmount).toLocaleString("fr-FR")} €.`);
  doc.setFont("helvetica", "normal");
  setY(y() + 5);

  // Article 9
  checkPageBreak(30);
  addLine();
  addSubtitle("9. Restitution et destruction des informations");
  addText("À première demande écrite d'IA-Partners et en tout état de cause à la fin de la relation, la Partie Réceptrice devra :");
  addText("• restituer tous documents, supports, fichiers, copies ;", 5);
  addText("• supprimer toutes données numériques (serveurs, emails, backups, clouds) ;", 5);
  addText("• fournir une attestation écrite de destruction.", 5);
  setY(y() + 5);

  // Article 10
  checkPageBreak(30);
  addLine();
  addSubtitle("10. Responsabilité");
  addText("La Partie Réceptrice assume toute conséquence résultant d'une violation du présent accord, notamment :");
  addText("• pertes financières,", 5);
  addText("• atteinte à l'image,", 5);
  addText("• fuite de données,", 5);
  addText("• divulgation de secrets d'affaires.", 5);
  addText("IA-Partners peut réclamer réparation intégrale.");
  setY(y() + 5);

  // Article 11
  checkPageBreak(25);
  addLine();
  addSubtitle("11. Audit et vérification");
  addText("IA-Partners se réserve le droit :");
  addText("• de demander toute information permettant de vérifier le respect du NDA ;", 5);
  addText("• d'exiger des mesures correctives immédiates en cas de risque.", 5);
  setY(y() + 5);

  // Article 12
  checkPageBreak(25);
  addLine();
  addSubtitle("12. Résiliation");
  addText("Le présent accord peut être résilié unilatéralement par IA-Partners en cas de manquement grave.");
  addText("Les obligations de confidentialité survivent à la résiliation.");
  setY(y() + 5);

  // Article 13
  checkPageBreak(25);
  addLine();
  addSubtitle("13. Droit applicable – Tribunal compétent");
  addText("Le présent accord est soumis au droit français.");
  addText("Tout litige sera porté devant les tribunaux compétents de Paris.");
  setY(y() + 5);

  // Article 14
  checkPageBreak(25);
  addLine();
  addSubtitle("14. Intégralité de l'accord");
  addText("Le présent accord constitue l'intégralité de l'entente entre les Parties et remplace tout document antérieur portant sur le même objet.");
  setY(y() + 15);

  // Signatures
  checkPageBreak(70);
  addLine();
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
  doc.text("Signatures", pageWidth / 2, y(), { align: "center" });
  setY(y() + 8);

  addText(`Fait à Paris, le ${new Date().toLocaleDateString("fr-FR")}`);
  setY(y() + 10);

  // Bloc signatures côte à côte
  const signY = y();
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.cyan.r, COLORS.cyan.g, COLORS.cyan.b);
  doc.text("IA-Partners", margin, signY);
  doc.text("Partie Réceptrice", pageWidth / 2 + 10, signY);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
  doc.text("Nom : Mimouni Rubens", margin, signY + 8);
  doc.text(`Nom : ${data.recipientRepresentative || data.recipientName}`, pageWidth / 2 + 10, signY + 8);

  doc.text("Fonction : Directeur commercial", margin, signY + 14);
  doc.text(`Fonction : ${data.recipientFunction || ""}`, pageWidth / 2 + 10, signY + 14);

  doc.text("Signature :", margin, signY + 24);
  doc.text("Signature :", pageWidth / 2 + 10, signY + 24);

  // Signature pré-remplie pour IA-Partners
  doc.setFont("helvetica", "italic");
  doc.setTextColor(COLORS.cyanDark.r, COLORS.cyanDark.g, COLORS.cyanDark.b);
  doc.setFontSize(12);
  doc.text("Mimouni Rubens", margin + 5, signY + 34);
  doc.setFontSize(9);
  doc.text("Pour IA-Partners", margin + 5, signY + 40);
  
  // Ligne de signature pour la partie réceptrice uniquement
  doc.setDrawColor(COLORS.grayDark.r, COLORS.grayDark.g, COLORS.grayDark.b);
  doc.line(pageWidth / 2 + 10, signY + 42, pageWidth / 2 + 70, signY + 42);
}

function generateQuoteInvoicePDF(doc: jsPDF, data: DocumentData, isInvoice: boolean, helpers: PDFHelpers & { pageWidth: number }) {
  const { addSubtitle, addText, addLine, checkPageBreak, margin, pageWidth, setY, y } = helpers;

  const amountHT = parseFloat(data.amount || "0");
  const tva = amountHT * 0.20;
  const totalTTC = amountHT + tva;

  // Émetteur
  addSubtitle("Émetteur");
  addText("IA-Partners");
  addText("50 avenue des Champs-Élysées, 75008 Paris");
  addText("SIREN en cours d'obtention");
  setY(y() + 10);

  // Destinataire
  addSubtitle("Destinataire");
  addText(data.recipientName);
  if (data.recipientCompany) addText(data.recipientCompany);
  addText(data.recipientEmail);
  setY(y() + 10);

  // Numéro et date
  const docNumber = `${isInvoice ? "FAC" : "DEV"}-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
  addText(`Référence : ${docNumber}`);
  
  if (data.validityDays && !isInvoice) {
    const validUntil = new Date(Date.now() + parseInt(data.validityDays) * 24 * 60 * 60 * 1000);
    addText(`Valide jusqu'au : ${validUntil.toLocaleDateString("fr-FR")}`);
  }
  setY(y() + 10);

  checkPageBreak(60);
  addLine();
  addSubtitle("Description des prestations");
  addText(data.description || "");
  setY(y() + 10);

  // Table
  checkPageBreak(50);
  const tableY = y();
  doc.setFillColor(COLORS.dark.r, COLORS.dark.g, COLORS.dark.b);
  doc.rect(margin, tableY, pageWidth - 2 * margin, 10, "F");
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.cyan.r, COLORS.cyan.g, COLORS.cyan.b);
  doc.text("Description", margin + 5, tableY + 7);
  doc.text("Montant HT", pageWidth - margin - 5, tableY + 7, { align: "right" });

  setY(tableY + 15);
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
  doc.setFont("helvetica", "normal");
  const descLines = doc.splitTextToSize(data.description || "Prestation", pageWidth - 2 * margin - 60);
  doc.text(descLines, margin + 5, y());
  doc.text(`${amountHT.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`, pageWidth - margin - 5, y(), { align: "right" });

  setY(y() + descLines.length * 5 + 10);
  addLine();

  // Totaux
  doc.setFont("helvetica", "normal");
  doc.text("Total HT", margin + 5, y());
  doc.text(`${amountHT.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`, pageWidth - margin - 5, y(), { align: "right" });
  setY(y() + 6);

  doc.text("TVA (20%)", margin + 5, y());
  doc.text(`${tva.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`, pageWidth - margin - 5, y(), { align: "right" });
  setY(y() + 6);

  doc.setFillColor(240, 240, 240);
  doc.rect(margin, y() - 2, pageWidth - 2 * margin, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.text("Total TTC", margin + 5, y() + 5);
  doc.text(`${totalTTC.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`, pageWidth - margin - 5, y() + 5, { align: "right" });
  setY(y() + 20);

  if (data.paymentTerms) {
    checkPageBreak(30);
    addLine();
    addSubtitle("Conditions de paiement");
    addText(data.paymentTerms);
  }

  // Mentions légales
  setY(y() + 10);
  checkPageBreak(30);
  doc.setFontSize(8);
  doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
  doc.text("En cas de retard de paiement, une pénalité de 3 fois le taux d'intérêt légal sera appliquée.", margin, y());
  setY(y() + 4);
  doc.text("Indemnité forfaitaire pour frais de recouvrement : 40€ (art. L441-6 du Code de commerce).", margin, y());
}

function generateContractPDF(doc: jsPDF, data: DocumentData, isSupport: boolean, helpers: PDFHelpers & { pageWidth: number }) {
  const { addSubtitle, addText, addLine, checkPageBreak, margin, pageWidth, setY, y } = helpers;

  const contractType = isSupport ? "CONTRAT D'ACCOMPAGNEMENT" : "CONTRAT DE SOUS-TRAITANCE";
  
  // Titre
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.cyan.r, COLORS.cyan.g, COLORS.cyan.b);
  doc.text(contractType, pageWidth / 2, y(), { align: "center" });
  setY(y() + 15);

  // Parties
  addSubtitle("Entre les soussignés :");
  setY(y() + 3);
  
  addText("1. IA-Partners,");
  addText("Société SAS, située 50 avenue des Champs-Élysées, 75008 Paris, en cours d'immatriculation au RCS de Paris, représentée par Mimouni Rubens, en qualité de Directeur commercial,", 5);
  addText('(ci-après dénommée « Le Prestataire »),', 5);
  setY(y() + 5);

  addText(`2. ${data.recipientCompany || data.recipientName},`);
  if (data.recipientCompany) {
    addText(`Représentée par ${data.recipientName},`, 5);
  }
  addText('(ci-après dénommée « Le Client »),', 5);
  setY(y() + 10);

  // Article 1 - Objet
  checkPageBreak(40);
  addLine();
  addSubtitle("Article 1 - Objet");
  addText("Le présent contrat a pour objet les prestations suivantes :");
  addText(data.serviceDescription || "", 10);
  setY(y() + 5);

  // Article 2 - Durée
  checkPageBreak(30);
  addLine();
  addSubtitle("Article 2 - Durée");
  addText(`Date de début : ${data.startDate ? new Date(data.startDate).toLocaleDateString("fr-FR") : "[À définir]"}`);
  if (data.endDate) {
    addText(`Date de fin : ${new Date(data.endDate).toLocaleDateString("fr-FR")}`);
  } else {
    addText("Durée : Indéterminée, résiliable avec un préavis de 30 jours");
  }
  setY(y() + 5);

  // Article 3 - Rémunération
  checkPageBreak(40);
  addLine();
  addSubtitle("Article 3 - Rémunération");
  const amount = parseFloat(data.amount || "0");
  const tva = amount * 0.20;
  const ttc = amount + tva;
  addText(`Montant HT : ${amount.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`);
  addText(`TVA (20%) : ${tva.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`);
  doc.setFont("helvetica", "bold");
  addText(`Montant TTC : ${ttc.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`);
  doc.setFont("helvetica", "normal");
  if (data.paymentSchedule) {
    addText(`Échéancier de paiement : ${data.paymentSchedule}`);
  }
  setY(y() + 5);

  // Article 4 - Obligations
  checkPageBreak(50);
  addLine();
  addSubtitle("Article 4 - Obligations du Prestataire");
  addText("Le Prestataire s'engage à :");
  addText("• Exécuter les prestations avec diligence et professionnalisme ;", 5);
  addText("• Respecter les délais convenus ;", 5);
  addText("• Informer le Client de tout obstacle rencontré ;", 5);
  addText("• Garantir la confidentialité des informations transmises.", 5);
  setY(y() + 5);

  // Article 5 - Confidentialité
  checkPageBreak(30);
  addLine();
  addSubtitle("Article 5 - Confidentialité");
  addText("Les Parties s'engagent à maintenir strictement confidentielles toutes les informations échangées dans le cadre du présent contrat, conformément aux dispositions d'un éventuel accord de confidentialité signé entre les Parties.");
  setY(y() + 5);

  // Article 6 - Résiliation
  checkPageBreak(30);
  addLine();
  addSubtitle("Article 6 - Résiliation");
  addText("Le présent contrat peut être résilié par l'une ou l'autre des Parties moyennant un préavis de 30 jours notifié par écrit. En cas de manquement grave d'une Partie à ses obligations, l'autre Partie pourra résilier le contrat sans préavis.");
  setY(y() + 5);

  // Article 7 - Droit applicable
  checkPageBreak(25);
  addLine();
  addSubtitle("Article 7 - Droit applicable");
  addText("Le présent contrat est soumis au droit français. Tout litige sera porté devant les tribunaux compétents de Paris.");
}

function generateBPIPDF(doc: jsPDF, data: DocumentData, helpers: PDFHelpers) {
  const { addSubtitle, addText, addLine, checkPageBreak, setY, y } = helpers;

  // Introduction
  addText("Ce dossier est préparé dans le cadre d'une demande de financement auprès de BPI France, avec l'accompagnement d'IA-Partners.");
  setY(y() + 10);

  // Section 1
  checkPageBreak(50);
  addLine();
  addSubtitle("1. Identification du projet");
  addText(`Nom du projet : ${data.projectName || "[À définir]"}`);
  addText(`Porteur du projet : ${data.recipientName}${data.recipientCompany ? ` - ${data.recipientCompany}` : ""}`);
  addText(`Montant du financement demandé : ${parseFloat(data.fundingAmount || "0").toLocaleString("fr-FR")} €`);
  addText(`Durée prévisionnelle du projet : ${data.projectDuration || "[À définir]"}`);
  setY(y() + 10);

  // Section 2
  checkPageBreak(50);
  addLine();
  addSubtitle("2. Description du projet");
  addText(data.projectDescription || "[Description détaillée du projet à compléter]");
  setY(y() + 10);

  // Section 3
  checkPageBreak(50);
  addLine();
  addSubtitle("3. Objectifs");
  addText(data.objectives || "[Objectifs du projet à compléter]");
  setY(y() + 10);

  // Section 4
  checkPageBreak(40);
  addLine();
  addSubtitle("4. Accompagnement IA-Partners");
  addText("Ce dossier est préparé avec l'accompagnement de IA-Partners, expert en solutions d'Intelligence Artificielle pour les entreprises.");
  addText("Nos services d'accompagnement comprennent :");
  addText("• Analyse de l'éligibilité au financement BPI ;", 5);
  addText("• Rédaction et structuration du dossier ;", 5);
  addText("• Définition de la stratégie IA adaptée au projet ;", 5);
  addText("• Support technique et méthodologique.", 5);
  setY(y() + 10);

  // Contact
  checkPageBreak(30);
  addLine();
  addSubtitle("5. Contact");
  addText("IA-Partners");
  addText("50 avenue des Champs-Élysées, 75008 Paris");
  addText("Représenté par : Mimouni Rubens, Directeur commercial");
  addText(`Contact porteur de projet : ${data.recipientEmail}`);
}
