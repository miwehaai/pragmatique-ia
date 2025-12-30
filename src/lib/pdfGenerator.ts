import jsPDF from "jspdf";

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
    doc.setTextColor(0, 180, 180); // Cyan color matching website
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
    doc.setDrawColor(0, 180, 180); // Cyan color matching website
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  const checkPageBreak = (neededSpace: number = 30) => {
    if (y > 270 - neededSpace) {
      doc.addPage();
      y = 20;
    }
  };

  // Header - Dark background with cyan text (matching website)
  doc.setFillColor(10, 15, 20); // Dark background
  doc.rect(0, 0, pageWidth, 40, "F");
  
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 180, 180); // Cyan color
  doc.text("IA-Partners", pageWidth / 2, 18, { align: "center" });
  
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(156, 163, 175); // Muted gray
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
  const { addSubtitle, addText, addLine, checkPageBreak, setY, y, margin } = helpers;
  const pageWidth = doc.internal.pageSize.getWidth();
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
  doc.setTextColor(0, 180, 180);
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
  addText("3.1. Confidentialité stricte", 5);
  doc.setFont("helvetica", "normal");
  addText("• ne divulguer aucune Information Confidentielle à des tiers, sauf autorisation écrite d'IA-Partners ;", 10);
  addText(`• n'utiliser ces informations qu'aux fins strictes du présent accord : ${data.projectDescription || "[Finalité]"} ;`, 10);
  addText("• ne pas exploiter ces informations pour son propre compte ou celui d'un tiers.", 10);
  setY(y() + 3);

  doc.setFont("helvetica", "bold");
  addText("3.2. Sécurité et protection", 5);
  doc.setFont("helvetica", "normal");
  addText("La Partie Réceptrice mettra en œuvre toutes les mesures techniques et organisationnelles nécessaires, incluant mais non limitées à :", 10);
  addText("• stockage sécurisé, limitation d'accès, chiffrement, mots de passe complexes, systèmes MFA ;", 10);
  addText("• protection physique des documents ;", 10);
  addText("• prévention contre la perte, la fuite ou l'accès non autorisé.", 10);
  setY(y() + 3);

  doc.setFont("helvetica", "bold");
  addText("3.3. Accès limité", 5);
  doc.setFont("helvetica", "normal");
  addText("L'information ne peut être communiquée qu'aux collaborateurs :", 10);
  addText("• strictement nécessaires,", 10);
  addText("• tenus à une obligation équivalente de confidentialité.", 10);
  setY(y() + 3);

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
  addText(`Indemnité forfaitaire en cas de violation : ${parseFloat(nonSolicitationAmount).toLocaleString("fr-FR")} €.`);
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
  checkPageBreak(20);
  addLine();
  addSubtitle("11. Audit et vérification");
  addText("IA-Partners se réserve le droit :");
  addText("• de demander toute information permettant de vérifier le respect du NDA ;", 5);
  addText("• d'exiger des mesures correctives immédiates en cas de risque.", 5);
  setY(y() + 5);

  // Article 12
  checkPageBreak(20);
  addLine();
  addSubtitle("12. Résiliation");
  addText("Le présent accord peut être résilié unilatéralement par IA-Partners en cas de manquement grave.");
  addText("Les obligations de confidentialité survivent à la résiliation.");
  setY(y() + 5);

  // Article 13
  checkPageBreak(20);
  addLine();
  addSubtitle("13. Droit applicable – Tribunal compétent");
  addText("Le présent accord est soumis au droit français.");
  addText("Tout litige sera porté devant les tribunaux compétents de Paris.");
  setY(y() + 5);

  // Article 14
  checkPageBreak(20);
  addLine();
  addSubtitle("14. Intégralité de l'accord");
  addText("Le présent accord constitue l'intégralité de l'entente entre les Parties et remplace tout document antérieur portant sur le même objet.");
  setY(y() + 15);

  // Signatures
  checkPageBreak(60);
  addLine();
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Signature", pageWidth / 2, y(), { align: "center" });
  setY(y() + 8);

  addText(`Fait à Paris, le ${new Date().toLocaleDateString("fr-FR")}`);
  setY(y() + 15);

  // Bloc signatures côte à côte
  const signY = y();
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 180, 180);
  doc.text("IA-Partners", margin, signY);
  doc.text("Partie Réceptrice", pageWidth / 2 + 10, signY);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  doc.text("Nom : Mimouni Rubens", margin, signY + 8);
  doc.text(`Nom : ${data.recipientRepresentative || data.recipientName}`, pageWidth / 2 + 10, signY + 8);

  doc.text("Signature :", margin, signY + 20);
  doc.text("Signature :", pageWidth / 2 + 10, signY + 20);

  // Signature pré-remplie pour IA-Partners
  doc.setFont("helvetica", "italic");
  doc.setTextColor(0, 80, 80);
  doc.text("Mimouni Rubens", margin + 5, signY + 30);
  doc.text("Directeur commercial", margin + 5, signY + 36);
  
  // Ligne de signature pour la partie réceptrice uniquement
  doc.setDrawColor(100, 100, 100);
  doc.line(pageWidth / 2 + 10, signY + 35, pageWidth / 2 + 70, signY + 35);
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
