import jsPDF from "jspdf";

// Logo base64 encodé du SVG ia-partners (icône αi)
const logoDataUrl = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIHZpZXdCb3g9IjAgMCAyMjQuODggMjI1IiBoZWlnaHQ9IjMwMCI+PGRlZnM+PGNsaXBQYXRoIGlkPSJhIj48cGF0aCBkPSJNIDAgLjA2IEwgMjI0Ljc2IC4wNiBMIDIyNC43NiAyMjQuOTQgTCAwIDIyNC45NCBaIi8+PC9jbGlwUGF0aD48Y2xpcFBhdGggaWQ9ImIiPjxwYXRoIGQ9Ik0gNi4xNSAxMi40NCBMIDIxOC43NyAxMi40NCBMIDIxOC43NyAyMTIuNTYgTCA2LjE1IDIxMi41NiBaIi8+PC9jbGlwUGF0aD48Y2xpcFBhdGggaWQ9ImMiPjxwYXRoIGQ9Ik0gNTEuMTMgMTIuNDQgTCAxNzMuNzUgMTIuNDQgQyAxOTguNTkgMTIuNDQgMjE4LjczIDMyLjU4IDIxOC43MyA1Ny40MiBMIDIxOC43MyAxNjcuNTggQyAyMTguNzMgMTkyLjQyIDE5OC41OSAyMTIuNTYgMTczLjc1IDIxMi41NiBMIDUxLjEzIDIxMi41NiBDIDI2LjI5IDIxMi41NiA2LjE1IDE5Mi40MiA2LjE1IDE2Ny41OCBMIDYuMTUgNTcuNDIgQyA2LjE1IDMyLjU4IDI2LjI5IDEyLjQ0IDUxLjEzIDEyLjQ0IFoiLz48L2NsaXBQYXRoPjwvZGVmcz48ZyBjbGlwLXBhdGg9InVybCgjYSkiPjxwYXRoIGZpbGw9IiMwMDAiIGQ9Ik0gMCAuMDYgTCAyMjQuODggLjA2IEwgMjI0Ljg4IDIyNC45NCBMIDAIO0yMjQuOTQgWiIvPjwvZz48ZyBjbGlwLXBhdGg9InVybCgjYikiPjxnIGNsaXAtcGF0aD0idXJsKCNjKSI+PHBhdGggc3Ryb2tlLWxpbmVjYXA9ImJ1dHQiIHRyYW5zZm9ybT0ibWF0cml4KC43NSAwIDAgLjc1IDYuMTUgMTIuNDQpIiBmaWxsPSJub25lIiBzdHJva2UtbGluZWpvaW49Im1pdGVyIiBkPSJNIDYwIDAgTCAyMjMuNTggMCBDIDI1Ni43MiAwIDI4My41OCAyNi44NiAyODMuNTggNjAgTCAyODMuNTggMjA2Ljk1IEMgMjgzLjU4IDI0MC4wOSAyNTYuNzIgMjY2Ljk1IDIyMy41OCAyNjYuOTUgTCA2MCAyNjYuOTUgQyAyNi44NiAyNjYuOTUgMCAyNDAuMDkgMCAyMDYuOTUgTCAwIDYwIEMgMCAyNi44NiAyNi44NiAwIDYwIDAgWiIgc3Ryb2tlPSIjMGNjNWRkIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1taXRlcmxpbWl0PSI0Ii8+PC9nPjwvZz48cGF0aCBmaWxsPSIjMGNjNWRkIiBkPSJNIDEzNy43OSA1OC4xNiBMIDE1Ny43MSA1OC4xNiBMIDE0Mi4xNCAxMTIuODMgQyAxNDEuMDcgMTE2LjI3IDEzOS40MyAxMjEuNjggMTM3LjIyIDEyOS4wNiBDIDE0MC4yNSAxNDEuMzUgMTQyLjU1IDE0OC43MyAxNDQuMDIgMTUxLjE4IEMgMTQ2Ljg5IDE1NS42MSAxNTAuNTggMTU3LjgyIDE1NC45MiAxNTcuODIgQyAxNTguMTIgMTU3LjgyIDE2MS4wNyAxNTYuNTEgMTYzLjc3IDE1My44OSBDIDE2Ni40OCAxNTEuMjcgMTY4LjI4IDE0Ny4wOSAxNjkuMTggMTQxLjUyIEwgMTc0LjAyIDE0MS41MiBDIDE3Mi44NyAxNTMuMDcgMTcwLjQ5IDE2MS4wMiAxNjYuNzIgMTY1LjQ1IEMgMTYzLjA0IDE2OS44NyAxNTguNjkgMTcyLjA5IDE1My44NiAxNzIuMDkgQyAxNDkuMjcgMTcyLjA5IDE0NS4xNyAxNzAuMiAxNDEuNCAxNjYuMzUgQyAxMzcuNzEgMTYyLjUgMTM0LjM1IDE1NC4zIDEzMS40IDE0MS42IEMgMTI3Ljg4IDE0OC41NiAxMjQuNDMgMTUzLjgxIDEyMS4wNyAxNTcuNDEgQyAxMTYuMzIgMTYyLjQxIDExMS4yNCAxNjYuMSAxMDUuNjYgMTY4LjQ4IEMgMTAwLjE4IDE3MC45NCA5My44NiAxNzIuMTcgODYuODIgMTcyLjE3IEMgNjkuMTEgMTcyLjE3IDU2LjA4IDE2Ni4yNyA0Ny44IDE1NC41NSBDIDM5LjQ1IDE0Mi43NCAzNS4zNSAxMjkuMzkgMzUuMzUgMTE0LjMgQyAzNS4zNSA5Ni42OCA0MC4yNiA4Mi40MiA1MC4wMiA3MS41MiBDIDU5Ljc3IDYwLjYyIDcxLjI0IDU1LjEzIDg0LjM2IDU1LjEzIEMgOTMuNDUgNTUuMTMgMTAxLjQ4IDU3LjkyIDEwOC40NSA2My40OSBDIDE1LjQyIDY5LjA2IDEyMS43MyA3OS4zOSAxMjcuMzggOTQuNTUgWiBNIDEyMy4yOSAxMDcuNzUgQyAxMTguOTQgOTEuMjcgMTEzLjM3IDc5LjcyIDEwNi41NyA3My4yNCBDIDk5Ljc3IDY2LjY5IDkyLjg4IDYzLjQ5IDg1LjgzIDYzLjQ5IEMgNzcuOTYgNjMuNDkgNzEuNDkgNjcuODQgNjYuMjQgNzYuMzYgQyA2MS4wOCA4NC45NiA1OC40NiA5OC42NSA1OC40NiAxMTcuNSBDIDU4LjQ2IDEyOC42NSA1OS42MSAxMzcuMzQgNjEuODIgMTQzLjczIEMgNjQuMDMgMTUwLjEyIDY3LjQ3IDE1NS4wNCA3MS45OCAxNTguNDggQyA3Ni40OSAxNjEuOTIgODEuMzIgMTYzLjczIDg2LjMyIDE2My43MyBDIDkyLjQ3IDE2My43MyA5OC4xMyAxNjAuODYgMTAzLjI5IDE1NS4yIEMgMTEwLjE3IDE0Ny41IDExNi44MSAxMzEuNjggMTIzLjI5IDEwNy43NSBaIi8+PGcgdHJhbnNmb3JtPSJtYXRyaXgoMSAwIDAgMSAxNjIgNikiPjxnIGZpbGw9IiMwY2M1ZGQiPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDEuMTkgNzYuNDUpIj48cGF0aCBkPSJNIDE1Ljk3IC00NS4zMyBDIDEzLjMgLTQ1LjMzIDExLjk3IC00Ni42MyAxMS45NyAtNDkuMjMgQyAxMS45NyAtNTAuNzMgMTIuMzUgLTUxLjk0IDEzLjEzIC01Mi44NiBDIDEzLjkxIC01My43NyAxNC45NSAtNTQuMjMgMTYuMjUgLTU0LjIzIEMgMTguOTEgLTU0LjIzIDIwLjI1IC01Mi45MyAyMC4yNSAtNTAuMzEgQyAyMC4yNSAtNDguNjkgMTkuODUgLTQ3LjQ1IDE5LjA1IC00Ni41OSBDIDE4LjI0IC00NS43NSAxNy4yMiAtNDUuMzMgMTUuOTcgLTQ1LjMzIFogTSA0LjQyIC0zNS4yIEwgNS4wNSAtMzguMiBMIDE3LjgxIC0zOC4yIEwgMTIuOTggLTE1LjMxIEMgMTIuMjUgLTExLjg5IDExLjg5IC05LjI2IDExLjg5IC03LjQxIEMgMTEuODkgLTUgMTIuNjggLTMuOCAxNC4yNyAtMy44IEMgMTUuNjMgLTMuOCAxNy4zMyAtNC40MSAxOS4zOCAtNS42NCBMIDIwLjY3IC0zLjU1IEMgMTcuMzcgLS43MSAxNC4xNiAuNyAxMS4wMyAuNyBDIDkuMjcgLjcgNy44NCAuMDcgNi43NSAtMS4yIEMgNS42NiAtMi40OCA1LjExIC00LjEgNS4xMSAtNi4wNSBDIDUuMTEgLTguMTggNS42NCAtMTEuOTEgNi43MiAtMTcuMjUgTCA5LjQ3IC0zMC4zNCBDIDkuNjMgLTMxLjEgOS43IC0zMS43MyA5LjcgLTMyLjIyIEMgOS43IC0zNC4yMSA4LjI1IC0zNS4yIDUuMzYgLTM1LjIgWiIvPjwvZz48L2c+PC9nPjwvc3ZnPg==";

