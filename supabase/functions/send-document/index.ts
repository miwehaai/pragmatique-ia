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
  // Quote/Invoice specific fields
  lineItems?: {
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
  }[];
  documentNumber?: string;
  subtotalHT?: string;
  vatAmount?: string;
  vatRate?: string;
  // Discount fields
  discountType?: string;
  discountValue?: number;
  discountAmount?: number;
  subtotalAfterDiscount?: number;
  // Deposit invoice specific fields
  depositHT?: string;
  depositTVA?: string;
  depositTTC?: string;
  depositPercentage?: string;
  sourceQuoteNumber?: string;
}

interface PDFTemplate {
  id: string;
  type_document: string;
  nom_affiche: string;
  styles_globaux: {
    couleur_primaire?: string;
    couleur_secondaire?: string;
    couleur_texte?: string;
    police_titres?: string;
    police_corps?: string;
    taille_titres?: number;
    taille_corps?: number;
  };
  configuration: {
    afficher_logo?: boolean;
    afficher_footer?: boolean;
    afficher_header?: boolean;
    afficher_numero_page?: boolean;
    marge_haut?: number;
    marge_bas?: number;
    marge_gauche?: number;
    marge_droite?: number;
  };
  blocs: {
    id: string;
    type: string;
    label: string;
    visible: boolean;
    locked: boolean;
    customContent?: string;
  }[];
}

// Helper functions for formatting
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

// Parse HSL string to RGB
const parseHslToRgb = (hslString: string): { r: number; g: number; b: number } | null => {
  // Handle both "180 100% 45%" and "hsl(180, 100%, 45%)" formats
  const match = hslString.match(/(\d+(?:\.\d+)?)\s*,?\s*(\d+(?:\.\d+)?)%?\s*,?\s*(\d+(?:\.\d+)?)%?/);
  if (!match) return null;

  const h = parseFloat(match[1]) / 360;
  const s = parseFloat(match[2]) / 100;
  const l = parseFloat(match[3]) / 100;

  if (s === 0) {
    return { r: l, g: l, b: l };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1/6) return p + (q - p) * 6 * t;
    if (t < 1/2) return q;
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;

  return {
    r: hue2rgb(p, q, h + 1/3),
    g: hue2rgb(p, q, h),
    b: hue2rgb(p, q, h - 1/3),
  };
};

// Default Design System Colors
const getDefaultColors = () => ({
  primary: rgb(0.047, 0.773, 0.867),      // #0cc5dd cyan
  primaryDark: rgb(0.031, 0.549, 0.616),  // cyan fonce
  dark: rgb(0.059, 0.078, 0.098),         // noir profond
  black: rgb(0, 0, 0),
  white: rgb(1, 1, 1),
  gray: rgb(0.47, 0.47, 0.47),
  grayLight: rgb(0.96, 0.96, 0.96),
  grayMedium: rgb(0.78, 0.78, 0.78),
  accent: rgb(1, 0.757, 0.027),           // jaune
  success: rgb(0.157, 0.655, 0.271),      // vert
});

// Default Design constants
const getDefaultDesign = () => ({
  headerHeight: 55,
  footerHeight: 35,
  margin: 50,
  contentPadding: 15,
  articleNumberSize: 16,
  tableHeaderHeight: 18,
  tableRowHeight: 14,
});

// Build colors from template
const buildColorsFromTemplate = (template: PDFTemplate | null) => {
  const defaultColors = getDefaultColors();
  
  if (!template?.styles_globaux) return defaultColors;
  
  const styles = template.styles_globaux;
  
  // Parse primary color
  if (styles.couleur_primaire) {
    const parsed = parseHslToRgb(styles.couleur_primaire);
    if (parsed) {
      defaultColors.primary = rgb(parsed.r, parsed.g, parsed.b);
      // Derive darker version
      const darkerL = Math.max(0, parsed.g - 0.2);
      defaultColors.primaryDark = rgb(parsed.r * 0.7, darkerL, parsed.b * 0.7);
    }
  }
  
  // Parse secondary color for accent
  if (styles.couleur_secondaire) {
    const parsed = parseHslToRgb(styles.couleur_secondaire);
    if (parsed) {
      defaultColors.accent = rgb(parsed.r, parsed.g, parsed.b);
    }
  }
  
  // Parse text color
  if (styles.couleur_texte) {
    const parsed = parseHslToRgb(styles.couleur_texte);
    if (parsed) {
      defaultColors.black = rgb(parsed.r, parsed.g, parsed.b);
    }
  }
  
  return defaultColors;
};

// Build design from template
const buildDesignFromTemplate = (template: PDFTemplate | null) => {
  const defaultDesign = getDefaultDesign();
  
  if (!template?.configuration) return defaultDesign;
  
  const config = template.configuration;
  
  if (config.marge_haut) defaultDesign.headerHeight = config.marge_haut;
  if (config.marge_bas) defaultDesign.footerHeight = config.marge_bas;
  if (config.marge_gauche || config.marge_droite) {
    defaultDesign.margin = config.marge_gauche || config.marge_droite || 50;
  }
  
  return defaultDesign;
};

// Replace variables in text content
const replaceVariables = (text: string, context: Record<string, string>): string => {
  let result = text;
  for (const [key, value] of Object.entries(context)) {
    const regex = new RegExp(`\\{${key}\\}`, 'g');
    result = result.replace(regex, value || '');
  }
  return result;
};

// Build variable context from document data
const buildVariableContext = (data: DocumentRequest): Record<string, string> => {
  const subtotalHT = data.subtotalHT ? parseFloat(data.subtotalHT) : parseFloat(data.amount || "0");
  const vatRate = data.vatRate ? parseFloat(data.vatRate) : 20;
  const vatAmount = data.vatAmount ? parseFloat(data.vatAmount) : subtotalHT * (vatRate / 100);
  const totalTTC = subtotalHT + vatAmount;
  
  return {
    // Client
    client_name: data.recipientName || '',
    client_company: data.recipientCompany || '',
    client_email: data.recipientEmail || '',
    client_address: data.recipientAddress || '',
    client_representative: data.recipientRepresentative || '',
    client_function: data.recipientFunction || '',
    client_legal_form: data.recipientLegalForm || '',
    
    // Document
    document_number: data.documentNumber || '',
    document_type: documentTypeLabels[data.documentType] || data.documentType,
    
    // Dates
    date_emission: formatDate(new Date()),
    date_jour: formatDate(new Date()),
    date_echeance: '',
    date_debut: data.startDate || '',
    date_fin: data.endDate || '',
    
    // Montants
    montant_ht: `${formatNumber(subtotalHT, 2)} EUR`,
    montant_tva: `${formatNumber(vatAmount, 2)} EUR`,
    montant_ttc: `${formatNumber(totalTTC, 2)} EUR`,
    taux_tva: `${vatRate}%`,
    
    // Entreprise
    entreprise_name: 'Miweha.ai',
    entreprise_address: '50 avenue des Champs-Elysees, 75008 Paris',
    entreprise_siret: 'En cours d\'obtention',
    entreprise_tva: 'FR00000000000',
    entreprise_email: 'contact@miweha.ai',
    entreprise_phone: '',
    
    // Autres
    validite_jours: data.validityDays || '30',
    conditions_paiement: data.paymentTerms || '',
    description: data.description || '',
    annee: new Date().getFullYear().toString(),
  };
};

