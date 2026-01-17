import jsPDF from "jspdf";
import { 
  PDFTemplate, 
  TemplateStyles, 
  TemplateConfig,
  hexToRgb,
  mapFontFamily,
  getBlockContent,
  isBlockVisible,
  buildVariableContext,
  VariableContext
} from "./pdfTemplateService";

export interface QuoteLineItem {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  selected?: boolean;
  etapeId?: string;
  etapeLibelle?: string;
}

export interface AideItem {
  id: string;
  aideId: string;
  aideNom?: string;
  montant: number;
  verseeA: "client" | "prestataire";
  etapeIds?: string[];
  etapeLabels?: string[];
}

export interface QuotePreviewData {
  documentType: "quote" | "invoice" | "deposit_invoice";
  recipientName: string;
  recipientEmail: string;
  recipientCompany?: string;
  documentNumber?: string;
  lineItems: QuoteLineItem[];
  subtotalHT: number;
  vatRate: number;
  vatAmount: number;
  totalTTC: number;
  validityDays?: number;
  paymentTerms?: string;
  notes?: string;
  // Deposit invoice specific fields
  depositHT?: number;
  depositTVA?: number;
  depositTTC?: number;
  depositPercentage?: number;
  sourceQuoteNumber?: string;
  // Aides & Subventions
  aides?: AideItem[];
  // Template integration
  template?: PDFTemplate | null;
  // Discount fields
  discountType?: "percentage" | "amount";
  discountValue?: number;
  discountAmount?: number;
  subtotalAfterDiscount?: number;
}