interface DocumentData {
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

const documentTypeLabels: Record<string, string> = {
  nda: "Accord de confidentialité (NDA)",
  subcontract: "Contrat de sous-traitance",
  quote: "Devis",
  invoice: "Facture",
  support_contract: "Contrat d'accompagnement",
  bpi_file: "Dossier BPI",
};

// Enhanced design system
const COLORS = {
  primary: { r: 12, g: 197, b: 221 },      // Cyan principal #0cc5dd
  primaryDark: { r: 8, g: 140, b: 157 },   // Cyan foncé
  dark: { r: 15, g: 20, b: 25 },           // Noir profond
  black: { r: 0, g: 0, b: 0 },
  white: { r: 255, g: 255, b: 255 },
  gray: { r: 120, g: 120, b: 120 },
  grayLight: { r: 245, g: 245, b: 245 },
  grayMedium: { r: 200, g: 200, b: 200 },
  accent: { r: 255, g: 193, b: 7 },        // Jaune pour les points importants
  success: { r: 40, g: 167, b: 69 },       // Vert
};

const DESIGN = {
  headerHeight: 55,
  footerHeight: 35,
  margin: 20,
  contentPadding: 15,
  articleNumberSize: 18,
  tableHeaderHeight: 12,
  tableRowHeight: 10,
  borderRadius: 3,
};

export function generatePDF(data: DocumentData): void {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = DESIGN.margin;
  const contentWidth = pageWidth - 2 * margin;
  const bottomMargin = DESIGN.footerHeight + 15;
  let y = DESIGN.headerHeight + 20;
  let articleCounter = 0;

  // Generate document reference number
  const docRef = `${data.documentType.toUpperCase()}-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

  // ==================== HEADER ====================
  const addHeader = () => {
    // Top accent bar
    doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.rect(0, 0, pageWidth, 4, "F");
    
    // Dark header background
    doc.setFillColor(COLORS.dark.r, COLORS.dark.g, COLORS.dark.b);
    doc.rect(0, 4, pageWidth, DESIGN.headerHeight - 4, "F");
    
    // Logo
    try {
      doc.addImage(logoDataUrl, "SVG", margin, 10, 28, 28);
    } catch {
      // Fallback text logo
      doc.setFontSize(20);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
      doc.text("αi", margin + 8, 28);
    }
    
    // Company name
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.text("IA-Partners", margin + 35, 22);
    
    // Tagline
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b);
    doc.text("L'IA au service de votre performance", margin + 35, 30);
    
    // Contact info
    doc.setFontSize(7);
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text("50 avenue des Champs-Élysées, 75008 Paris", margin + 35, 38);
    doc.text("contact@i-a.partners", margin + 35, 44);
    
    // Document reference (right side)
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.text(`Réf: ${docRef}`, pageWidth - margin, 22, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text(new Date().toLocaleDateString("fr-FR"), pageWidth - margin, 30, { align: "right" });
    
    // Decorative line under header
    doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.setLineWidth(0.5);
    doc.line(margin, DESIGN.headerHeight + 2, pageWidth - margin, DESIGN.headerHeight + 2);
  };

  // ==================== FOOTER ====================
  const addFooter = (pageNum: number, totalPages: number) => {
    const footerY = pageHeight - DESIGN.footerHeight;
    
    // Footer line
    doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.setLineWidth(0.5);
    doc.line(margin, footerY, pageWidth - margin, footerY);
    
    // Pagination
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.text(`${pageNum} / ${totalPages}`, pageWidth / 2, footerY + 12, { align: "center" });
    
    // Generation info
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text(`Document généré le ${new Date().toLocaleDateString("fr-FR")} | Réf: ${docRef}`, pageWidth / 2, footerY + 20, { align: "center" });
    
    // Confidentiality notice
    doc.setFontSize(6);
    doc.text("Document confidentiel - IA-Partners © " + new Date().getFullYear(), pageWidth / 2, footerY + 27, { align: "center" });
  };

  // ==================== HELPER FUNCTIONS ====================
  
  // Draw article with numbered circle/square
  const addArticle = (title: string) => {
    articleCounter++;
    checkPageBreak(30);
    
    const boxSize = 16;
    const boxX = margin;
    const boxY = y - 10;
    
    // Draw cyan square with rounded corners simulation
    doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.rect(boxX, boxY, boxSize, boxSize, "F");
    
    // Article number in white
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b);
    const numText = String(articleCounter);
    const numWidth = doc.getTextWidth(numText);
    doc.text(numText, boxX + (boxSize - numWidth) / 2, boxY + 11);
    
    // Article title
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.text(title, margin + boxSize + 6, y);
    
    // Decorative line
    doc.setDrawColor(COLORS.grayMedium.r, COLORS.grayMedium.g, COLORS.grayMedium.b);
    doc.setLineWidth(0.3);
    const titleWidth = doc.getTextWidth(title);
    doc.line(margin + boxSize + 8 + titleWidth, y - 2, pageWidth - margin, y - 2);
    
    y += 8;
  };

  // Draw subtitle (for subsections)
  const addSubtitle = (text: string, withLine: boolean = false) => {
    checkPageBreak(20);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primaryDark.r, COLORS.primaryDark.g, COLORS.primaryDark.b);
    doc.text(text, margin, y);
    
    if (withLine) {
      doc.setDrawColor(COLORS.grayMedium.r, COLORS.grayMedium.g, COLORS.grayMedium.b);
      doc.setLineWidth(0.2);
      doc.line(margin, y + 2, pageWidth - margin, y + 2);
    }
    y += 8;
  };

  // Draw regular text with custom bullet
  const addText = (text: string, indent: number = 0, isBullet: boolean = false) => {
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    
    let textX = margin + indent;
    
    if (isBullet) {
      // Draw cyan square bullet
      doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
      doc.rect(margin + indent - 6, y - 2.5, 3, 3, "F");
    }
    
    const lines = doc.splitTextToSize(text, contentWidth - indent);
    const textHeight = lines.length * 4.5 + 2;
    
    // Check for page break before adding text
    checkPageBreak(textHeight);
    
    doc.text(lines, textX, y);
    y += textHeight;
  };

  // Draw bold text
  const addBoldText = (text: string, indent: number = 0) => {
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    const lines = doc.splitTextToSize(text, contentWidth - indent);
    const textHeight = lines.length * 4.5 + 2;
    
    // Check for page break before adding text
    checkPageBreak(textHeight);
    
    doc.text(lines, margin + indent, y);
    y += textHeight;
  };

  // Draw separator line
  const addSeparator = (style: "solid" | "dashed" = "solid") => {
    checkPageBreak(10);
    doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.setLineWidth(0.5);
    if (style === "dashed") {
      // Simulate dashed line
      for (let x = margin; x < pageWidth - margin; x += 6) {
        doc.line(x, y, Math.min(x + 3, pageWidth - margin), y);
      }
    } else {
      doc.line(margin, y, pageWidth - margin, y);
    }
    y += 8;
  };

  // Draw info box with colored left border
  const addInfoBox = (content: string[], accentColor: typeof COLORS.primary = COLORS.primary) => {
    checkPageBreak(20 + content.length * 6);
    
    const boxHeight = content.length * 6 + 10;
    
    // Light gray background
    doc.setFillColor(COLORS.grayLight.r, COLORS.grayLight.g, COLORS.grayLight.b);
    doc.rect(margin, y - 5, contentWidth, boxHeight, "F");
    
    // Accent left border
    doc.setFillColor(accentColor.r, accentColor.g, accentColor.b);
    doc.rect(margin, y - 5, 3, boxHeight, "F");
    
    // Content
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    
    let contentY = y + 2;
    for (const line of content) {
      doc.text(line, margin + 10, contentY);
      contentY += 6;
    }
    
    y += boxHeight + 5;
  };

  // Draw styled table (for quotes/invoices)
  const addTable = (headers: string[], rows: string[][], totals?: { label: string; value: string; isTotal?: boolean }[]) => {
    // Calculate required height for table
    const headerHeight = DESIGN.tableHeaderHeight;
    const rowsHeight = rows.length * DESIGN.tableRowHeight + (rows.length * 2);
    const totalsHeight = totals ? (totals.length * 10 + 20) : 0;
    const totalTableHeight = headerHeight + rowsHeight + totalsHeight;
    
    // Check if we need a page break - if table is very long, just check for header
    checkPageBreak(Math.min(totalTableHeight, 60));
    
    const colWidths = [contentWidth * 0.7, contentWidth * 0.3];
    
    // Helper to draw table header
    const drawTableHeader = () => {
      doc.setFillColor(COLORS.dark.r, COLORS.dark.g, COLORS.dark.b);
      doc.rect(margin, y, contentWidth, DESIGN.tableHeaderHeight, "F");
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
      doc.text(headers[0], margin + 5, y + 8);
      doc.text(headers[1], pageWidth - margin - 5, y + 8, { align: "right" });
      
      y += DESIGN.tableHeaderHeight + 2;
    };
    
    // Draw initial table header
    drawTableHeader();
    
    // Table rows with alternating colors
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const isEven = i % 2 === 0;
      
      // Calculate row height
      const descLines = doc.splitTextToSize(row[0], colWidths[0] - 10);
      const rowHeight = Math.max(DESIGN.tableRowHeight, descLines.length * 5) + 2;
      
      // Check for page break before each row
      if (y + rowHeight > pageHeight - bottomMargin - 10) {
        doc.addPage();
        addHeader();
        y = DESIGN.headerHeight + 20;
        drawTableHeader();
      }
      
      if (isEven) {
        doc.setFillColor(COLORS.grayLight.r, COLORS.grayLight.g, COLORS.grayLight.b);
        doc.rect(margin, y - 4, contentWidth, rowHeight, "F");
      }
      
      doc.setFont("helvetica", "normal");
      doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
      
      doc.text(descLines, margin + 5, y + 2);
      doc.text(row[1], pageWidth - margin - 5, y + 2, { align: "right" });
      
      y += rowHeight;
    }
    
    // Totals section
    if (totals && totals.length > 0) {
      // Check for page break before totals
      const totalsHeight = totals.length * 12 + 10;
      if (y + totalsHeight > pageHeight - bottomMargin - 10) {
        doc.addPage();
        addHeader();
        y = DESIGN.headerHeight + 20;
      }
      
      y += 3;
      doc.setDrawColor(COLORS.grayMedium.r, COLORS.grayMedium.g, COLORS.grayMedium.b);
      doc.line(margin + colWidths[0] - 20, y, pageWidth - margin, y);
      y += 5;
      
      for (const total of totals) {
        if (total.isTotal) {
          // Highlight total row
          doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
          doc.rect(margin + colWidths[0] - 30, y - 5, contentWidth - colWidths[0] + 30, 12, "F");
          
          doc.setFont("helvetica", "bold");
          doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b);
        } else {
          doc.setFont("helvetica", "normal");
          doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
        }
        
        doc.setFontSize(9);
        doc.text(total.label, margin + colWidths[0], y + 2);
        doc.text(total.value, pageWidth - margin - 5, y + 2, { align: "right" });
        
        y += total.isTotal ? 15 : 8;
      }
    }
  };

  // Draw signature block with two columns
  const addSignatureBlock = () => {
    checkPageBreak(75);
    addSeparator();
    
    // Title
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.text("SIGNATURES", pageWidth / 2, y, { align: "center" });
    y += 8;
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text(`Fait à Paris, le ${new Date().toLocaleDateString("fr-FR")}`, margin, y);
    y += 15;
    
    const colWidth = (contentWidth - 20) / 2;
    const signY = y;
    
    // Left column - IA-Partners
    const leftX = margin;
    
    // Box header
    doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.rect(leftX, signY - 6, colWidth, 18, "F");
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b);
    doc.text("IA-Partners", leftX + colWidth / 2, signY + 4, { align: "center" });
    
    // Content
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text("Nom : Mimouni Rubens", leftX + 5, signY + 20);
    doc.text("Fonction : Directeur commercial", leftX + 5, signY + 28);
    
    // Pre-signed signature
    doc.setFont("helvetica", "italic");
    doc.setTextColor(COLORS.primaryDark.r, COLORS.primaryDark.g, COLORS.primaryDark.b);
    doc.setFontSize(11);
    doc.text("Mimouni Rubens", leftX + 10, signY + 45);
    doc.setFontSize(8);
    doc.text("Pour IA-Partners", leftX + 10, signY + 52);
    
    // Right column - Recipient
    const rightX = margin + colWidth + 20;
    
    // Box header
    doc.setFillColor(COLORS.dark.r, COLORS.dark.g, COLORS.dark.b);
    doc.rect(rightX, signY - 6, colWidth, 18, "F");
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.text("Partie Cocontractante", rightX + colWidth / 2, signY + 4, { align: "center" });
    
    // Content
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b);
    doc.text(`Nom : ${data.recipientRepresentative || data.recipientName}`, rightX + 5, signY + 20);
    doc.text(`Fonction : ${data.recipientFunction || "________________________"}`, rightX + 5, signY + 28);
    
    // Signature area with dotted line
    doc.setDrawColor(COLORS.grayMedium.r, COLORS.grayMedium.g, COLORS.grayMedium.b);
    doc.setLineDashPattern([2, 2], 0);
    doc.rect(rightX + 5, signY + 35, colWidth - 10, 20);
    doc.setLineDashPattern([], 0);
    
    // "Lu et approuvé" mention
    doc.setFontSize(7);
    doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
    doc.text("Lu et approuvé", rightX + colWidth / 2, signY + 60, { align: "center" });
    
    y = signY + 70;
  };

  // Page break check
  const checkPageBreak = (neededSpace: number = 30) => {
    const availableSpace = pageHeight - bottomMargin - y;
    if (availableSpace < neededSpace) {
      doc.addPage();
      addHeader();
      y = DESIGN.headerHeight + 20;
    }
  };

  // ==================== DOCUMENT GENERATION ====================
  
  addHeader();
  
  // Document title
  const docLabel = documentTypeLabels[data.documentType] || data.documentType;
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.text(docLabel.toUpperCase(), pageWidth / 2, y, { align: "center" });
  y += 15;

  // Generate content based on document type
  const helpers = {
    addArticle,
    addSubtitle,
    addText,
    addBoldText,
    addSeparator,
    addInfoBox,
    addTable,
    checkPageBreak,
    margin,
    pageWidth,
    y: () => y,
    setY: (val: number) => { y = val; },
  };

  switch (data.documentType) {
    case "nda":
      generateNDAPDF(doc, data, helpers);
      break;
    case "quote":
    case "invoice":
      generateQuoteInvoicePDF(doc, data, data.documentType === "invoice", helpers);
      break;
    case "subcontract":
    case "support_contract":
      generateContractPDF(doc, data, data.documentType === "support_contract", helpers);
      break;
    case "bpi_file":
      generateBPIPDF(doc, data, helpers);
      break;
  }

  // Add signature block
  addSignatureBlock();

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

// ==================== DOCUMENT TYPE GENERATORS ====================

interface PDFHelpers {
  addArticle: (title: string) => void;
  addSubtitle: (text: string, withLine?: boolean) => void;
  addText: (text: string, indent?: number, isBullet?: boolean) => void;
  addBoldText: (text: string, indent?: number) => void;
  addSeparator: (style?: "solid" | "dashed") => void;
  addInfoBox: (content: string[], accentColor?: { r: number; g: number; b: number }) => void;
  addTable: (headers: string[], rows: string[][], totals?: { label: string; value: string; isTotal?: boolean }[]) => void;
  checkPageBreak: (neededSpace?: number) => void;
  margin: number;
  pageWidth: number;
  y: () => number;
  setY: (val: number) => void;
}

function generateNDAPDF(doc: jsPDF, data: DocumentData, helpers: PDFHelpers) {
  const { addArticle, addSubtitle, addText, addBoldText, addSeparator, addInfoBox, checkPageBreak, setY, y, margin, pageWidth } = helpers;
  const nonSolicitationAmount = data.nonSolicitationAmount || "30000";

  // Parties section with info box
  addInfoBox([
    "IA-Partners",
    "50 avenue des Champs-Élysées, 75008 Paris",
    "SIREN en cours d'obtention",
    "Représentée par Mimouni Rubens, Directeur commercial"
  ]);

  addSubtitle("Entre les soussignés :", true);
  setY(y() + 3);

  addText("1. IA-Partners,");
  addText("Société SAS, située 50 avenue des Champs-Élysées, 75008 Paris, en cours d'immatriculation au RCS de Paris, représentée par Mimouni Rubens, en qualité de Directeur commercial,", 8);
  addText('(ci-après dénommée « la Partie Divulgatrice » ou « IA-Partners »),', 8);
  setY(y() + 3);

  addText(`2. ${data.recipientCompany || data.recipientName},`);
  addText(`${data.recipientLegalForm || "Société"}, dont le siège / domicile est situé ${data.recipientAddress || "[Adresse]"}, représentée par ${data.recipientRepresentative || data.recipientName}, en qualité de ${data.recipientFunction || "[Fonction]"},`, 8);
  addText('(ci-après dénommée « la Partie Réceptrice »),', 8);
  setY(y() + 3);
  addBoldText("Ensemble désignées les « Parties ».");
  setY(y() + 8);

  // Article 1
  addArticle("Objet du présent accord");
  addText("Le présent accord a pour objet de définir les conditions dans lesquelles IA-Partners communique des informations confidentielles dans le cadre de :");
  addInfoBox([data.projectDescription || "[Finalité de l'accord]"], COLORS.primaryDark);
  addText("Les Parties reconnaissent que cet échange nécessite un niveau élevé de protection et d'engagement.");
  setY(y() + 5);

  // Article 2
  addArticle("Définition des Informations Confidentielles");
  addText("Sont considérées comme Informations Confidentielles toutes données, quelle qu'en soit la forme (orale, écrite, électronique, visuelle), notamment et sans limitation :");
  addText("données techniques, algorithmes, modèles IA, prompts, scripts, architectures logicielles", 10, true);
  addText("documents internes, process métier, roadmaps, schémas, présentations", 10, true);
  addText("informations commerciales, stratégiques, financières, marketing", 10, true);
  addText("données relatives aux clients, prospects, partenaires, prix, conditions commerciales", 10, true);
  addText("identifiants, accès, environnements de test, API keys, tokens", 10, true);
  addText("informations juridiques, contractuelles, RH", 10, true);
  addText("toute donnée personnelle au sens du RGPD", 10, true);
  addText("toute information désignée comme confidentielle par la Partie Divulgatrice", 10, true);
  addBoldText("L'ensemble des échanges, y compris oraux, est présumé confidentiel.");
  setY(y() + 5);

  // Article 3
  checkPageBreak(80);
  addArticle("Obligations de la Partie Réceptrice");
  addText("La Partie Réceptrice s'engage à :");
  
  addSubtitle("3.1. Confidentialité stricte");
  addText("ne divulguer aucune Information Confidentielle à des tiers, sauf autorisation écrite d'IA-Partners", 10, true);
  addText(`n'utiliser ces informations qu'aux fins strictes du présent accord : ${data.projectDescription || "[Finalité]"}`, 10, true);
  addText("ne pas exploiter ces informations pour son propre compte ou celui d'un tiers", 10, true);

  addSubtitle("3.2. Sécurité et protection");
  addText("La Partie Réceptrice mettra en œuvre toutes les mesures techniques et organisationnelles nécessaires, incluant mais non limitées à :", 5);
  addText("stockage sécurisé, limitation d'accès, chiffrement, mots de passe complexes, systèmes MFA", 10, true);
  addText("protection physique des documents", 10, true);
  addText("prévention contre la perte, la fuite ou l'accès non autorisé", 10, true);

  addSubtitle("3.3. Accès limité");
  addText("L'information ne peut être communiquée qu'aux collaborateurs strictement nécessaires et tenus à une obligation équivalente de confidentialité.");

  addSubtitle("3.4. Prévention des usages dérivés");
  addText("Sont notamment interdits :");
  addText("l'ingénierie inversée, le scraping", 10, true);
  addText("l'analyse de performance ou de benchmarking non autorisé", 10, true);
  addText("l'entraînement de modèles IA utilisant les données d'IA-Partners (clause de protection IA)", 10, true);
  setY(y() + 5);

  // Article 4
  checkPageBreak(50);
  addArticle("Exceptions");
  addText("Les informations ne sont pas considérées comme confidentielles lorsqu'elles :");
  addText("sont déjà publiques au moment de leur divulgation", 10, true);
  addText("deviennent publiques sans violation du présent accord", 10, true);
  addText("étaient légitimement connues de la Partie Réceptrice avant la divulgation", 10, true);
  addText("sont obtenues légalement d'un tiers non tenu à une obligation de confidentialité", 10, true);
  addText("ont été développées indépendamment sans utilisation d'informations confidentielles", 10, true);
  addBoldText("La charge de la preuve incombe à la Partie Réceptrice.");
  setY(y() + 5);

  // Article 5
  addArticle("Durée de l'obligation de confidentialité");
  addText("La présente obligation :");
  addText("commence à la date de signature", 10, true);
  addText("demeure en vigueur pendant 10 ans après la fin de la relation ou des échanges entre les Parties", 10, true);
  addBoldText("Les données qualifiées de secrets d'affaires sont protégées sans limite de durée.");
  setY(y() + 5);

  // Article 6
  addArticle("Propriété intellectuelle");
  addText("La divulgation d'Informations Confidentielles :");
  addText("ne transfère aucun droit de propriété intellectuelle", 10, true);
  addText("n'accorde aucune licence", 10, true);
  addText("n'autorise aucune reproduction, adaptation, diffusion ou création dérivée", 10, true);
  addBoldText("Tous les droits restent intégralement la propriété d'IA-Partners.");
  setY(y() + 5);

  // Article 7
  checkPageBreak(50);
  addArticle("Données personnelles – RGPD");
  addText("Si des données personnelles sont transmises, la Partie Réceptrice s'engage à :");
  addText("respecter le RGPD et la loi Informatique & Libertés", 10, true);
  addText("traiter les données uniquement dans le cadre strict de l'objectif du NDA", 10, true);
  addText("garantir la sécurité et la confidentialité", 10, true);
  addText("supprimer les données sur simple demande de la Partie Divulgatrice", 10, true);
  addBoldText("Aucune sous-traitance de données personnelles n'est autorisée sans accord écrit.");
  setY(y() + 5);

  // Article 8 - Non-sollicitation avec mise en évidence
  checkPageBreak(40);
  addArticle("Non-sollicitation");
  addText("Pendant la durée du présent accord et 12 mois après, la Partie Réceptrice s'interdit de solliciter, débaucher ou tenter de recruter tout salarié, consultant ou partenaire d'IA-Partners.");
  addInfoBox([
    `⚠️ INDEMNITÉ FORFAITAIRE EN CAS DE VIOLATION`,
    `${parseFloat(nonSolicitationAmount).toLocaleString("fr-FR")} €`
  ], COLORS.accent);
  setY(y() + 5);

  // Article 9
  addArticle("Restitution et destruction des informations");
  addText("À première demande écrite d'IA-Partners et en tout état de cause à la fin de la relation, la Partie Réceptrice devra :");
  addText("restituer tous documents, supports, fichiers, copies", 10, true);
  addText("supprimer toutes données numériques (serveurs, emails, backups, clouds)", 10, true);
  addText("fournir une attestation écrite de destruction", 10, true);
  setY(y() + 5);

  // Article 10
  addArticle("Responsabilité");
  addText("La Partie Réceptrice assume toute conséquence résultant d'une violation du présent accord, notamment :");
  addText("pertes financières", 10, true);
  addText("atteinte à l'image", 10, true);
  addText("fuite de données", 10, true);
  addText("divulgation de secrets d'affaires", 10, true);
  addBoldText("IA-Partners peut réclamer réparation intégrale.");
  setY(y() + 5);

  // Article 11
  addArticle("Audit et vérification");
  addText("IA-Partners se réserve le droit :");
  addText("de demander toute information permettant de vérifier le respect du NDA", 10, true);
  addText("d'exiger des mesures correctives immédiates en cas de risque", 10, true);
  setY(y() + 5);

  // Article 12
  addArticle("Résiliation");
  addText("Le présent accord peut être résilié unilatéralement par IA-Partners en cas de manquement grave.");
  addBoldText("Les obligations de confidentialité survivent à la résiliation.");
  setY(y() + 5);

  // Article 13
  addArticle("Droit applicable – Tribunal compétent");
  addText("Le présent accord est soumis au droit français.");
  addBoldText("Tout litige sera porté devant les tribunaux compétents de Paris.");
  setY(y() + 5);

  // Article 14
  addArticle("Intégralité de l'accord");
  addText("Le présent accord constitue l'intégralité de l'entente entre les Parties et remplace tout document antérieur portant sur le même objet.");
}

function generateQuoteInvoicePDF(doc: jsPDF, data: DocumentData, isInvoice: boolean, helpers: PDFHelpers) {
  const { addSubtitle, addText, addTable, addInfoBox, checkPageBreak, setY, y, margin, pageWidth } = helpers;

  const amountHT = parseFloat(data.amount || "0");
  const tva = amountHT * 0.20;
  const totalTTC = amountHT + tva;

  // Émetteur info box
  addInfoBox([
    "ÉMETTEUR",
    "IA-Partners",
    "50 avenue des Champs-Élysées, 75008 Paris",
    "SIREN en cours d'obtention"
  ]);

  // Destinataire
  addSubtitle("Destinataire", true);
  addText(data.recipientName);
  if (data.recipientCompany) addText(data.recipientCompany);
  addText(data.recipientEmail);
  setY(y() + 10);

  // Reference and validity
  const docNumber = `${isInvoice ? "FAC" : "DEV"}-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
  addText(`Référence : ${docNumber}`);
  if (data.validityDays && !isInvoice) {
    const validUntil = new Date(Date.now() + parseInt(data.validityDays) * 24 * 60 * 60 * 1000);
    addText(`Valide jusqu'au : ${validUntil.toLocaleDateString("fr-FR")}`);
  }
  setY(y() + 10);

  // Description
  addSubtitle("Description des prestations", true);
  addText(data.description || "Prestation de conseil et accompagnement en Intelligence Artificielle");
  setY(y() + 10);

  // Table
  checkPageBreak(80);
  addTable(
    ["Description", "Montant HT"],
    [[data.description || "Prestation", `${amountHT.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`]],
    [
      { label: "Total HT", value: `${amountHT.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €` },
      { label: "TVA (20%)", value: `${tva.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €` },
      { label: "TOTAL TTC", value: `${totalTTC.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`, isTotal: true }
    ]
  );

  // Payment terms
  if (data.paymentTerms) {
    setY(y() + 10);
    addSubtitle("Conditions de paiement", true);
    addText(data.paymentTerms);
  }

  // Legal mentions
  setY(y() + 15);
  doc.setFontSize(7);
  doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b);
  doc.text("En cas de retard de paiement, une pénalité de 3 fois le taux d'intérêt légal sera appliquée.", margin, y());
  setY(y() + 4);
  doc.text("Indemnité forfaitaire pour frais de recouvrement : 40€ (art. L441-6 du Code de commerce).", margin, y());
}

