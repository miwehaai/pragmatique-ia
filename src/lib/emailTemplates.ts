// Constantes globales pour les emails
export const SITE_URL = "https://i-a.partners";
export const CONTACT_EMAIL = "contact@i-a.partners";
export const COMPANY_NAME = "ia-partners";
export const COMPANY_ADDRESS = "50 avenue des Champs Élysées, 75008 Paris";

// Types de templates d'emails
export type EmailTemplateType = 
  | "lead_contact" 
  | "lead_eligibility" 
  | "partner_confirmation" 
  | "partner_credentials"
  | "client_credentials"
  | "signature_request"
  | "document_send"
  | "invoice_reminder"
  | "api_key_expiring"
  | "api_key_renewed";

export interface EmailTemplate {
  id: EmailTemplateType;
  name: string;
  description: string;
  subject: string;
  variables: string[];
  category: "notification" | "credentials" | "document";
}

// Définition des modèles d'emails
export const EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    id: "lead_contact",
    name: "Confirmation contact prospect",
    description: "Email envoyé au prospect après soumission du formulaire de contact",
    subject: "Nous avons bien reçu votre message - ia-partners",
    variables: ["firstName", "lastName", "companyName"],
    category: "notification"
  },
  {
    id: "lead_eligibility",
    name: "Résultat test d'éligibilité",
    description: "Email envoyé après le test d'éligibilité Osez l'IA",
    subject: "Votre éligibilité aux aides IA - ia-partners",
    variables: ["firstName", "lastName", "companyName", "isEligible"],
    category: "notification"
  },
  {
    id: "partner_confirmation",
    name: "Confirmation candidature partenaire",
    description: "Email de confirmation envoyé au candidat partenaire",
    subject: "Candidature partenaire reçue - ia-partners",
    variables: ["firstName", "lastName", "partnerType", "companyName"],
    category: "notification"
  },
  {
    id: "partner_credentials",
    name: "Identifiants partenaire",
    description: "Email avec les identifiants de connexion espace partenaire",
    subject: "Vos identifiants d'accès espace partenaire - ia-partners",
    variables: ["nom_complet", "email", "tempPassword", "partnerTypeLabel"],
    category: "credentials"
  },
  {
    id: "client_credentials",
    name: "Identifiants client",
    description: "Email avec les identifiants de connexion espace client",
    subject: "Vos identifiants d'accès espace client - ia-partners",
    variables: ["nom_complet", "email", "tempPassword", "nom_entreprise"],
    category: "credentials"
  },
  {
    id: "signature_request",
    name: "Demande de signature",
    description: "Email de demande de signature électronique",
    subject: "Signature requise - {documentTitle}",
    variables: ["signataireName", "demandeurName", "documentTitle", "signatureUrl", "expirationDate"],
    category: "document"
  },
  {
    id: "document_send",
    name: "Envoi de document",
    description: "Email d'envoi de document (devis, facture, NDA...)",
    subject: "{documentType} - {documentTitle}",
    variables: ["recipientName", "senderName", "documentType", "documentTitle"],
    category: "document"
  },
  {
    id: "invoice_reminder",
    name: "Relance facture",
    description: "Email de relance pour facture impayée",
    subject: "Relance - Facture n°{docNumber} - {amount}",
    variables: ["clientName", "docNumber", "amount", "dueDate"],
    category: "document"
  },
  {
    id: "api_key_expiring",
    name: "Clé API expirante",
    description: "Notification d'expiration prochaine de clé API",
    subject: "⚠️ Votre clé API expire dans {daysRemaining} jours",
    variables: ["companyName", "expirationDate", "daysRemaining", "requiresApproval"],
    category: "notification"
  },
  {
    id: "api_key_renewed",
    name: "Clé API renouvelée",
    description: "Confirmation de renouvellement de clé API",
    subject: "✅ Votre clé API a été renouvelée",
    variables: ["companyName", "newExpirationDate", "renewalType"],
    category: "notification"
  }
];

// Récupérer un template par ID
export function getEmailTemplate(id: EmailTemplateType): EmailTemplate | undefined {
  return EMAIL_TEMPLATES.find(t => t.id === id);
}

// Récupérer les templates par catégorie
export function getEmailTemplatesByCategory(category: EmailTemplate["category"]): EmailTemplate[] {
  return EMAIL_TEMPLATES.filter(t => t.category === category);
}