// Logo base64 encodé
const logoDataUrl = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIHZpZXdCb3g9IjAgMCAyMjQuODggMjI1IiBoZWlnaHQ9IjMwMCI+PGRlZnM+PGNsaXBQYXRoIGlkPSJhIj48cGF0aCBkPSJNIDAgLjA2IEwgMjI0Ljc2IC4wNiBMIDIyNC43NiAyMjQuOTQgTCAwIDIyNC45NCBaIi8+PC9jbGlwUGF0aD48Y2xpcFBhdGggaWQ9ImIiPjxwYXRoIGQ9Ik0gNi4xNSAxMi40NCBMIDIxOC43NyAxMi40NCBMIDIxOC43NyAyMTIuNTYgTCA2LjE1IDIxMi41NiBaIi8+PC9jbGlwUGF0aD48Y2xpcFBhdGggaWQ9ImMiPjxwYXRoIGQ9Ik0gNTEuMTMgMTIuNDQgTCAxNzMuNzUgMTIuNDQgQyAxOTguNTkgMTIuNDQgMjE4LjczIDMyLjU4IDIxOC43MyA1Ny40MiBMIDIxOC43MyAxNjcuNTggQyAyMTguNzMgMTkyLjQyIDE5OC41OSAyMTIuNTYgMTczLjc1IDIxMi41NiBMIDUxLjEzIDIxMi41NiBDIDI2LjI5IDIxMi41NiA2LjE1IDE5Mi40MiA2LjE1IDE2Ny41OCBMIDYuMTUgNTcuNDIgQyA2LjE1IDMyLjU4IDI2LjI5IDEyLjQ0IDUxLjEzIDEyLjQ0IFoiLz48L2NsaXBQYXRoPjwvZGVmcz48ZyBjbGlwLXBhdGg9InVybCgjYSkiPjxwYXRoIGZpbGw9IiMwMDAiIGQ9Ik0gMCAuMDYgTCAyMjQuODggLjA2IEwgMjI0Ljg4IDIyNC45NCBMIDAIO0yMjQuOTQgWiIvPjwvZz48ZyBjbGlwLXBhdGg9InVybCgjYikiPjxnIGNsaXAtcGF0aD0idXJsKCNjKSI+PHBhdGggc3Ryb2tlLWxpbmVjYXA9ImJ1dHQiIHRyYW5zZm9ybT0ibWF0cml4KC43NSAwIDAgLjc1IDYuMTUgMTIuNDQpIiBmaWxsPSJub25lIiBzdHJva2UtbGluZWpvaW49Im1pdGVyIiBkPSJNIDYwIDAgTCAyMjMuNTggMCBDIDI1Ni43MiAwIDI4My41OCAyNi44NiAyODMuNTggNjAgTCAyODMuNTggMjA2Ljk1IEMgMjgzLjU4IDI0MC4wOSAyNTYuNzIgMjY2Ljk1IDIyMy41OCAyNjYuOTUgTCA2MCAyNjYuOTUgQyAyNi44NiAyNjYuOTUgMCAyNDAuMDkgMCAyMDYuOTUgTCAwIDYwIEMgMCAyNi44NiAyNi44NiAwIDYwIDAgWiIgc3Ryb2tlPSIjMGNjNWRkIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1taXRlcmxpbWl0PSI0Ii8+PC9nPjwvZz48cGF0aCBmaWxsPSIjMGNjNWRkIiBkPSJNIDEzNy43OSA1OC4xNiBMIDE1Ny43MSA1OC4xNiBMIDE0Mi4xNCAxMTIuODMgQyAxNDEuMDcgMTE2LjI3IDEzOS40MyAxMjEuNjggMTM3LjIyIDEyOS4wNiBDIDE0MC4yNSAxNDEuMzUgMTQyLjU1IDE0OC43MyAxNDQuMDIgMTUxLjE4IEMgMTQ2Ljg5IDE1NS42MSAxNTAuNTggMTU3LjgyIDE1NC45MiAxNTcuODIgQyAxNTguMTIgMTU3LjgyIDE2MS4wNyAxNTYuNTEgMTYzLjc3IDE1My44OSBDIDE2Ni40OCAxNTEuMjcgMTY4LjI4IDE0Ny4wOSAxNjkuMTggMTQxLjUyIEwgMTc0LjAyIDE0MS41MiBDIDE3Mi44NyAxNTMuMDcgMTcwLjQ5IDE2MS4wMiAxNjYuNzIgMTY1LjQ1IEMgMTYzLjA0IDE2OS44NyAxNTguNjkgMTcyLjA5IDE1My44NiAxNzIuMDkgQyAxNDkuMjcgMTcyLjA5IDE0NS4xNyAxNzAuMiAxNDEuNCAxNjYuMzUgQyAxMzcuNzEgMTYyLjUgMTM0LjM1IDE1NC4zIDEzMS40IDE0MS42IEMgMTI3Ljg4IDE0OC41NiAxMjQuNDMgMTUzLjgxIDEyMS4wNyAxNTcuNDEgQyAxMTYuMzIgMTYyLjQxIDExMS4yNCAxNjYuMSAxMDUuNjYgMTY4LjQ4IEMgMTAwLjE4IDE3MC45NCA5My44NiAxNzIuMTcgODYuODIgMTcyLjE3IEMgNjkuMTEgMTcyLjE3IDU2LjA4IDE2Ni4yNyA0Ny44IDE1NC41NSBDIDM5LjQ1IDE0Mi43NCAzNS4zNSAxMjkuMzkgMzUuMzUgMTE0LjMgQyAzNS4zNSA5Ni42OCA0MC4yNiA4Mi40MiA1MC4wMiA3MS41MiBDIDU5Ljc3IDYwLjYyIDcxLjI0IDU1LjEzIDg0LjM2IDU1LjEzIEMgOTMuNDUgNTUuMTMgMTAxLjQ4IDU3LjkyIDEwOC40NSA2My40OSBDIDE1LjQyIDY5LjA2IDEyMS43MyA3OS4zOSAxMjcuMzggOTQuNTUgWiBNIDEyMy4yOSAxMDcuNzUgQyAxMTguOTQgOTEuMjcgMTEzLjM3IDc5LjcyIDEwNi41NyA3My4yNCBDIDk5Ljc3IDY2LjY5IDkyLjg4IDYzLjQ5IDg1LjgzIDYzLjQ5IEMgNzcuOTYgNjMuNDkgNzEuNDkgNjcuODQgNjYuMjQgNzYuMzYgQyA2MS4wOCA4NC45NiA1OC40NiA5OC42NSA1OC40NiAxMTcuNSBDIDU4LjQ2IDEyOC42NSA1OS42MSAxMzcuMzQgNjEuODIgMTQzLjczIEMgNjQuMDMgMTUwLjEyIDY3LjQ3IDE1NS4wNCA3MS45OCAxNTguNDggQyA3Ni40OSAxNjEuOTIgODEuMzIgMTYzLjczIDg2LjMyIDE2My43MyBDIDkyLjQ3IDE2My43MyA5OC4xMyAxNjAuODYgMTAzLjI5IDE1NS4yIEMgMTEwLjE3IDE0Ny41IDExNi44MSAxMzEuNjggMTIzLjI5IDEwNy43NSBaIi8+PGcgdHJhbnNmb3JtPSJtYXRyaXgoMSAwIDAgMSAxNjIgNikiPjxnIGZpbGw9IiMwY2M1ZGQiPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDEuMTkgNzYuNDUpIj48cGF0aCBkPSJNIDE1Ljk3IC00NS4zMyBDIDEzLjMgLTQ1LjMzIDExLjk3IC00Ni42MyAxMS45NyAtNDkuMjMgQyAxMS45NyAtNTAuNzMgMTIuMzUgLTUxLjk0IDEzLjEzIC01Mi44NiBDIDEzLjkxIC01My43NyAxNC45NSAtNTQuMjMgMTYuMjUgLTU0LjIzIEMgMTguOTEgLTU0LjIzIDIwLjI1IC01Mi45MyAyMC4yNSAtNTAuMzEgQyAyMC4yNSAtNDguNjkgMTkuODUgLTQ3LjQ1IDE5LjA1IC00Ni41OSBDIDE4LjI0IC00NS43NSAxNy4yMiAtNDUuMzMgMTUuOTcgLTQ1LjMzIFogTSA0LjQyIC0zNS4yIEwgNS4wNSAtMzguMiBMIDE3LjgxIC0zOC4yIEwgMTIuOTggLTE1LjMxIEMgMTIuMjUgLTExLjg5IDExLjg5IC05LjI2IDExLjg5IC03LjQxIEMgMTEuODkgLTUgMTIuNjggLTMuOCAxNC4yNyAtMy44IEMgMTUuNjMgLTMuOCAxNy4zMyAtNC40MSAxOS4zOCAtNS42NCBMIDIwLjY3IC0zLjU1IEMgMTcuMzcgLS43MSAxNC4xNiAuNyAxMS4wMyAuNyBDIDkuMjcgLjcgNy44NCAuMDcgNi43NSAtMS4yIEMgNS42NiAtMi40OCA1LjExIC00LjEgNS4xMSAtNi4wNSBDIDUuMTEgLTguMTggNS42NCAtMTEuOTEgNi43MiAtMTcuMjUgTCA5LjQ3IC0zMC4zNCBDIDkuNjMgLTMxLjEgOS43IC0zMS43MyA5LjcgLTMyLjIyIEMgOS43IC0zNC4yMSA4LjI1IC0zNS4yIDUuMzYgLTM1LjIgWiIvPjwvZz48L2c+PC9nPjwvc3ZnPg==";