// Get custom content for a block type from template
const getBlockContent = (template: PDFTemplate | null, blockType: string, context: Record<string, string>): string | null => {
  if (!template?.blocs) return null;
  
  const block = template.blocs.find(b => b.type === blockType && b.visible !== false);
  if (!block?.customContent) return null;
  
  return replaceVariables(block.customContent, context);
};

// Check if a block is visible in template
const isBlockVisible = (template: PDFTemplate | null, blockType: string): boolean => {
  if (!template?.blocs) return true;
  
  const block = template.blocs.find(b => b.type === blockType);
  return block?.visible !== false;
};

// Fonction pour récupérer le logo depuis Supabase Storage
async function fetchLogoFromStorage(supabase: any): Promise<Uint8Array | null> {
  try {
    const { data, error } = await supabase.storage
      .from('assets')
      .download('logo-miweha.svg');
    
    if (error || !data) {
      console.log('Logo not found in storage, using text fallback:', error?.message);
      return null;
    }
    
    const arrayBuffer = await data.arrayBuffer();
    console.log('Logo fetched from storage, size:', arrayBuffer.byteLength);
    return new Uint8Array(arrayBuffer);
  } catch (e) {
    console.log('Error fetching logo from storage:', e);
    return null;
  }
}

// Fetch PDF template from database
async function fetchPDFTemplate(supabase: any, documentType: string): Promise<PDFTemplate | null> {
  try {
    const { data, error } = await supabase
      .from('modeles_pdf')
      .select('*')
      .eq('type_document', documentType)
      .eq('actif', true)
      .order('updated_at', { ascending: false })
      .limit(1)
      .single();
    
    if (error) {
      console.log('No template found for document type:', documentType, error?.message);
      return null;
    }
    
    console.log('Template found:', data?.nom_affiche);
    return data as PDFTemplate;
  } catch (e) {
    console.log('Error fetching PDF template:', e);
    return null;
  }
}