function generateContractPDF(doc: jsPDF, data: DocumentData, isSupport: boolean, helpers: PDFHelpers) {
  const { addArticle, addSubtitle, addText, addBoldText, addInfoBox, checkPageBreak, setY, y, margin, pageWidth } = helpers;

  const contractType = isSupport ? "Contrat d'accompagnement" : "Contrat de sous-traitance";
  
  // Parties
  addSubtitle("Entre les soussignés :", true);
  setY(y() + 3);
  
  addInfoBox([
    "1. IA-Partners (« Le Prestataire »)",
    "Société SAS, 50 avenue des Champs-Élysées, 75008 Paris",
    "Représentée par Mimouni Rubens, Directeur commercial"
  ]);

  addInfoBox([
    `2. ${data.recipientCompany || data.recipientName} (« Le Client »)`,
    data.recipientCompany ? `Représenté par ${data.recipientName}` : "",
    data.recipientEmail
  ].filter(Boolean));

  setY(y() + 5);

  // Article 1 - Objet
  addArticle("Objet");
  addText("Le présent contrat a pour objet les prestations suivantes :");
  addInfoBox([data.serviceDescription || "Prestation d'accompagnement en Intelligence Artificielle"], COLORS.primaryDark);
  setY(y() + 5);

  // Article 2 - Durée
  addArticle("Durée");
  addText(`Date de début : ${data.startDate ? new Date(data.startDate).toLocaleDateString("fr-FR") : "[À définir]"}`);
  if (data.endDate) {
    addText(`Date de fin : ${new Date(data.endDate).toLocaleDateString("fr-FR")}`);
  } else {
    addText("Durée : Indéterminée, résiliable avec un préavis de 30 jours");
  }
  setY(y() + 5);

  // Article 3 - Rémunération
  addArticle("Rémunération");
  const amount = parseFloat(data.amount || "0");
  const tva = amount * 0.20;
  const ttc = amount + tva;
  addText(`Montant HT : ${amount.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`);
  addText(`TVA (20%) : ${tva.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`);
  addBoldText(`Montant TTC : ${ttc.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`);
  if (data.paymentSchedule) {
    addText(`Échéancier de paiement : ${data.paymentSchedule}`);
  }
  setY(y() + 5);

  // Article 4 - Obligations
  checkPageBreak(50);
  addArticle("Obligations du Prestataire");
  addText("Le Prestataire s'engage à :");
  addText("Exécuter les prestations avec diligence et professionnalisme", 10, true);
  addText("Respecter les délais convenus", 10, true);
  addText("Informer le Client de tout obstacle rencontré", 10, true);
  addText("Garantir la confidentialité des informations transmises", 10, true);
  setY(y() + 5);

  // Article 5 - Confidentialité
  addArticle("Confidentialité");
  addText("Les Parties s'engagent à maintenir strictement confidentielles toutes les informations échangées dans le cadre du présent contrat, conformément aux dispositions d'un éventuel accord de confidentialité signé entre les Parties.");
  setY(y() + 5);

  // Article 6 - Résiliation
  addArticle("Résiliation");
  addText("Le présent contrat peut être résilié par l'une ou l'autre des Parties moyennant un préavis de 30 jours notifié par écrit. En cas de manquement grave d'une Partie à ses obligations, l'autre Partie pourra résilier le contrat sans préavis.");
  setY(y() + 5);

  // Article 7 - Droit applicable
  addArticle("Droit applicable");
  addBoldText("Le présent contrat est soumis au droit français. Tout litige sera porté devant les tribunaux compétents de Paris.");
}