// Build colors from template or use defaults
function getColors(template?: PDFTemplate | null) {
  if (template?.styles_globaux) {
    const styles = template.styles_globaux;
    return {
      primary: hexToRgb(styles.primaryColor),
      primaryDark: hexToRgb(styles.secondaryColor),
      dark: { r: 15, g: 20, b: 25 },
      black: { r: 0, g: 0, b: 0 },
      white: { r: 255, g: 255, b: 255 },
      gray: { r: 120, g: 120, b: 120 },
      grayLight: { r: 245, g: 245, b: 245 },
      grayMedium: { r: 200, g: 200, b: 200 },
    };
  }
  
  return {
    primary: { r: 12, g: 197, b: 221 },
    primaryDark: { r: 8, g: 140, b: 157 },
    dark: { r: 15, g: 20, b: 25 },
    black: { r: 0, g: 0, b: 0 },
    white: { r: 255, g: 255, b: 255 },
    gray: { r: 120, g: 120, b: 120 },
    grayLight: { r: 245, g: 245, b: 245 },
    grayMedium: { r: 200, g: 200, b: 200 },
  };
}

// Get design settings from template
function getDesign(template?: PDFTemplate | null) {
  const baseDesign = {
    headerHeight: 55,
    footerHeight: 35,
    margin: 20,
    tableHeaderHeight: 14,
    tableRowHeight: 12,
  };
  
  if (template?.styles_globaux) {
    return {
      ...baseDesign,
      fontSize: template.styles_globaux.fontSize,
      headerFontSize: template.styles_globaux.headerFontSize,
      titleFontSize: template.styles_globaux.titleFontSize,
      fontFamily: mapFontFamily(template.styles_globaux.fontFamily),
    };
  }
  
  return {
    ...baseDesign,
    fontSize: 10,
    headerFontSize: 24,
    titleFontSize: 14,
    fontFamily: "helvetica",
  };
}

