import { supabase } from "@/integrations/supabase/client";

export interface CompanySettings {
  id: string;
  // Identité
  raison_sociale: string;
  forme_juridique: string | null;
  siret: string | null;
  siren: string | null;
  numero_tva: string | null;
  rcs_ville: string | null;
  capital_social: number | null;
  code_ape: string | null;
  // Coordonnées
  adresse: string | null;
  code_postal: string | null;
  ville: string | null;
  pays: string | null;
  telephone: string | null;
  email: string | null;
  site_web: string | null;
  // Conditions de paiement
  delai_paiement_jours: number;
  taux_penalites_retard: number;
  escompte_paiement_anticipe: boolean;
  taux_escompte: number;
  // Mentions légales
  mention_penalites: string | null;
  mention_escompte: string | null;
  mention_mediateur: string | null;
  // Configuration multimodale
  comfyui_endpoint: string | null;
  comfyui_enabled: boolean | null;
  comfyui_workflow_default: string | null;
  blackllava_model: string | null;
  orchestrator_endpoint: string | null;
  orchestrator_enabled: boolean | null;
  multimodal_enabled: boolean | null;
}

// Cache pour éviter les appels répétés
let cachedSettings: CompanySettings | null = null;
let cacheTimestamp: number = 0;
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export async function getCompanySettings(): Promise<CompanySettings | null> {
  // Vérifier le cache
  if (cachedSettings && Date.now() - cacheTimestamp < CACHE_DURATION_MS) {
    return cachedSettings;
  }

  try {
    const { data, error } = await supabase
      .from("company_settings")
      .select("*")
      .single();

    if (error) {
      console.error("Erreur lors de la récupération des paramètres entreprise:", error);
      return null;
    }

    cachedSettings = data;
    cacheTimestamp = Date.now();
    return data;
  } catch (error) {
    console.error("Erreur inattendue:", error);
    return null;
  }
}

export async function updateCompanySettings(settings: Partial<CompanySettings>): Promise<boolean> {
  try {
    const { error } = await supabase
      .from("company_settings")
      .update(settings)
      .eq("id", settings.id);

    if (error) {
      console.error("Erreur lors de la mise à jour des paramètres:", error);
      return false;
    }

    // Invalider le cache
    cachedSettings = null;
    cacheTimestamp = 0;

    return true;
  } catch (error) {
    console.error("Erreur inattendue:", error);
    return false;
  }
}

export function invalidateCompanySettingsCache(): void {
  cachedSettings = null;
  cacheTimestamp = 0;
}

// Formater l'adresse complète
export function formatFullAddress(settings: CompanySettings | null): string {
  if (!settings) return "";
  const parts = [
    settings.adresse,
    settings.code_postal && settings.ville ? `${settings.code_postal} ${settings.ville}` : null,
    settings.pays && settings.pays !== "France" ? settings.pays : null,
  ].filter(Boolean);
  return parts.join(", ");
}

// Formater les mentions légales pour le pied de page PDF
export function formatLegalFooter(settings: CompanySettings | null): string[] {
  if (!settings) {
    return [
      "IA Partners SAS",
      "SIRET: En cours d'immatriculation",
    ];
  }

  const lines: string[] = [];

  // Ligne 1: Identité
  const identity = [
    settings.raison_sociale,
    settings.forme_juridique,
  ].filter(Boolean).join(" ");
  if (identity) lines.push(identity);

  // Ligne 2: Numéros légaux
  const legalNums: string[] = [];
  if (settings.siret) legalNums.push(`SIRET: ${settings.siret}`);
  if (settings.numero_tva) legalNums.push(`TVA: ${settings.numero_tva}`);
  if (settings.rcs_ville) legalNums.push(`RCS ${settings.rcs_ville}`);
  if (legalNums.length > 0) lines.push(legalNums.join(" | "));

  // Ligne 3: Capital et APE
  const additional: string[] = [];
  if (settings.capital_social) {
    additional.push(`Capital: ${new Intl.NumberFormat("fr-FR").format(settings.capital_social)} €`);
  }
  if (settings.code_ape) additional.push(`APE: ${settings.code_ape}`);
  if (additional.length > 0) lines.push(additional.join(" | "));

  return lines.length > 0 ? lines : ["IA Partners SAS"];
}

// Formater les conditions de paiement
export function formatPaymentTerms(settings: CompanySettings | null, dueDate?: Date): string {
  const defaultTerms = "Paiement à 30 jours";
  if (!settings) return defaultTerms;

  let terms = `Paiement à ${settings.delai_paiement_jours} jours`;
  if (dueDate) {
    terms += ` (échéance: ${dueDate.toLocaleDateString("fr-FR")})`;
  }
  return terms;
}

// Formater les mentions de pénalités
export function formatPenaltiesNotice(settings: CompanySettings | null): string {
  if (!settings?.mention_penalites) {
    return `En cas de retard de paiement, des pénalités de retard seront appliquées au taux annuel de 12%. Une indemnité forfaitaire de 40€ pour frais de recouvrement sera également due (art. L441-10 du Code de commerce).`;
  }

  // Remplacer les variables dans la mention
  return settings.mention_penalites
    .replace("{taux_penalites}", String(settings.taux_penalites_retard || 12));
}

// Formater la mention d'escompte
export function formatDiscountNotice(settings: CompanySettings | null): string {
  if (!settings?.escompte_paiement_anticipe) {
    return settings?.mention_escompte || "Pas d'escompte pour paiement anticipé.";
  }
  return `Escompte de ${settings.taux_escompte || 0}% pour paiement anticipé.`;
}

// Calculer la date d'échéance
export function calculateDueDate(settings: CompanySettings | null, invoiceDate?: Date): Date {
  const days = settings?.delai_paiement_jours || 30;
  const baseDate = invoiceDate || new Date();
  return new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
}