function generateBPIPDF(doc: jsPDF, data: DocumentData, helpers: PDFHelpers) {
  const { addArticle, addSubtitle, addText, addBoldText, addInfoBox, checkPageBreak, setY, y } = helpers;

  // Introduction
  addInfoBox([
    "DOSSIER DE FINANCEMENT BPI FRANCE",
    "Préparé avec l'accompagnement d'IA-Partners"
  ], COLORS.accent);

  addText("Ce dossier est préparé dans le cadre d'une demande de financement auprès de BPI France, avec l'accompagnement d'IA-Partners.");
  setY(y() + 10);

  // Section 1 - Identification
  addArticle("Identification du projet");
  addText(`Nom du projet : ${data.projectName || "[À définir]"}`);
  addText(`Porteur du projet : ${data.recipientName}${data.recipientCompany ? ` - ${data.recipientCompany}` : ""}`);
  addBoldText(`Montant du financement demandé : ${parseFloat(data.fundingAmount || "0").toLocaleString("fr-FR")} €`);
  addText(`Durée prévisionnelle du projet : ${data.projectDuration || "[À définir]"}`);
  setY(y() + 10);

  // Section 2 - Description
  addArticle("Description du projet");
  if (data.projectDescription) {
    addInfoBox([data.projectDescription], COLORS.primaryDark);
  } else {
    addText("[Description détaillée du projet à compléter]");
  }
  setY(y() + 10);

  // Section 3 - Objectifs
  addArticle("Objectifs");
  addText(data.objectives || "[Objectifs du projet à compléter]");
  setY(y() + 10);

  // Section 4 - Accompagnement IA-Partners
  checkPageBreak(60);
  addArticle("Accompagnement IA-Partners");
  addText("Ce dossier est préparé avec l'accompagnement de IA-Partners, expert en solutions d'Intelligence Artificielle pour les entreprises.");
  addSubtitle("Nos services d'accompagnement comprennent :");
  addText("Analyse de l'éligibilité au financement BPI", 10, true);
  addText("Rédaction et structuration du dossier", 10, true);
  addText("Définition de la stratégie IA adaptée au projet", 10, true);
  addText("Support technique et méthodologique", 10, true);
  setY(y() + 10);

  // Contact
  addArticle("Contact");
  addInfoBox([
    "IA-Partners",
    "50 avenue des Champs-Élysées, 75008 Paris",
    "Représenté par : Mimouni Rubens, Directeur commercial",
    `Contact porteur de projet : ${data.recipientEmail}`
  ]);
}