const documentTypeLabels: Record<string, string> = {
  quote: "Devis",
  invoice: "Facture",
  deposit_invoice: "Facture d'acompte",
};

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(value);
};

export function generateQuotePreviewPDF(data: QuotePreviewData): jsPDF {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  
  // Get colors and design from template or use defaults
  const COLORS = getColors(data.template);
  const DESIGN = getDesign(data.template);
  
  const margin = DESIGN.margin;
  const contentWidth = pageWidth - 2 * margin;
  let y = DESIGN.headerHeight + 20;

  const docRef = data.documentNumber || `${data.documentType === "quote" ? "DEV" : "FAC"}-${new Date().getFullYear()}-XXXXXX`;

  // ==================== HEADER ====================
  const addHeader = () => {
    doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.rect(0, 0, pageWidth, 4, "F");
    
    doc.setFillColor(COLORS.dark.r, COLORS.dark.g, COLORS.dark.b);
    doc.rect(0, 4, pageWidth, DESIGN.headerHeight - 4, "F");
    
    try {
      doc.addImage(logoDataUrl, "SVG", margin, 10, 28, 28);
    } catch {
      doc.setFontSize(20);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
      doc.text("αi", margin + 8, 28);
    }
    
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.text("IA-Partners", margin + 35, 22);
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b);
    doc.text("L'IA au service de votre performance", margin + 35, 30);
    
    doc.setFontSize(7);
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text("50 avenue des Champs-Élysées, 75008 Paris", margin + 35, 38);
    doc.text("contact@i-a.partners", margin + 35, 44);
    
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

  addHeader();

  // Document title
  const docLabel = documentTypeLabels[data.documentType] || data.documentType;
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.text(docLabel.toUpperCase(), pageWidth / 2, y, { align: "center" });
  y += 15;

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

  // Validity/Due date
  if (data.documentType === "quote" && data.validityDays) {
    const validUntil = new Date(Date.now() + data.validityDays * 24 * 60 * 60 * 1000);
    doc.setFontSize(9);
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text(`Valide jusqu'au : ${validUntil.toLocaleDateString("fr-FR")}`, margin, y);
    y += 10;
  }

  // Table header
  const colWidths = [contentWidth * 0.5, contentWidth * 0.12, contentWidth * 0.08, contentWidth * 0.15, contentWidth * 0.15];
  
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

  // Group items by etape
  const selectedItems = data.lineItems.filter(item => item.selected !== false);
  
  // Check if we have etape-based grouping
  const hasEtapes = selectedItems.some(item => item.etapeId || item.etapeLibelle);
  
  // Group items by etape
  interface GroupedItems {
    etapeId: string;
    etapeLibelle: string;
    items: typeof selectedItems;
    aides: typeof data.aides;
  }
  
  let groupedItems: GroupedItems[] = [];
  
  if (hasEtapes) {
    // Create groups
    const etapeGroups = new Map<string, { items: typeof selectedItems; libelle: string }>();
    
    selectedItems.forEach(item => {
      const key = item.etapeId || "sans-phase";
      const existing = etapeGroups.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        etapeGroups.set(key, {
          items: [item],
          libelle: item.etapeLibelle || "Autres prestations"
        });
      }
    });
    
    // Convert to array and add aides
    etapeGroups.forEach((value, key) => {
      const etapeAides = data.aides?.filter(a => a.etapeIds?.includes(key)) || [];
      groupedItems.push({
        etapeId: key,
        etapeLibelle: value.libelle,
        items: value.items,
        aides: etapeAides
      });
    });
  } else {
    // No grouping, single group
    groupedItems = [{
      etapeId: "all",
      etapeLibelle: "",
      items: selectedItems,
      aides: []
    }];
  }
  
  // Get aides without etape (global aides)
  const globalAides = data.aides?.filter(a => !a.etapeIds || a.etapeIds.length === 0) || [];
  
  // Draw table header for first group
  drawTableHeader();
  
  let rowCounter = 0;
  
  // Render each group
  groupedItems.forEach((group, groupIndex) => {
    // Draw phase header if we have grouping
    if (hasEtapes && group.etapeLibelle) {
      // Check for page break before phase header
      if (y + 20 > pageHeight - DESIGN.footerHeight - 20) {
        doc.addPage();
        addHeader();
        y = DESIGN.headerHeight + 20;
        drawTableHeader();
      }
      
      // Phase header
      doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
      doc.rect(margin, y, 3, 12, "F");
      doc.setFillColor(240, 248, 255);
      doc.rect(margin + 3, y, contentWidth - 3, 12, "F");
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(COLORS.primaryDark.r, COLORS.primaryDark.g, COLORS.primaryDark.b);
      doc.text(group.etapeLibelle, margin + 8, y + 8);
      y += 14;
    }
    
    // Draw items for this group
    group.items.forEach((item, i) => {
      const isEven = rowCounter % 2 === 0;
      rowCounter++;
      const lineTotal = (item.quantity || 1) * (item.unitPrice || 0);
      
      // Calculate row height based on description
      const descText = item.description || "Prestation";
      const descLines = doc.splitTextToSize(descText, colWidths[0] - 8);
      const lineHeight = 4;
      const padding = 6;
      const rowHeight = Math.max(DESIGN.tableRowHeight, descLines.length * lineHeight + padding);
      
      // Check for page break
      if (y + rowHeight > pageHeight - DESIGN.footerHeight - 20) {
        doc.addPage();
        addHeader();
        y = DESIGN.headerHeight + 20;
        drawTableHeader();
      }
      
      // Draw row background
      if (isEven) {
        doc.setFillColor(COLORS.grayLight.r, COLORS.grayLight.g, COLORS.grayLight.b);
        doc.rect(margin, y, contentWidth, rowHeight, "F");
      }
      
      doc.setFont("helvetica", "normal");
      doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
      doc.setFontSize(8);
      
      // Description
      const textY = y + lineHeight + 1;
      let currentX = margin + 3;
      doc.text(descLines, currentX, textY);
      
      // Other columns
      const centerY = y + rowHeight / 2 + 1;
      currentX = margin + colWidths[0] + 3;
      doc.text(formatCurrency(item.unitPrice || 0), currentX, centerY);
      
      currentX += colWidths[1];
      doc.text(String(item.quantity || 1), currentX, centerY);
      
      currentX += colWidths[2];
      doc.text(item.unit || "forfait", currentX, centerY);
      
      currentX += colWidths[3];
      doc.text(formatCurrency(lineTotal), pageWidth - margin - 3, centerY, { align: "right" });
      
      y += rowHeight;
    });
    
    // Draw aides for this phase (if any)
    if (group.aides && group.aides.length > 0) {
      y += 2;
      
      group.aides.forEach((aide) => {
        // Check for page break
        if (y + 10 > pageHeight - DESIGN.footerHeight - 20) {
          doc.addPage();
          addHeader();
          y = DESIGN.headerHeight + 20;
        }
        
        // Aide row with green accent
        doc.setFillColor(240, 255, 240);
        doc.rect(margin, y, contentWidth, 10, "F");
        doc.setFillColor(40, 167, 69);
        doc.rect(margin, y, 2, 10, "F");
        
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(40, 167, 69);
        
        const aideName = `↳ Aide: ${aide.aideNom || "Aide"}`;
        doc.text(aideName, margin + 8, y + 6);
        
        // Beneficiary info
        doc.setFontSize(7);
        doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
        const benefLabel = aide.verseeA === "prestataire" ? "(versée au prestataire)" : "(versée au client)";
        doc.text(benefLabel, margin + 8 + doc.getTextWidth(aideName) + 3, y + 6);
        
        // Amount
        doc.setFontSize(8);
        doc.setTextColor(40, 167, 69);
        doc.text(`- ${formatCurrency(aide.montant)}`, pageWidth - margin - 3, y + 6, { align: "right" });
        
        y += 11;
      });
      
      // Phase subtotal with aides
      const phaseTotal = group.items.reduce((sum, item) => sum + (item.quantity || 1) * (item.unitPrice || 0), 0);
      const phaseAidesClient = group.aides.filter(a => a.verseeA === "client").reduce((sum, a) => sum + a.montant, 0);
      
      if (phaseAidesClient > 0) {
        doc.setFillColor(COLORS.grayLight.r, COLORS.grayLight.g, COLORS.grayLight.b);
        doc.rect(margin + colWidths[0], y, contentWidth - colWidths[0], 10, "F");
        
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
        doc.text("Sous-total phase après aides:", margin + colWidths[0] + 3, y + 6);
        doc.setTextColor(40, 167, 69);
        doc.text(formatCurrency(phaseTotal - phaseAidesClient), pageWidth - margin - 3, y + 6, { align: "right" });
        y += 12;
      }
    }
    
    // Add some space between groups
    if (hasEtapes && groupIndex < groupedItems.length - 1) {
      y += 5;
    }
  });

  // Totals section
  y += 5;
  
  // Check for page break before totals section (minimum space needed)
  const totalsNeededSpace = data.documentType === "deposit_invoice" ? 80 : 50;
  if (y + totalsNeededSpace > pageHeight - DESIGN.footerHeight - 20) {
    doc.addPage();
    addHeader();
    y = DESIGN.headerHeight + 20;
  }
  
  doc.setDrawColor(COLORS.grayMedium.r, COLORS.grayMedium.g, COLORS.grayMedium.b);
  doc.line(margin + colWidths[0] + colWidths[1] + colWidths[2], y, pageWidth - margin, y);
  y += 8;

  const totalsX = margin + colWidths[0] + colWidths[1];
  
  // For deposit invoices, show deposit-specific amounts
  if (data.documentType === "deposit_invoice" && data.depositHT !== undefined) {
    // Reference to source quote
    if (data.sourceQuoteNumber) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
      doc.text(`Réf. devis : ${data.sourceQuoteNumber}`, totalsX, y);
      y += 8;
    }

    // Original quote total
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text("Total devis HT", totalsX, y);
    doc.text(formatCurrency(data.subtotalHT), pageWidth - margin - 3, y, { align: "right" });
    y += 8;

    doc.text(`TVA devis (${data.vatRate}%)`, totalsX, y);
    doc.text(formatCurrency(data.vatAmount), pageWidth - margin - 3, y, { align: "right" });
    y += 8;

    doc.text("Total devis TTC", totalsX, y);
    doc.text(formatCurrency(data.totalTTC), pageWidth - margin - 3, y, { align: "right" });
    y += 12;

    // Separator
    doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.line(totalsX - 5, y, pageWidth - margin, y);
    y += 8;

    // Deposit percentage if available
    if (data.depositPercentage) {
      doc.setFont("helvetica", "bold");
      doc.setTextColor(COLORS.primaryDark.r, COLORS.primaryDark.g, COLORS.primaryDark.b);
      doc.text(`Acompte demandé (${data.depositPercentage}%)`, totalsX, y);
      y += 10;
    }

    // Deposit amounts - what needs to be paid
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text("Montant acompte HT", totalsX, y);
    doc.text(formatCurrency(data.depositHT), pageWidth - margin - 3, y, { align: "right" });
    y += 8;

    doc.setFont("helvetica", "normal");
    doc.text(`TVA acompte (${data.vatRate}%)`, totalsX, y);
    doc.text(formatCurrency(data.depositTVA || 0), pageWidth - margin - 3, y, { align: "right" });
    y += 8;

    // Total TTC deposit with highlight
    doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.rect(totalsX - 5, y - 5, pageWidth - margin - totalsX + 8, 14, "F");
    
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b);
    doc.text("ACOMPTE À PAYER TTC", totalsX, y + 4);
    doc.text(formatCurrency(data.depositTTC || 0), pageWidth - margin - 3, y + 4, { align: "right" });
  } else {
    // Standard invoice/quote totals
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text("Sous-total HT", totalsX, y);
    doc.text(formatCurrency(data.subtotalHT), pageWidth - margin - 3, y, { align: "right" });
    y += 8;

    // Discount line (if applicable)
    if (data.discountAmount && data.discountAmount > 0) {
      doc.setTextColor(40, 167, 69); // Green color for discount
      const discountLabel = data.discountType === "percentage" && data.discountValue 
        ? `Remise (${data.discountValue}%)`
        : "Remise";
      doc.text(discountLabel, totalsX, y);
      doc.text(`- ${formatCurrency(data.discountAmount)}`, pageWidth - margin - 3, y, { align: "right" });
      y += 8;
      
      // Subtotal after discount
      doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
      doc.setFont("helvetica", "bold");
      doc.text("Sous-total après remise", totalsX, y);
      doc.text(formatCurrency(data.subtotalAfterDiscount || (data.subtotalHT - data.discountAmount)), pageWidth - margin - 3, y, { align: "right" });
      doc.setFont("helvetica", "normal");
      y += 8;
    }

    // TVA
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text(`TVA (${data.vatRate}%)`, totalsX, y);
    doc.text(formatCurrency(data.vatAmount), pageWidth - margin - 3, y, { align: "right" });
    y += 8;

    // Total TTC with highlight
    doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.rect(totalsX - 5, y - 5, pageWidth - margin - totalsX + 8, 14, "F");
    
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b);
    doc.text("TOTAL TTC", totalsX, y + 4);
    doc.text(formatCurrency(data.totalTTC), pageWidth - margin - 3, y + 4, { align: "right" });
    
    y += 18;
    
    // ==================== AIDES & SUBVENTIONS SECTION ====================
    // Only show aides that are NOT attached to a phase (global aides) here
    // Aides attached to phases are shown inline under each phase above
    if (data.aides && data.aides.length > 0) {
      const globalAidesOnly = data.aides.filter(a => !a.etapeIds || a.etapeIds.length === 0);
      const allAidesClient = data.aides.filter(a => a.verseeA === "client");
      const allAidesPrestataire = data.aides.filter(a => a.verseeA === "prestataire");
      const totalAidesClient = allAidesClient.reduce((sum, a) => sum + a.montant, 0);
      const totalAidesPrestataire = allAidesPrestataire.reduce((sum, a) => sum + a.montant, 0);
      const totalAides = totalAidesClient + totalAidesPrestataire;
      
      // Check for page break
      const aidesBlockHeight = 30 + globalAidesOnly.length * 8 + 30;
      if (y + aidesBlockHeight > pageHeight - DESIGN.footerHeight - 20) {
        doc.addPage();
        addHeader();
        y = DESIGN.headerHeight + 20;
      }
      
      // Section title
      doc.setFillColor(40, 167, 69); // Green
      doc.rect(margin, y - 3, 3, 14, "F");
      
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(40, 167, 69);
      doc.text("Récapitulatif Aides & Subventions", margin + 8, y + 5);
      y += 18;
      
      // List global aides (not attached to phases)
      if (globalAidesOnly.length > 0) {
        doc.setFontSize(8);
        doc.setFont("helvetica", "italic");
        doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
        doc.text("Aides générales (non liées à une phase spécifique):", margin + 5, y);
        y += 8;
        
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        
        for (const aide of globalAidesOnly) {
          doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
          
          const aideName = aide.aideNom || "Aide";
          doc.text(aideName, margin + 8, y);
          
          const benefLabel = aide.verseeA === "prestataire" ? "(versée au prestataire)" : "(versée au client)";
          doc.setFontSize(7);
          doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
          const nameWidth = doc.getTextWidth(aideName);
          doc.text(benefLabel, margin + 11 + nameWidth, y);
          
          doc.setFontSize(9);
          doc.setTextColor(40, 167, 69);
          doc.text(formatCurrency(aide.montant), pageWidth - margin - 3, y, { align: "right" });
          
          y += 7;
        }
        y += 5;
      }
      
      // Summary box with all aides totals
      doc.setFillColor(240, 255, 240);
      const summaryBoxHeight = 12 + (totalAidesClient > 0 && totalAidesPrestataire > 0 ? 20 : 8);
      doc.rect(margin, y - 5, contentWidth, summaryBoxHeight, "F");
      doc.setFillColor(40, 167, 69);
      doc.rect(margin, y - 5, 3, summaryBoxHeight, "F");
      
      doc.setFontSize(9);
      let summaryY = y + 3;
      
      if (totalAidesClient > 0) {
        doc.setFont("helvetica", "normal");
        doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
        doc.text("Total aides déduites du montant client", margin + 10, summaryY);
        doc.setTextColor(40, 167, 69);
        doc.text(`- ${formatCurrency(totalAidesClient)}`, pageWidth - margin - 10, summaryY, { align: "right" });
        summaryY += 8;
      }
      
      if (totalAidesPrestataire > 0) {
        doc.setFont("helvetica", "normal");
        doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
        doc.text("Total aides versées au prestataire", margin + 10, summaryY);
        doc.setTextColor(59, 130, 246);
        doc.text(formatCurrency(totalAidesPrestataire), pageWidth - margin - 10, summaryY, { align: "right" });
        summaryY += 8;
      }
      
      // Net amount after client aides
      if (totalAidesClient > 0) {
        y += summaryBoxHeight + 8;
        
        doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
        doc.rect(margin, y - 5, contentWidth, 14, "F");
        
        doc.setFont("helvetica", "bold");
        doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b);
        doc.text("RESTE À CHARGE CLIENT", margin + 10, y + 4);
        doc.text(formatCurrency(data.totalTTC - totalAidesClient), pageWidth - margin - 10, y + 4, { align: "right" });
      } else {
        y += summaryBoxHeight;
      }
    }
  }
  
  y += 20;

  // Helper function for page break
  const checkPageBreak = (neededSpace: number) => {
    if (y + neededSpace > pageHeight - DESIGN.footerHeight - 20) {
      doc.addPage();
      addHeader();
      y = DESIGN.headerHeight + 20;
    }
  };

  // Payment terms
  if (data.paymentTerms) {
    const paymentLines = doc.splitTextToSize(data.paymentTerms, contentWidth);
    const paymentHeight = 16 + paymentLines.length * 4;
    checkPageBreak(paymentHeight);
    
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
    const notesHeight = 16 + noteLines.length * 4;
    checkPageBreak(notesHeight);
    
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

  // Add footers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    addFooter(i, pageCount);
  }

  return doc;
}

export function generateQuotePreviewURL(data: QuotePreviewData): string {
  const doc = generateQuotePreviewPDF(data);
  const blob = doc.output("blob");
  return URL.createObjectURL(blob);
}