// Generate document reference number
const generateDocRef = (docType: string): string => {
  return `${docType.toUpperCase()}-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
};

async function generatePDF(data: DocumentRequest, logoBytes: Uint8Array | null, template: PDFTemplate | null): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  
  // Build colors and design from template
  const COLORS = buildColorsFromTemplate(template);
  const DESIGN = buildDesignFromTemplate(template);
  const variableContext = buildVariableContext(data);
  
  // Check template configuration
  const showLogo = template?.configuration?.afficher_logo !== false;
  const showHeader = template?.configuration?.afficher_header !== false;
  const showFooter = template?.configuration?.afficher_footer !== false;
  const showPageNumbers = template?.configuration?.afficher_numero_page !== false;
  
  // Essayer d'intégrer le logo depuis les bytes fournis
  let logoImage = null;
  if (logoBytes && showLogo) {
    try {
      logoImage = await pdfDoc.embedPng(logoBytes);
      console.log('Logo embedded successfully in PDF');
    } catch (e) {
      console.log('Error embedding logo, using text fallback:', e);
    }
  }
  
  const pageWidth = 595; // A4
  const pageHeight = 842;
  const margin = DESIGN.margin;
  const contentWidth = pageWidth - 2 * margin;
  const bottomMargin = DESIGN.footerHeight + 25;
  const docRef = generateDocRef(data.documentType);
  let articleCounter = 0;
  
  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - DESIGN.headerHeight - 30;
  
  // ==================== ENHANCED HEADER ====================
  const addHeader = (page: typeof currentPage) => {
    if (!showHeader) return;
    
    // Top accent bar (cyan)
    page.drawRectangle({
      x: 0,
      y: pageHeight - 5,
      width: pageWidth,
      height: 5,
      color: COLORS.primary,
    });
    
    // Dark header background
    page.drawRectangle({
      x: 0,
      y: pageHeight - DESIGN.headerHeight - 5,
      width: pageWidth,
      height: DESIGN.headerHeight,
      color: COLORS.dark,
    });
    
    // Logo
    const logoX = margin;
    const logoY = pageHeight - DESIGN.headerHeight - 2;
    const logoSize = 42;
    
    if (logoImage && showLogo) {
      page.drawImage(logoImage, {
        x: logoX,
        y: logoY,
        width: logoSize,
        height: logoSize,
      });
    } else if (showLogo) {
      // Fallback: draw simple logo
      page.drawRectangle({
        x: logoX,
        y: logoY,
        width: logoSize,
        height: logoSize,
        color: COLORS.dark,
        borderColor: COLORS.primary,
        borderWidth: 2,
      });
      page.drawText("ai", {
        x: logoX + 10,
        y: logoY + 15,
        size: 22,
        font: helveticaBold,
        color: COLORS.primary,
      });
    }
    
    // Company name
    page.drawText("Miweha.ai", {
      x: logoX + logoSize + 15,
      y: pageHeight - 30,
      size: 18,
      font: helveticaBold,
      color: COLORS.primary,
    });
    
    // Tagline
    page.drawText("L'IA au service de votre performance", {
      x: logoX + logoSize + 15,
      y: pageHeight - 44,
      size: 9,
      font: helvetica,
      color: COLORS.white,
    });
    
    // Contact info
    page.drawText("50 avenue des Champs-Elysees, 75008 Paris", {
      x: logoX + logoSize + 15,
      y: pageHeight - 56,
      size: 8,
      font: helvetica,
      color: COLORS.gray,
    });
    
    // Document reference (right side)
    page.drawText(`Ref: ${docRef}`, {
      x: pageWidth - margin - helveticaBold.widthOfTextAtSize(`Ref: ${docRef}`, 9),
      y: pageHeight - 30,
      size: 9,
      font: helveticaBold,
      color: COLORS.primary,
    });
    
    const dateStr = formatDate(new Date());
    page.drawText(dateStr, {
      x: pageWidth - margin - helvetica.widthOfTextAtSize(dateStr, 8),
      y: pageHeight - 44,
      size: 8,
      font: helvetica,
      color: COLORS.gray,
    });
    
    // Decorative line under header
    page.drawLine({
      start: { x: margin, y: pageHeight - DESIGN.headerHeight - 10 },
      end: { x: pageWidth - margin, y: pageHeight - DESIGN.headerHeight - 10 },
      thickness: 1,
      color: COLORS.primary,
    });
  };
  
  // ==================== ENHANCED FOOTER ====================
  const addFooter = (page: typeof currentPage, pageNum: number, totalPages: number) => {
    if (!showFooter) return;
    
    const footerY = DESIGN.footerHeight;
    
    // Footer separator line
    page.drawLine({
      start: { x: margin, y: footerY + 15 },
      end: { x: pageWidth - margin, y: footerY + 15 },
      thickness: 0.5,
      color: COLORS.primary,
    });
    
    // Pagination with style
    if (showPageNumbers) {
      const paginationText = `${pageNum} / ${totalPages}`;
      const paginationWidth = helveticaBold.widthOfTextAtSize(paginationText, 10);
      page.drawText(paginationText, {
        x: (pageWidth - paginationWidth) / 2,
        y: footerY + 5,
        size: 10,
        font: helveticaBold,
        color: COLORS.primary,
      });
    }
    
    // Generation date
    const genText = `Document genere le ${formatDate(new Date())} | Ref: ${docRef}`;
    const genWidth = helvetica.widthOfTextAtSize(genText, 7);
    page.drawText(genText, {
      x: (pageWidth - genWidth) / 2,
      y: footerY + 5 - (showPageNumbers ? 13 : 0),
      size: 7,
      font: helvetica,
      color: COLORS.gray,
    });
    
    // Confidentiality notice
    const confText = `Document confidentiel - Miweha.ai (c) ${new Date().getFullYear()}`;
    const confWidth = helvetica.widthOfTextAtSize(confText, 6);
    page.drawText(confText, {
      x: (pageWidth - confWidth) / 2,
      y: footerY - 8 - (showPageNumbers ? 0 : 13),
      size: 6,
      font: helvetica,
      color: COLORS.gray,
    });
  };
  
  // ==================== HELPER FUNCTIONS ====================
  
  const wrapText = (text: string, maxWidth: number, fontSize: number, font = helvetica): string[] => {
    const words = text.split(' ');
    const lines: string[] = [];
    let currentLine = '';
    
    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const width = font.widthOfTextAtSize(testLine, fontSize);
      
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
    if (y - neededSpace < bottomMargin) {
      currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
      addHeader(currentPage);
      y = pageHeight - DESIGN.headerHeight - 30;
    }
  };
  
  // Draw article with numbered square
  const addArticle = (title: string) => {
    articleCounter++;
    checkPageBreak(35);
    
    const boxSize = DESIGN.articleNumberSize;
    const boxX = margin;
    const boxY = y - 12;
    
    // Draw cyan square
    currentPage.drawRectangle({
      x: boxX,
      y: boxY,
      width: boxSize,
      height: boxSize,
      color: COLORS.primary,
    });
    
    // Article number in white
    const numText = String(articleCounter);
    const numWidth = helveticaBold.widthOfTextAtSize(numText, 10);
    currentPage.drawText(numText, {
      x: boxX + (boxSize - numWidth) / 2,
      y: boxY + 5,
      size: 10,
      font: helveticaBold,
      color: COLORS.white,
    });
    
    // Article title in cyan
    currentPage.drawText(title, {
      x: margin + boxSize + 8,
      y,
      size: 11,
      font: helveticaBold,
      color: COLORS.primary,
    });
    
    // Decorative line after title
    const titleWidth = helveticaBold.widthOfTextAtSize(title, 11);
    currentPage.drawLine({
      start: { x: margin + boxSize + 12 + titleWidth, y: y - 2 },
      end: { x: pageWidth - margin, y: y - 2 },
      thickness: 0.3,
      color: COLORS.grayMedium,
    });
    
    y -= 20;
  };
  
  // Draw subtitle
  const addSubtitle = (text: string) => {
    checkPageBreak(20);
    currentPage.drawText(text, {
      x: margin,
      y,
      size: 10,
      font: helveticaBold,
      color: COLORS.primaryDark,
    });
    y -= 15;
  };
  
  // Draw regular text
  const addText = (text: string, indent: number = 0, isBullet: boolean = false) => {
    const lines = wrapText(text, contentWidth - indent, 9);
    
    for (let i = 0; i < lines.length; i++) {
      checkPageBreak(14);
      
      if (isBullet && i === 0) {
        // Draw cyan square bullet
        currentPage.drawRectangle({
          x: margin + indent - 8,
          y: y - 2,
          width: 4,
          height: 4,
          color: COLORS.primary,
        });
      }
      
      currentPage.drawText(lines[i], {
        x: margin + indent,
        y,
        size: 9,
        font: helvetica,
        color: COLORS.black,
      });
      y -= 12;
    }
    y -= 3;
  };
  
  // Draw bold text
  const addBoldText = (text: string, indent: number = 0) => {
    const lines = wrapText(text, contentWidth - indent, 9, helveticaBold);
    
    for (const line of lines) {
      checkPageBreak(14);
      currentPage.drawText(line, {
        x: margin + indent,
        y,
        size: 9,
        font: helveticaBold,
        color: COLORS.black,
      });
      y -= 12;
    }
    y -= 3;
  };
  
  // Draw separator line
  const addSeparator = () => {
    checkPageBreak(15);
    currentPage.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.5,
      color: COLORS.primary,
    });
    y -= 15;
  };
  
  // Draw info box with colored left border
  const addInfoBox = (content: string[]) => {
    checkPageBreak(20 + content.length * 12);
    
    const boxHeight = content.length * 12 + 15;
    
    // Light gray background
    currentPage.drawRectangle({
      x: margin,
      y: y - boxHeight + 8,
      width: contentWidth,
      height: boxHeight,
      color: COLORS.grayLight,
    });
    
    // Cyan left border
    currentPage.drawRectangle({
      x: margin,
      y: y - boxHeight + 8,
      width: 4,
      height: boxHeight,
      color: COLORS.primary,
    });
    
    // Content
    let contentY = y;
    for (const line of content) {
      currentPage.drawText(line, {
        x: margin + 12,
        y: contentY,
        size: 9,
        font: helvetica,
        color: COLORS.black,
      });
      contentY -= 12;
    }
    
    y -= boxHeight + 8;
  };
  
  // Draw styled table
  const addTable = (headers: string[], rows: string[][], totals?: { label: string; value: string; isTotal?: boolean }[]) => {
    checkPageBreak(50 + rows.length * DESIGN.tableRowHeight);
    
    const colWidths = [contentWidth * 0.7, contentWidth * 0.3];
    
    // Table header with dark background
    currentPage.drawRectangle({
      x: margin,
      y: y - DESIGN.tableHeaderHeight + 5,
      width: contentWidth,
      height: DESIGN.tableHeaderHeight,
      color: COLORS.dark,
    });
    
    currentPage.drawText(headers[0], {
      x: margin + 8,
      y: y - 8,
      size: 9,
      font: helveticaBold,
      color: COLORS.primary,
    });
    
    const header1Width = helveticaBold.widthOfTextAtSize(headers[1], 9);
    currentPage.drawText(headers[1], {
      x: pageWidth - margin - 8 - header1Width,
      y: y - 8,
      size: 9,
      font: helveticaBold,
      color: COLORS.primary,
    });
    
    y -= DESIGN.tableHeaderHeight + 5;
    
    // Table rows with alternating colors
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const isEven = i % 2 === 0;
      
      checkPageBreak(DESIGN.tableRowHeight + 5);
      
      if (isEven) {
        currentPage.drawRectangle({
          x: margin,
          y: y - DESIGN.tableRowHeight + 5,
          width: contentWidth,
          height: DESIGN.tableRowHeight,
          color: COLORS.grayLight,
        });
      }
      
      currentPage.drawText(row[0], {
        x: margin + 8,
        y: y - 6,
        size: 9,
        font: helvetica,
        color: COLORS.black,
      });
      
      const valueWidth = helvetica.widthOfTextAtSize(row[1], 9);
      currentPage.drawText(row[1], {
        x: pageWidth - margin - 8 - valueWidth,
        y: y - 6,
        size: 9,
        font: helvetica,
        color: COLORS.black,
      });
      
      y -= DESIGN.tableRowHeight + 2;
    }
    
    // Totals section
    if (totals && totals.length > 0) {
      y -= 5;
      currentPage.drawLine({
        start: { x: margin + colWidths[0] - 30, y: y + 3 },
        end: { x: pageWidth - margin, y: y + 3 },
        thickness: 0.5,
        color: COLORS.grayMedium,
      });
      y -= 8;
      
      for (const total of totals) {
        checkPageBreak(18);
        
        if (total.isTotal) {
          // Highlight total row with cyan background
          currentPage.drawRectangle({
            x: margin + colWidths[0] - 40,
            y: y - 10,
            width: contentWidth - colWidths[0] + 40,
            height: 18,
            color: COLORS.primary,
          });
          
          currentPage.drawText(total.label, {
            x: margin + colWidths[0] - 30,
            y: y - 3,
            size: 10,
            font: helveticaBold,
            color: COLORS.white,
          });
          
          const totalValueWidth = helveticaBold.widthOfTextAtSize(total.value, 10);
          currentPage.drawText(total.value, {
            x: pageWidth - margin - 8 - totalValueWidth,
            y: y - 3,
            size: 10,
            font: helveticaBold,
            color: COLORS.white,
          });
          
          y -= 25;
        } else {
          currentPage.drawText(total.label, {
            x: margin + colWidths[0] - 30,
            y,
            size: 9,
            font: helvetica,
            color: COLORS.black,
          });
          
          const valWidth = helvetica.widthOfTextAtSize(total.value, 9);
          currentPage.drawText(total.value, {
            x: pageWidth - margin - 8 - valWidth,
            y,
            size: 9,
            font: helvetica,
            color: COLORS.black,
          });
          
          y -= 14;
        }
      }
    }
  };
  
  // Draw signature block with two columns
  const addSignatureBlock = () => {
    if (!isBlockVisible(template, 'signature')) return;
    
    checkPageBreak(100);
    addSeparator();
    
    // Title
    const sigTitle = "SIGNATURES";
    const sigTitleWidth = helveticaBold.widthOfTextAtSize(sigTitle, 12);
    currentPage.drawText(sigTitle, {
      x: (pageWidth - sigTitleWidth) / 2,
      y,
      size: 12,
      font: helveticaBold,
      color: COLORS.primary,
    });
    y -= 15;
    
    // Date line
    currentPage.drawText(`Fait a Paris, le ${formatDate(new Date())}`, {
      x: margin,
      y,
      size: 9,
      font: helvetica,
      color: COLORS.black,
    });
    y -= 25;
    
    const colWidth = (contentWidth - 30) / 2;
    const signY = y;
    
    // Left column - Miweha.ai
    const leftX = margin;
    
    // Box header
    currentPage.drawRectangle({
      x: leftX,
      y: signY - 20,
      width: colWidth,
      height: 25,
      color: COLORS.primary,
    });
    
    const leftTitle = "Miweha.ai";
    const leftTitleWidth = helveticaBold.widthOfTextAtSize(leftTitle, 10);
    currentPage.drawText(leftTitle, {
      x: leftX + (colWidth - leftTitleWidth) / 2,
      y: signY - 10,
      size: 10,
      font: helveticaBold,
      color: COLORS.white,
    });
    
    // Left content
    currentPage.drawText("Nom : Mimouni Rubens", {
      x: leftX + 8,
      y: signY - 38,
      size: 9,
      font: helvetica,
      color: COLORS.black,
    });
    currentPage.drawText("Fonction : Directeur commercial", {
      x: leftX + 8,
      y: signY - 52,
      size: 9,
      font: helvetica,
      color: COLORS.black,
    });
    
    // Pre-signed mention
    currentPage.drawText("Lu et approuve", {
      x: leftX + 8,
      y: signY - 72,
      size: 8,
      font: helveticaBold,
      color: COLORS.primaryDark,
    });
    
    // Signature area with dashed border
    currentPage.drawRectangle({
      x: leftX + 8,
      y: signY - 115,
      width: colWidth - 16,
      height: 35,
      borderColor: COLORS.grayMedium,
      borderWidth: 1,
    });
    
    // Right column - Client
    const rightX = margin + colWidth + 30;
    
    // Box header
    currentPage.drawRectangle({
      x: rightX,
      y: signY - 20,
      width: colWidth,
      height: 25,
      color: COLORS.primary,
    });
    
    const rightTitle = "Partie Cocontractante";
    const rightTitleWidth = helveticaBold.widthOfTextAtSize(rightTitle, 10);
    currentPage.drawText(rightTitle, {
      x: rightX + (colWidth - rightTitleWidth) / 2,
      y: signY - 10,
      size: 10,
      font: helveticaBold,
      color: COLORS.white,
    });
    
    // Right content
    currentPage.drawText(`Nom : ${data.recipientRepresentative || data.recipientName}`, {
      x: rightX + 8,
      y: signY - 38,
      size: 9,
      font: helvetica,
      color: COLORS.black,
    });
    currentPage.drawText("Fonction : _______________________", {
      x: rightX + 8,
      y: signY - 52,
      size: 9,
      font: helvetica,
      color: COLORS.black,
    });
    
    // Pre-signed mention
    currentPage.drawText("Lu et approuve", {
      x: rightX + 8,
      y: signY - 72,
      size: 8,
      font: helveticaBold,
      color: COLORS.primaryDark,
    });
    
    // Signature area
    currentPage.drawRectangle({
      x: rightX + 8,
      y: signY - 115,
      width: colWidth - 16,
      height: 35,
      borderColor: COLORS.grayMedium,
      borderWidth: 1,
    });
    
    // Vertical separator
    currentPage.drawLine({
      start: { x: pageWidth / 2, y: signY + 5 },
      end: { x: pageWidth / 2, y: signY - 120 },
      thickness: 0.5,
      color: COLORS.grayMedium,
    });
    
    y = signY - 130;
  };
  
  // Add custom block content if available
  const addCustomBlockContent = (blockType: string, defaultContent?: () => void) => {
    const customContent = getBlockContent(template, blockType, variableContext);
    
    if (customContent) {
      // Split by newlines and add each line
      const lines = customContent.split('\n');
      for (const line of lines) {
        if (line.trim()) {
          addText(line.trim());
        }
      }
    } else if (defaultContent) {
      defaultContent();
    }
  };
  
  // ==================== ADD FIRST HEADER ====================
  addHeader(currentPage);
  
  // Document title
  const docLabel = documentTypeLabels[data.documentType] || data.documentType;
  const titleText = docLabel.toUpperCase();
  const titleWidth = helveticaBold.widthOfTextAtSize(titleText, 16);
  
  currentPage.drawText(titleText, {
    x: (pageWidth - titleWidth) / 2,
    y,
    size: 16,
    font: helveticaBold,
    color: COLORS.primary,
  });
  y -= 30;
  
  // ==================== GENERATE CONTENT BASED ON TYPE ====================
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
  }
  
  // Add signature block
  addSignatureBlock();
  
  // Add legal mentions if visible
  if (isBlockVisible(template, 'legal_mentions')) {
    const legalContent = getBlockContent(template, 'legal_mentions', variableContext);
    if (legalContent) {
      addSeparator();
      addText(legalContent, 0);
    }
  }
  
  // Add footers to all pages
  const pages = pdfDoc.getPages();
  pages.forEach((page, index) => {
    addFooter(page, index + 1, pages.length);
  });
  
  return await pdfDoc.save();
  
  // ==================== DOCUMENT TYPE GENERATORS ====================
  
  function generateNDAPDF() {
    const nonSolicitationAmount = data.nonSolicitationAmount || "30000";
    
    // Info box with parties
    addInfoBox([
      "Miweha.ai",
      "50 avenue des Champs-Elysees, 75008 Paris",
      "SIREN en cours d'obtention",
      "Representee par Mimouni Rubens, Directeur commercial",
    ]);
    
    addBoldText("Entre les soussignes :");
    y -= 5;
    
    addText("1. Miweha.ai,", 5);
    addText("Societe SAS, situee 50 avenue des Champs-Elysees, 75008 Paris, en cours d'immatriculation au RCS de Paris, representee par Mimouni Rubens, en qualite de Directeur commercial,", 15);
    addText("(ci-apres denommee \"la Partie Divulgatrice\" ou \"Miweha.ai\"),", 15);
    y -= 5;
    
    addText(`2. ${data.recipientCompany || data.recipientName},`, 5);
    addText(`${data.recipientLegalForm || "Societe"}, dont le siege / domicile est situe ${data.recipientAddress || "[Adresse]"}, representee par ${data.recipientRepresentative || data.recipientName}, en qualite de ${data.recipientFunction || "[Fonction]"},`, 15);
    addText("(ci-apres denommee \"la Partie Receptrice\"),", 15);
    y -= 5;
    addText("Ensemble designees les Parties.");
    y -= 10;
    
    addArticle("Objet du present accord");
    addText("Le present accord a pour objet de definir les conditions dans lesquelles Miweha.ai communique des informations confidentielles dans le cadre de :");
    addText(data.projectDescription || "[Finalite de l'accord]", 15);
    addText("Les Parties reconnaissent que cet echange necessite un niveau eleve de protection et d'engagement.");
    
    addArticle("Definition des Informations Confidentielles");
    addText("Sont considerees comme Informations Confidentielles toutes donnees, quelle qu'en soit la forme (orale, ecrite, electronique, visuelle), notamment :");
    addText("donnees techniques, algorithmes, modeles IA, prompts, scripts, architectures logicielles", 20, true);
    addText("documents internes, process metier, roadmaps, schemas, presentations", 20, true);
    addText("informations commerciales, strategiques, financieres, marketing", 20, true);
    addText("donnees relatives aux clients, prospects, partenaires, prix, conditions commerciales", 20, true);
    addText("identifiants, acces, environnements de test, API keys, tokens", 20, true);
    addText("toute donnee personnelle au sens du RGPD", 20, true);
    
    addArticle("Obligations de la Partie Receptrice");
    addSubtitle("3.1. Confidentialite stricte");
    addText("ne divulguer aucune Information Confidentielle a des tiers, sauf autorisation ecrite", 20, true);
    addText("n'utiliser ces informations qu'aux fins strictes du present accord", 20, true);
    addText("ne pas exploiter ces informations pour son propre compte ou celui d'un tiers", 20, true);
    
    addSubtitle("3.2. Securite et protection");
    addText("La Partie Receptrice mettra en oeuvre toutes les mesures techniques et organisationnelles necessaires.", 10);
    
    addArticle("Duree de l'obligation de confidentialite");
    addText("La presente obligation demeure en vigueur pendant 10 ans apres la fin de la relation.");
    addText("Les donnees qualifiees de secrets d'affaires sont protegees sans limite de duree.");
    
    addArticle("Non-sollicitation");
    addText("Pendant la duree du present accord et 12 mois apres, la Partie Receptrice s'interdit de solliciter, debaucher ou tenter de recruter tout salarie, consultant ou partenaire de Miweha.ai.");
    addBoldText(`Indemnite forfaitaire en cas de violation : ${formatNumber(parseFloat(nonSolicitationAmount))} euros.`);
    
    addArticle("Droit applicable");
    addText("Le present accord est soumis au droit francais. Tout litige sera porte devant les tribunaux competents de Paris.");
  }
  
  function generateQuoteInvoicePDF(isInvoice: boolean) {
    // Use provided values or calculate from amount
    const subtotalHT = data.subtotalHT ? parseFloat(data.subtotalHT) : parseFloat(data.amount || "0");
    const vatRate = data.vatRate ? parseFloat(data.vatRate) : 20;
    
    // Handle discount
    const hasDiscount = data.discountAmount && data.discountAmount > 0;
    const discountAmount = data.discountAmount || 0;
    const subtotalAfterDiscount = data.subtotalAfterDiscount || subtotalHT;
    
    // VAT is calculated on subtotal after discount
    const vatAmount = data.vatAmount ? parseFloat(data.vatAmount) : subtotalAfterDiscount * (vatRate / 100);
    const totalTTC = subtotalAfterDiscount + vatAmount;
    
    // Recipient info box
    addInfoBox([
      `Destinataire: ${data.recipientName}`,
      data.recipientCompany ? `Societe: ${data.recipientCompany}` : "",
      `Email: ${data.recipientEmail}`,
      data.documentNumber ? `Reference: ${data.documentNumber}` : "",
    ].filter(Boolean));
    
    // If we have line items, display them properly
    if (data.lineItems && data.lineItems.length > 0) {
      addArticle("Detail des prestations");
      
      // Table header
      checkPageBreak(50);
      const colWidths = {
        desc: contentWidth * 0.50,
        pu: contentWidth * 0.15,
        qty: contentWidth * 0.10,
        unit: contentWidth * 0.10,
        total: contentWidth * 0.15,
      };
      
      // Header row
      currentPage.drawRectangle({
        x: margin,
        y: y - DESIGN.tableHeaderHeight + 5,
        width: contentWidth,
        height: DESIGN.tableHeaderHeight,
        color: COLORS.dark,
      });
      
      let headerX = margin + 5;
      currentPage.drawText("Description", { x: headerX, y: y - 8, size: 8, font: helveticaBold, color: COLORS.primary });
      headerX += colWidths.desc;
      currentPage.drawText("P.U. HT", { x: headerX, y: y - 8, size: 8, font: helveticaBold, color: COLORS.primary });
      headerX += colWidths.pu;
      currentPage.drawText("Qte", { x: headerX, y: y - 8, size: 8, font: helveticaBold, color: COLORS.primary });
      headerX += colWidths.qty;
      currentPage.drawText("Unite", { x: headerX, y: y - 8, size: 8, font: helveticaBold, color: COLORS.primary });
      headerX += colWidths.unit;
      const totalHeader = "Total HT";
      const totalHeaderWidth = helveticaBold.widthOfTextAtSize(totalHeader, 8);
      currentPage.drawText(totalHeader, { x: pageWidth - margin - 5 - totalHeaderWidth, y: y - 8, size: 8, font: helveticaBold, color: COLORS.primary });
      
      y -= DESIGN.tableHeaderHeight + 3;
      
      // Line items
      for (let i = 0; i < data.lineItems.length; i++) {
        const item = data.lineItems[i];
        const lineTotal = (item.quantity || 1) * (item.unitPrice || 0);
        const isEven = i % 2 === 0;
        
        // Wrap description text
        const descMaxWidth = colWidths.desc - 10;
        const descLines: string[] = [];
        const words = (item.description || "Prestation").split(" ");
        let currentLine = "";
        
        for (const word of words) {
          const testLine = currentLine ? `${currentLine} ${word}` : word;
          const testWidth = helvetica.widthOfTextAtSize(testLine, 8);
          if (testWidth > descMaxWidth && currentLine) {
            descLines.push(currentLine);
            currentLine = word;
          } else {
            currentLine = testLine;
          }
        }
        if (currentLine) descLines.push(currentLine);
        
        const rowHeight = Math.max(DESIGN.tableRowHeight, descLines.length * 10 + 4);
        
        checkPageBreak(rowHeight + 5);
        
        // Row background
        if (isEven) {
          currentPage.drawRectangle({
            x: margin,
            y: y - rowHeight + 5,
            width: contentWidth,
            height: rowHeight,
            color: COLORS.grayLight,
          });
        }
        
        // Description (multi-line)
        let descY = y - 6;
        for (const line of descLines) {
          currentPage.drawText(line, { x: margin + 5, y: descY, size: 8, font: helvetica, color: COLORS.black });
          descY -= 10;
        }
        
        // Other columns (centered vertically)
        const centerY = y - rowHeight / 2 - 2;
        let colX = margin + colWidths.desc;
        
        currentPage.drawText(`${formatNumber(item.unitPrice || 0, 2)} EUR`, { x: colX, y: centerY, size: 8, font: helvetica, color: COLORS.black });
        colX += colWidths.pu;
        
        currentPage.drawText(String(item.quantity || 1), { x: colX, y: centerY, size: 8, font: helvetica, color: COLORS.black });
        colX += colWidths.qty;
        
        const unitLabel = item.unit || "forfait";
        currentPage.drawText(unitLabel, { x: colX, y: centerY, size: 8, font: helvetica, color: COLORS.black });
        
        const totalText = `${formatNumber(lineTotal, 2)} EUR`;
        const totalWidth = helvetica.widthOfTextAtSize(totalText, 8);
        currentPage.drawText(totalText, { x: pageWidth - margin - 5 - totalWidth, y: centerY, size: 8, font: helvetica, color: COLORS.black });
        
        y -= rowHeight + 2;
      }
      
      // Totals section
      y -= 8;
      currentPage.drawLine({
        start: { x: margin + colWidths.desc, y: y + 5 },
        end: { x: pageWidth - margin, y: y + 5 },
        thickness: 0.5,
        color: COLORS.grayMedium,
      });
      y -= 10;
      
      const totalsX = margin + colWidths.desc + 20;
      
      // Check if this is a deposit invoice with deposit amounts
      const isDepositInvoice = data.documentType === "deposit_invoice" && data.depositHT;
      
      if (isDepositInvoice) {
        // Source quote reference
        if (data.sourceQuoteNumber) {
          currentPage.drawText(`Ref. devis : ${data.sourceQuoteNumber}`, { x: totalsX, y, size: 8, font: helvetica, color: COLORS.gray });
          y -= 12;
        }
        
        // Original quote totals
        currentPage.drawText("Total devis HT", { x: totalsX, y, size: 9, font: helvetica, color: COLORS.black });
        const htText = `${formatNumber(subtotalHT, 2)} EUR`;
        const htWidth = helvetica.widthOfTextAtSize(htText, 9);
        currentPage.drawText(htText, { x: pageWidth - margin - 5 - htWidth, y, size: 9, font: helvetica, color: COLORS.black });
        y -= 12;
        
        currentPage.drawText(`TVA devis (${vatRate}%)`, { x: totalsX, y, size: 9, font: helvetica, color: COLORS.black });
        const tvaText = `${formatNumber(vatAmount, 2)} EUR`;
        const tvaWidth = helvetica.widthOfTextAtSize(tvaText, 9);
        currentPage.drawText(tvaText, { x: pageWidth - margin - 5 - tvaWidth, y, size: 9, font: helvetica, color: COLORS.black });
        y -= 12;
        
        currentPage.drawText("Total devis TTC", { x: totalsX, y, size: 9, font: helvetica, color: COLORS.black });
        const quoteTtcText = `${formatNumber(totalTTC, 2)} EUR`;
        const quoteTtcWidth = helvetica.widthOfTextAtSize(quoteTtcText, 9);
        currentPage.drawText(quoteTtcText, { x: pageWidth - margin - 5 - quoteTtcWidth, y, size: 9, font: helvetica, color: COLORS.black });
        y -= 18;
        
        // Separator
        currentPage.drawLine({
          start: { x: totalsX - 10, y: y + 5 },
          end: { x: pageWidth - margin, y: y + 5 },
          thickness: 0.5,
          color: COLORS.primary,
        });
        y -= 12;
        
        // Deposit percentage if available
        if (data.depositPercentage) {
          currentPage.drawText(`Acompte demande (${data.depositPercentage}%)`, { x: totalsX, y, size: 9, font: helveticaBold, color: COLORS.primaryDark });
          y -= 14;
        }
        
        // Deposit amounts
        const depositHT = parseFloat(data.depositHT || "0");
        const depositTVA = parseFloat(data.depositTVA || "0");
        const depositTTC = parseFloat(data.depositTTC || "0");
        
        currentPage.drawText("Montant acompte HT", { x: totalsX, y, size: 9, font: helveticaBold, color: COLORS.black });
        const depHtText = `${formatNumber(depositHT, 2)} EUR`;
        const depHtWidth = helveticaBold.widthOfTextAtSize(depHtText, 9);
        currentPage.drawText(depHtText, { x: pageWidth - margin - 5 - depHtWidth, y, size: 9, font: helveticaBold, color: COLORS.black });
        y -= 12;
        
        currentPage.drawText(`TVA acompte (${vatRate}%)`, { x: totalsX, y, size: 9, font: helvetica, color: COLORS.black });
        const depTvaText = `${formatNumber(depositTVA, 2)} EUR`;
        const depTvaWidth = helvetica.widthOfTextAtSize(depTvaText, 9);
        currentPage.drawText(depTvaText, { x: pageWidth - margin - 5 - depTvaWidth, y, size: 9, font: helvetica, color: COLORS.black });
        y -= 14;
        
        // Total TTC deposit with highlight
        currentPage.drawRectangle({
          x: totalsX - 10,
          y: y - 8,
          width: pageWidth - margin - totalsX + 10,
          height: 20,
          color: COLORS.primary,
        });
        
        currentPage.drawText("ACOMPTE A PAYER TTC", { x: totalsX, y: y + 2, size: 10, font: helveticaBold, color: COLORS.white });
        const depTtcText = `${formatNumber(depositTTC, 2)} EUR`;
        const depTtcWidth = helveticaBold.widthOfTextAtSize(depTtcText, 10);
        currentPage.drawText(depTtcText, { x: pageWidth - margin - 5 - depTtcWidth, y: y + 2, size: 10, font: helveticaBold, color: COLORS.white });
      } else {
        // Standard invoice/quote totals
        currentPage.drawText("Sous-total HT", { x: totalsX, y, size: 9, font: helvetica, color: COLORS.black });
        const htText = `${formatNumber(subtotalHT, 2)} EUR`;
        const htWidth = helvetica.widthOfTextAtSize(htText, 9);
        currentPage.drawText(htText, { x: pageWidth - margin - 5 - htWidth, y, size: 9, font: helvetica, color: COLORS.black });
        y -= 14;
        
        // Display discount if applicable
        if (hasDiscount) {
          // Discount label with type
          const discountLabel = data.discountType === "percentage" 
            ? `Remise (-${data.discountValue}%)`
            : `Remise`;
          currentPage.drawText(discountLabel, { x: totalsX, y, size: 9, font: helvetica, color: rgb(0.8, 0.2, 0.2) });
          const discountText = `-${formatNumber(discountAmount, 2)} EUR`;
          const discountWidth = helvetica.widthOfTextAtSize(discountText, 9);
          currentPage.drawText(discountText, { x: pageWidth - margin - 5 - discountWidth, y, size: 9, font: helvetica, color: rgb(0.8, 0.2, 0.2) });
          y -= 14;
          
          // Subtotal after discount
          currentPage.drawText("Sous-total après remise", { x: totalsX, y, size: 9, font: helveticaBold, color: COLORS.black });
          const afterDiscountText = `${formatNumber(subtotalAfterDiscount, 2)} EUR`;
          const afterDiscountWidth = helveticaBold.widthOfTextAtSize(afterDiscountText, 9);
          currentPage.drawText(afterDiscountText, { x: pageWidth - margin - 5 - afterDiscountWidth, y, size: 9, font: helveticaBold, color: COLORS.black });
          y -= 14;
        }
        
        // TVA
        currentPage.drawText(`TVA (${vatRate}%)`, { x: totalsX, y, size: 9, font: helvetica, color: COLORS.black });
        const tvaText = `${formatNumber(vatAmount, 2)} EUR`;
        const tvaWidth = helvetica.widthOfTextAtSize(tvaText, 9);
        currentPage.drawText(tvaText, { x: pageWidth - margin - 5 - tvaWidth, y, size: 9, font: helvetica, color: COLORS.black });
        y -= 14;
        
        // Total TTC with highlight
        currentPage.drawRectangle({
          x: totalsX - 10,
          y: y - 8,
          width: pageWidth - margin - totalsX + 10,
          height: 20,
          color: COLORS.primary,
        });
        
        currentPage.drawText("TOTAL TTC", { x: totalsX, y: y + 2, size: 10, font: helveticaBold, color: COLORS.white });
        const ttcText = `${formatNumber(totalTTC, 2)} EUR`;
        const ttcWidth = helveticaBold.widthOfTextAtSize(ttcText, 10);
        currentPage.drawText(ttcText, { x: pageWidth - margin - 5 - ttcWidth, y: y + 2, size: 10, font: helveticaBold, color: COLORS.white });
      }
      
      y -= 30;
    } else {
      // Fallback to simple description
      addArticle("Description");
      addText(data.description || "Prestation de services");
      y -= 10;
      
      addArticle("Detail de la prestation");
      addTable(
        ["Description", "Montant"],
        [
          [data.description || "Prestation de services IA", `${formatNumber(subtotalHT, 2)} EUR`],
        ],
        [
          { label: "Montant HT", value: `${formatNumber(subtotalHT, 2)} EUR` },
          { label: `TVA (${vatRate}%)`, value: `${formatNumber(vatAmount, 2)} EUR` },
          { label: "Total TTC", value: `${formatNumber(totalTTC, 2)} EUR`, isTotal: true },
        ]
      );
    }
    
    // Payment terms - check for custom content
    if (isBlockVisible(template, 'payment_terms')) {
      const customPaymentTerms = getBlockContent(template, 'payment_terms', variableContext);
      if (customPaymentTerms) {
        addArticle("Conditions de paiement");
        addText(customPaymentTerms);
      } else if (data.paymentTerms) {
        addArticle("Conditions de paiement");
        addText(data.paymentTerms);
      }
    } else if (data.paymentTerms) {
      addArticle("Conditions de paiement");
      addText(data.paymentTerms);
    }
    
    // Validity - check for custom content
    if (!isInvoice && isBlockVisible(template, 'validity')) {
      const customValidity = getBlockContent(template, 'validity', variableContext);
      if (customValidity) {
        addArticle("Validite");
        addText(customValidity);
      } else if (data.validityDays) {
        addArticle("Validite");
        addText(`Ce devis est valable ${data.validityDays} jours a compter de sa date d'emission.`);
      }
    } else if (!isInvoice && data.validityDays) {
      addArticle("Validite");
      addText(`Ce devis est valable ${data.validityDays} jours a compter de sa date d'emission.`);
    }
    
    // Notes - check for custom content
    if (isBlockVisible(template, 'notes')) {
      const customNotes = getBlockContent(template, 'notes', variableContext);
      if (customNotes) {
        addArticle("Notes");
        addText(customNotes);
      }
    }
  }
  
  function generateContractPDF(isSupport: boolean) {
    // Parties info
    addInfoBox([
      "Miweha.ai",
      "50 avenue des Champs-Elysees, 75008 Paris",
      "Representee par Mimouni Rubens, Directeur commercial",
    ]);
    
    addInfoBox([
      `Client: ${data.recipientName}${data.recipientCompany ? ` - ${data.recipientCompany}` : ""}`,
      `Email: ${data.recipientEmail}`,
    ]);
    
    addArticle("Objet du contrat");
    addText(data.serviceDescription || "Prestation d'accompagnement en intelligence artificielle");
    y -= 10;
    
    if (data.startDate || data.endDate) {
      addArticle("Duree");
      if (data.startDate) addText(`Date de debut : ${data.startDate}`);
      if (data.endDate) addText(`Date de fin : ${data.endDate}`);
    }
    
    if (data.amount) {
      addArticle("Remuneration");
      const amountHT = parseFloat(data.amount);
      const tva = amountHT * 0.20;
      const totalTTC = amountHT + tva;
      
      addTable(
        ["Description", "Montant"],
        [
          [data.serviceDescription || "Prestation de services", `${formatNumber(amountHT, 2)} EUR`],
        ],
        [
          { label: "Montant HT", value: `${formatNumber(amountHT, 2)} EUR` },
          { label: "TVA (20%)", value: `${formatNumber(tva, 2)} EUR` },
          { label: "Total TTC", value: `${formatNumber(totalTTC, 2)} EUR`, isTotal: true },
        ]
      );
      
      if (data.paymentSchedule) {
        addText(`Echeancier : ${data.paymentSchedule}`);
      }
    }
    
    addArticle("Confidentialite");
    addText("Les parties s'engagent a respecter une stricte confidentialite concernant toutes les informations echangees dans le cadre de ce contrat.");
  }
  
  function generateBPIPDF() {
    addInfoBox([
      `Projet: ${data.projectName || "A definir"}`,
      `Porteur: ${data.recipientName}${data.recipientCompany ? ` - ${data.recipientCompany}` : ""}`,
    ]);
    
    if (data.objectives) {
      addArticle("Objectifs du projet");
      addText(data.objectives);
    }
    
    addArticle("Financement demande");
    addText(`Montant : ${data.fundingAmount ? formatNumber(parseFloat(data.fundingAmount)) + " euros" : "A definir"}`);
    addText(`Duree du projet : ${data.projectDuration || "A definir"}`);
    
    addArticle("Accompagnement Miweha.ai");
    addText("Miweha.ai s'engage a accompagner le porteur de projet dans sa demarche aupres de BPI France, notamment pour :");
    addText("La constitution du dossier de demande de financement", 20, true);
    addText("La definition des objectifs et jalons du projet", 20, true);
    addText("L'accompagnement technique sur les aspects IA", 20, true);
    addText("Le suivi et reporting aupres de BPI France", 20, true);
  }
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Non autorise");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      throw new Error("Non autorise");
    }

    const { data: roleData } = await supabase
      .rpc("has_role", { _user_id: user.id, _role: "admin" });

    if (!roleData) {
      throw new Error("Droits d'administration requis");
    }

    const documentData: DocumentRequest = await req.json();
    console.log("Generating PDF document:", documentData.documentType, "for:", documentData.recipientEmail);

    // Récupérer le logo depuis Storage
    const logoBytes = await fetchLogoFromStorage(supabase);
    
    // Récupérer le template PDF personnalisé
    const template = await fetchPDFTemplate(supabase, documentData.documentType);
    if (template) {
      console.log("Using custom template:", template.nom_affiche);
    } else {
      console.log("No custom template found, using default styling");
    }

    // Generate PDF with logo and template
    const pdfBytes = await generatePDF(documentData, logoBytes, template);
    const pdfBase64 = btoa(String.fromCharCode(...pdfBytes));
    
    const documentLabel = documentTypeLabels[documentData.documentType] || documentData.documentType;
    const documentIdentifier = documentData.documentNumber || documentData.recipientName.replace(/\s+/g, "_");
    const filename = `Miweha_${documentLabel}_${documentIdentifier}.pdf`;

    console.log("PDF generated, sending email with attachment...");

    // Send email with PDF attachment using Resend
    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Miweha.ai <contact@miweha.ai>",
        to: [documentData.recipientEmail],
        subject: `${documentLabel} - Miweha.ai`,
        html: `
          <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <div style="display: inline-block; background: #000; border-radius: 12px; padding: 15px 20px; border: 1px solid rgba(12, 197, 221, 0.4);">
                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 64 64" fill="none" role="img" aria-label="Miweha.ai" style="vertical-align: middle;"><g transform="translate(8 8)"><polygon points="24,0 48,24 24,48 0,24" fill="none" stroke="#0cc5dd" stroke-width="2.4"/><line x1="24" y1="0" x2="24" y2="48" stroke="#0cc5dd" stroke-width="1.2" opacity="0.7"/><line x1="0" y1="24" x2="48" y2="24" stroke="#0cc5dd" stroke-width="1.2" opacity="0.7"/><polygon points="24,8 40,24 24,40 8,24" fill="#0cc5dd" opacity="0.22"/></g></svg>
                <span style="font-family: 'Helvetica Neue', Arial, sans-serif; font-weight: 600; color: #fff; font-size: 18px; margin-left: 8px;">Miweha.ai</span>
              </div>
            </div>
            
            <p style="color: #333; font-size: 16px; line-height: 1.6;">Bonjour ${documentData.recipientName},</p>
            
            <p style="color: #333; font-size: 16px; line-height: 1.6;">
              Veuillez trouver ci-joint votre <strong>${documentLabel.toLowerCase()}</strong>.
            </p>
            
            <p style="color: #333; font-size: 16px; line-height: 1.6;">
              Pour valider ce document, rendez-vous sur votre 
              <a href="https://miweha.ai/client/dashboard" style="color: #0cc5dd; font-weight: 600;">espace client</a> 
              afin de le signer électroniquement.
            </p>
            
            <div style="margin-top: 40px; padding-top: 20px; border-top: 2px solid #0cc5dd;">
              <p style="margin: 0 0 5px 0; font-size: 14px; font-weight: 600; color: #1a1a1a;">L'équipe Miweha.ai</p>
              <p style="margin: 0 0 10px 0; font-size: 12px; color: #0cc5dd;">Votre partenaire pour la transformation IA</p>
              <p style="margin: 0; font-size: 12px; color: #666;">
                🌐 <a href="https://miweha.ai" style="color: #333; text-decoration: none;">miweha.ai</a><br/>
                ✉️ <a href="mailto:contact@miweha.ai" style="color: #333; text-decoration: none;">contact@miweha.ai</a><br/>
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
      const errorData = await emailRes.json().catch(() => ({}));
      console.error("Resend API error:", JSON.stringify(errorData));
      
      // Message d'erreur plus explicite selon le type d'erreur
      if (errorData.message?.includes("verify a domain")) {
        throw new Error("Domaine non vérifié: Pour envoyer à d'autres destinataires, veuillez vérifier un domaine sur resend.com/domains");
      }
      throw new Error(errorData.message || "Erreur lors de l'envoi de l'email");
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
      JSON.stringify({ success: true, message: "Document PDF envoye avec succes" }),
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
        status: error.message === "Non autorise" || error.message === "Droits d'administration requis" ? 401 : 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
