import { supabase } from "@/integrations/supabase/client";

export interface TemplateBlock {
  id: string;
  type: string;
  label: string;
  order: number;
  visible: boolean;
  locked: boolean;
  customContent?: string;
}

export interface TemplateStyles {
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  fontSize: number;
  headerFontSize: number;
  titleFontSize: number;
}

export interface TemplateConfig {
  showLogo: boolean;
  logoPosition: "left" | "center" | "right";
  showHeader: boolean;
  showFooter: boolean;
}

export interface PDFTemplate {
  id: string;
  type_document: string;
  nom_affiche: string;
  description: string | null;
  configuration: TemplateConfig;
  blocs: TemplateBlock[];
  styles_globaux: TemplateStyles;
  actif: boolean;
}

// Variable replacement context for custom content
export interface VariableContext {
  client_name?: string;
  client_contact?: string;
  client_email?: string;
  client_phone?: string;
  client_address?: string;
  client_siret?: string;
  document_number?: string;
  document_title?: string;
  project_name?: string;
  montant_ht?: string;
  montant_tva?: string;
  montant_ttc?: string;
  taux_tva?: string;
  montant_acompte?: string;
  pourcentage_acompte?: string;
  date?: string;
  date_emission?: string;
  date_echeance?: string;
  date_validite?: string;
  duree_validite?: string;
  entreprise_name?: string;
  entreprise_siret?: string;
  entreprise_address?: string;
  entreprise_email?: string;
  entreprise_phone?: string;
  entreprise_iban?: string;
}

// Default company info for IA Partners
const DEFAULT_COMPANY_INFO: Partial<VariableContext> = {
  entreprise_name: "IA-Partners SAS",
  entreprise_siret: "XXX XXX XXX XXXXX",
  entreprise_address: "50 avenue des Champs-Élysées, 75008 Paris",
  entreprise_email: "contact@i-a.partners",
  entreprise_phone: "+33 1 XX XX XX XX",
  entreprise_iban: "FR76 XXXX XXXX XXXX XXXX XXXX XXX",
};

// Fetch PDF template from database
export async function fetchPDFTemplate(documentType: string): Promise<PDFTemplate | null> {
  try {
    const { data, error } = await supabase
      .from("modeles_pdf")
      .select("*")
      .eq("type_document", documentType)
      .eq("actif", true)
      .single();
    
    if (error || !data) {
      console.warn(`No active template found for document type: ${documentType}`);
      return null;
    }
    
    return data as unknown as PDFTemplate;
  } catch (error) {
    console.error("Error fetching PDF template:", error);
    return null;
  }
}

// Replace variables in custom content
export function replaceVariables(content: string, context: VariableContext): string {
  const fullContext = { ...DEFAULT_COMPANY_INFO, ...context };
  
  let result = content;
  for (const [key, value] of Object.entries(fullContext)) {
    if (value !== undefined) {
      const regex = new RegExp(`\\{${key}\\}`, "g");
      result = result.replace(regex, value);
    }
  }
  
  return result;
}

// Get visible blocks in order
export function getVisibleBlocks(template: PDFTemplate): TemplateBlock[] {
  return template.blocs
    .filter(block => block.visible)
    .sort((a, b) => a.order - b.order);
}

// Check if a specific block type is visible
export function isBlockVisible(template: PDFTemplate, blockType: string): boolean {
  const block = template.blocs.find(b => b.type === blockType);
  return block?.visible ?? true;
}

// Get custom content for a block with variable replacement
export function getBlockContent(
  template: PDFTemplate, 
  blockType: string, 
  context: VariableContext,
  defaultContent?: string
): string {
  const block = template.blocs.find(b => b.type === blockType);
  
  if (block?.customContent && block.customContent.trim()) {
    return replaceVariables(block.customContent, context);
  }
  
  return defaultContent || "";
}

// Convert hex color to RGB object for jsPDF
export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  // Default cyan color
  const defaultColor = { r: 12, g: 197, b: 221 };
  
  if (!hex) return defaultColor;
  
  // Remove # if present
  const cleanHex = hex.replace("#", "");
  
  if (cleanHex.length !== 6) return defaultColor;
  
  const r = parseInt(cleanHex.substring(0, 2), 16);
  const g = parseInt(cleanHex.substring(2, 4), 16);
  const b = parseInt(cleanHex.substring(4, 6), 16);
  
  if (isNaN(r) || isNaN(g) || isNaN(b)) return defaultColor;
  
  return { r, g, b };
}

// Convert hex color to RGB for pdf-lib (0-1 range)
export function hexToRgbNormalized(hex: string): { r: number; g: number; b: number } {
  const rgb = hexToRgb(hex);
  return {
    r: rgb.r / 255,
    g: rgb.g / 255,
    b: rgb.b / 255,
  };
}

// Map font family to jsPDF font
export function mapFontFamily(fontFamily: string): string {
  switch (fontFamily?.toLowerCase()) {
    case "times":
    case "times new roman":
      return "times";
    case "courier":
    case "courier new":
      return "courier";
    case "helvetica":
    default:
      return "helvetica";
  }
}

// Create styles object from template
export function createStylesFromTemplate(template: PDFTemplate | null) {
  if (!template) {
    // Return default styles
    return {
      primaryColor: { r: 12, g: 197, b: 221 },
      secondaryColor: { r: 8, g: 140, b: 157 },
      fontFamily: "helvetica",
      fontSize: 10,
      headerFontSize: 24,
      titleFontSize: 14,
    };
  }
  
  const styles = template.styles_globaux;
  
  return {
    primaryColor: hexToRgb(styles.primaryColor),
    secondaryColor: hexToRgb(styles.secondaryColor),
    fontFamily: mapFontFamily(styles.fontFamily),
    fontSize: styles.fontSize,
    headerFontSize: styles.headerFontSize,
    titleFontSize: styles.titleFontSize,
  };
}

// Build variable context from document data
export function buildVariableContext(documentData: {
  recipientName?: string;
  recipientEmail?: string;
  recipientCompany?: string;
  documentNumber?: string;
  projectName?: string;
  subtotalHT?: number;
  vatAmount?: number;
  totalTTC?: number;
  vatRate?: number;
  validityDays?: number;
}): VariableContext {
  const now = new Date();
  
  const formatCurrency = (value?: number) => {
    if (value === undefined) return "";
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "EUR",
    }).format(value);
  };
  
  const context: VariableContext = {
    // Client info
    client_name: documentData.recipientCompany || documentData.recipientName,
    client_contact: documentData.recipientName,
    client_email: documentData.recipientEmail,
    
    // Document info
    document_number: documentData.documentNumber,
    project_name: documentData.projectName,
    
    // Amounts
    montant_ht: formatCurrency(documentData.subtotalHT),
    montant_tva: formatCurrency(documentData.vatAmount),
    montant_ttc: formatCurrency(documentData.totalTTC),
    taux_tva: documentData.vatRate !== undefined ? `${documentData.vatRate}%` : "",
    
    // Dates
    date: now.toLocaleDateString("fr-FR"),
    date_emission: now.toLocaleDateString("fr-FR"),
    duree_validite: documentData.validityDays?.toString(),
  };
  
  // Calculate validity date
  if (documentData.validityDays) {
    const validityDate = new Date(now.getTime() + documentData.validityDays * 24 * 60 * 60 * 1000);
    context.date_validite = validityDate.toLocaleDateString("fr-FR");
    context.date_echeance = validityDate.toLocaleDateString("fr-FR");
  }
  
  return context;
}
