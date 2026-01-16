import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { PREVIEW_VALUES, replaceVariablesWithPreview } from "./VariablePreview";

interface TemplateBlock {
  id: string;
  type: string;
  label: string;
  order: number;
  visible: boolean;
  locked: boolean;
  customContent?: string;
}

interface TemplateStyles {
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  fontSize: number;
  headerFontSize: number;
  titleFontSize: number;
}

interface TemplateConfig {
  showLogo: boolean;
  logoPosition: "left" | "center" | "right";
  showHeader: boolean;
  showFooter: boolean;
}

interface PDFTemplatePreviewProps {
  blocs: TemplateBlock[];
  styles: TemplateStyles;
  config: TemplateConfig;
  documentType: string;
}

// Default content templates with variables
const defaultBlockContent: Record<string, string> = {
  payment_terms: "Conditions de paiement :\n- Acompte de {pourcentage_acompte} à la commande\n- Solde à réception de la facture",
  payment_info: "Règlement par virement bancaire :\nIBAN: {entreprise_iban}\nBIC: XXXXXXXX",
  validity: "Ce devis est valable {duree_validite} à compter de sa date d'émission.",
  footer: "{entreprise_name} - SIRET : {entreprise_siret}\n{entreprise_email} - {entreprise_phone}",
  notes: "Merci pour votre confiance. N'hésitez pas à nous contacter pour toute question.",
  articles: "Article 1 - Objet\nLe présent accord définit les conditions de collaboration entre {entreprise_name} et {client_name}.\n\nArticle 2 - Durée\nCe contrat prend effet à la date de signature.\n\nArticle 3 - Confidentialité\nLes parties s'engagent à maintenir confidentielles toutes les informations échangées.",
  legal_mentions: "Conformément à la législation en vigueur, le présent document constitue un engagement contractuel entre les parties.",
  conditions: "Conditions générales de vente :\n1. Acceptation des conditions par le client\n2. Prix : {montant_ttc} toutes taxes comprises\n3. Délai de paiement : 30 jours",
  confidentiality: "Les parties s'engagent à maintenir confidentielles toutes les informations échangées dans le cadre de cette collaboration.",
};

const MOCK_ITEMS = [
  { description: "Audit IA initial", quantity: 1, unitPrice: 2500 },
  { description: "Développement agent conversationnel", quantity: 1, unitPrice: 8000 },
  { description: "Formation équipe", quantity: 2, unitPrice: 1500 },
];

const documentTitles: Record<string, string> = {
  quote: "DEVIS",
  invoice: "FACTURE",
  deposit_invoice: "FACTURE D'ACOMPTE",
  nda: "ACCORD DE NON-DIVULGATION",
  subcontract: "CONTRAT DE SOUS-TRAITANCE",
  support_contract: "CONTRAT DE SUPPORT",
};

// Helper to get block content with variable replacement
function getBlockContent(bloc: TemplateBlock, defaultContent?: string): string {
  const content = bloc.customContent || defaultContent || "";
  const { result } = replaceVariablesWithPreview(content);
  return result;
}

export default function PDFTemplatePreview({
  blocs,
  styles,
  config,
  documentType,
}: PDFTemplatePreviewProps) {
  const visibleBlocs = blocs
    .filter((b) => b.visible)
    .sort((a, b) => a.order - b.order);

  const renderBlock = (bloc: TemplateBlock) => {
    switch (bloc.type) {
      case "header":
        if (!config.showHeader) return null;
        return (
          <div 
            key={bloc.id}
            className="flex items-start justify-between mb-6"
            style={{ 
              justifyContent: config.logoPosition === "center" ? "center" : 
                            config.logoPosition === "right" ? "flex-end" : "flex-start"
            }}
          >
            {config.showLogo && (
              <div 
                className="flex items-center gap-3"
                style={{ 
                  flexDirection: config.logoPosition === "right" ? "row-reverse" : "row"
                }}
              >
                <div 
                  className="w-12 h-12 rounded flex items-center justify-center text-white font-bold"
                  style={{ backgroundColor: styles.primaryColor }}
                >
                  IA
                </div>
                <div>
                  <div 
                    className="font-bold"
                    style={{ 
                      fontSize: `${styles.headerFontSize * 0.6}px`,
                      color: styles.primaryColor
                    }}
                  >
                    {PREVIEW_VALUES.entreprise_name}
                  </div>
                  <div className="text-xs text-gray-500">{PREVIEW_VALUES.entreprise_address}</div>
                </div>
              </div>
            )}
          </div>
        );

      case "title":
        return (
          <div 
            key={bloc.id}
            className="text-center my-6"
          >
            <h1 
              className="font-bold"
              style={{ 
                fontSize: `${styles.headerFontSize}px`,
                color: styles.primaryColor
              }}
            >
              {documentTitles[documentType] || "DOCUMENT"}
            </h1>
          </div>
        );

      case "client_info":
        return (
          <div 
            key={bloc.id}
            className="p-4 rounded-lg mb-4"
            style={{ backgroundColor: styles.secondaryColor }}
          >
            <div 
              className="font-semibold mb-2"
              style={{ 
                fontSize: `${styles.titleFontSize}px`,
                color: styles.primaryColor
              }}
            >
              Client
            </div>
            <div style={{ fontSize: `${styles.fontSize}px` }}>
              <div className="font-medium">{PREVIEW_VALUES.client_name}</div>
              <div className="text-gray-600">{PREVIEW_VALUES.client_address}</div>
              <div className="text-gray-600">{PREVIEW_VALUES.client_email}</div>
              <div className="text-gray-600">SIRET: {PREVIEW_VALUES.client_siret}</div>
            </div>
          </div>
        );

      case "document_info":
        return (
          <div 
            key={bloc.id}
            className="grid grid-cols-2 gap-4 mb-4 p-4 border rounded-lg"
          >
            <div>
              <div className="text-gray-500 text-xs">Numéro</div>
              <div className="font-medium" style={{ fontSize: `${styles.fontSize}px` }}>
                {PREVIEW_VALUES.document_number}
              </div>
            </div>
            <div>
              <div className="text-gray-500 text-xs">Date</div>
              <div className="font-medium" style={{ fontSize: `${styles.fontSize}px` }}>
                {PREVIEW_VALUES.date_emission}
              </div>
            </div>
          </div>
        );

      case "items_table":
        return (
          <div key={bloc.id} className="mb-4">
            <table className="w-full text-left" style={{ fontSize: `${styles.fontSize}px` }}>
              <thead>
                <tr 
                  className="text-white"
                  style={{ backgroundColor: styles.primaryColor }}
                >
                  <th className="p-2 rounded-tl">Description</th>
                  <th className="p-2 text-center">Qté</th>
                  <th className="p-2 text-right">P.U. HT</th>
                  <th className="p-2 text-right rounded-tr">Total HT</th>
                </tr>
              </thead>
              <tbody>
                {MOCK_ITEMS.map((item, idx) => (
                  <tr key={idx} className={idx % 2 === 0 ? "bg-gray-50" : ""}>
                    <td className="p-2">{item.description}</td>
                    <td className="p-2 text-center">{item.quantity}</td>
                    <td className="p-2 text-right">{item.unitPrice.toLocaleString('fr-FR')} €</td>
                    <td className="p-2 text-right">{(item.quantity * item.unitPrice).toLocaleString('fr-FR')} €</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case "totals":
        return (
          <div 
            key={bloc.id}
            className="flex justify-end mb-4"
          >
            <div className="w-64 space-y-1" style={{ fontSize: `${styles.fontSize}px` }}>
              <div className="flex justify-between">
                <span>Total HT</span>
                <span>{PREVIEW_VALUES.montant_ht}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>TVA ({PREVIEW_VALUES.taux_tva})</span>
                <span>{PREVIEW_VALUES.montant_tva}</span>
              </div>
              <Separator />
              <div 
                className="flex justify-between font-bold text-lg"
                style={{ color: styles.primaryColor }}
              >
                <span>Total TTC</span>
                <span>{PREVIEW_VALUES.montant_ttc}</span>
              </div>
            </div>
          </div>
        );

      case "payment_terms":
      case "payment_info":
        const paymentContent = getBlockContent(bloc, defaultBlockContent[bloc.type]);
        return (
          <div 
            key={bloc.id}
            className="p-3 rounded border-l-4 mb-4 whitespace-pre-wrap"
            style={{ 
              borderLeftColor: styles.primaryColor,
              backgroundColor: styles.secondaryColor,
              fontSize: `${styles.fontSize}px`
            }}
          >
            {paymentContent}
          </div>
        );

      case "validity":
        const validityContent = getBlockContent(bloc, defaultBlockContent.validity);
        return (
          <div 
            key={bloc.id}
            className="text-center p-2 rounded mb-4 whitespace-pre-wrap"
            style={{ 
              backgroundColor: styles.secondaryColor,
              fontSize: `${styles.fontSize}px`
            }}
          >
            {validityContent}
          </div>
        );

      case "due_date":
        return (
          <div 
            key={bloc.id}
            className="p-3 rounded border mb-4"
            style={{ fontSize: `${styles.fontSize}px` }}
          >
            <span className="font-medium">Date d'échéance: </span>
            {PREVIEW_VALUES.date_echeance}
          </div>
        );

      case "notes":
        const notesContent = getBlockContent(bloc, defaultBlockContent.notes);
        return (
          <div 
            key={bloc.id}
            className="p-3 rounded bg-gray-50 italic mb-4 whitespace-pre-wrap"
            style={{ fontSize: `${styles.fontSize}px` }}
          >
            {notesContent}
          </div>
        );

      case "signature_zone":
        return (
          <div key={bloc.id} className="grid grid-cols-2 gap-8 mt-8 mb-4">
            <div className="text-center">
              <div 
                className="font-medium mb-12"
                style={{ fontSize: `${styles.fontSize}px` }}
              >
                Le prestataire
              </div>
              <div className="border-t border-dashed pt-2 text-xs text-gray-500">
                Signature
              </div>
            </div>
            <div className="text-center">
              <div 
                className="font-medium mb-12"
                style={{ fontSize: `${styles.fontSize}px` }}
              >
                Le client
              </div>
              <div className="border-t border-dashed pt-2 text-xs text-gray-500">
                Signature précédée de "Bon pour accord"
              </div>
            </div>
          </div>
        );

      case "parties":
        return (
          <div key={bloc.id} className="mb-6" style={{ fontSize: `${styles.fontSize}px` }}>
            <div className="font-bold mb-2" style={{ color: styles.primaryColor }}>
              Entre les soussignés:
            </div>
            <div className="p-3 rounded mb-2" style={{ backgroundColor: styles.secondaryColor }}>
              <strong>{PREVIEW_VALUES.entreprise_name}</strong> - {PREVIEW_VALUES.entreprise_address}
              <br />
              <span className="text-gray-600">SIRET: {PREVIEW_VALUES.entreprise_siret}</span>
            </div>
            <div className="text-center my-2 font-medium">et</div>
            <div className="p-3 rounded" style={{ backgroundColor: styles.secondaryColor }}>
              <strong>{PREVIEW_VALUES.client_name}</strong> - {PREVIEW_VALUES.client_address}
              <br />
              <span className="text-gray-600">SIRET: {PREVIEW_VALUES.client_siret}</span>
            </div>
          </div>
        );

      case "articles":
        const articlesContent = getBlockContent(bloc, defaultBlockContent.articles);
        return (
          <div key={bloc.id} className="mb-6 whitespace-pre-wrap" style={{ fontSize: `${styles.fontSize}px` }}>
            {articlesContent}
          </div>
        );

      case "legal_mentions":
        const legalContent = getBlockContent(bloc, defaultBlockContent.legal_mentions);
        return (
          <div 
            key={bloc.id} 
            className="mb-4 p-3 rounded bg-gray-50 text-gray-600 whitespace-pre-wrap"
            style={{ fontSize: `${styles.fontSize}px` }}
          >
            {legalContent}
          </div>
        );

      case "conditions":
        const conditionsContent = getBlockContent(bloc, defaultBlockContent.conditions);
        return (
          <div key={bloc.id} className="mb-4 whitespace-pre-wrap" style={{ fontSize: `${styles.fontSize}px` }}>
            {conditionsContent}
          </div>
        );

      case "confidentiality":
        const confidentialityContent = getBlockContent(bloc, defaultBlockContent.confidentiality);
        return (
          <div 
            key={bloc.id} 
            className="mb-4 p-3 rounded border whitespace-pre-wrap"
            style={{ fontSize: `${styles.fontSize}px` }}
          >
            {confidentialityContent}
          </div>
        );

      case "deposit_reference":
        return (
          <div 
            key={bloc.id}
            className="p-3 rounded mb-4"
            style={{ 
              backgroundColor: styles.secondaryColor,
              fontSize: `${styles.fontSize}px`
            }}
          >
            <span className="font-medium">Référence devis: </span>
            {PREVIEW_VALUES.document_number}
          </div>
        );

      case "deposit_amounts":
        return (
          <div 
            key={bloc.id}
            className="p-4 rounded border-2 mb-4"
            style={{ borderColor: styles.primaryColor }}
          >
            <div className="text-center mb-3 font-bold" style={{ color: styles.primaryColor }}>
              ACOMPTE DE {PREVIEW_VALUES.pourcentage_acompte}
            </div>
            <div className="space-y-1" style={{ fontSize: `${styles.fontSize}px` }}>
              <div className="flex justify-between">
                <span>Montant devis HT</span>
                <span>{PREVIEW_VALUES.montant_ht}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Acompte HT ({PREVIEW_VALUES.pourcentage_acompte})</span>
                <span>{PREVIEW_VALUES.montant_acompte}</span>
              </div>
              <Separator />
              <div 
                className="flex justify-between font-bold text-lg pt-2"
                style={{ color: styles.primaryColor }}
              >
                <span>ACOMPTE À PAYER TTC</span>
                <span>{PREVIEW_VALUES.montant_acompte}</span>
              </div>
            </div>
          </div>
        );

      case "footer":
        if (!config.showFooter) return null;
        const footerContent = getBlockContent(bloc, defaultBlockContent.footer);
        return (
          <div 
            key={bloc.id}
            className="mt-8 pt-4 border-t text-center text-xs text-gray-500 whitespace-pre-wrap"
          >
            {footerContent}
          </div>
        );

      default:
        // For any custom block type, try to render custom content with variables
        if (bloc.customContent) {
          const content = getBlockContent(bloc, "");
          return (
            <div 
              key={bloc.id}
              className="p-3 rounded border mb-4 whitespace-pre-wrap"
              style={{ fontSize: `${styles.fontSize}px` }}
            >
              {content}
            </div>
          );
        }
        return (
          <div 
            key={bloc.id}
            className="p-3 rounded border border-dashed mb-4 text-center text-gray-400"
          >
            Bloc: {bloc.label}
          </div>
        );
    }
  };

  return (
    <Card className="bg-gray-100">
      <CardContent className="p-6">
        <div className="text-center text-sm text-muted-foreground mb-4">
          Aperçu du document (variables remplacées par des valeurs exemple)
        </div>
        <ScrollArea className="h-[600px]">
          <div 
            className="bg-white shadow-lg mx-auto p-8 rounded"
            style={{ 
              maxWidth: "595px",
              minHeight: "842px",
              fontFamily: styles.fontFamily === "times" ? "Times New Roman" : 
                         styles.fontFamily === "courier" ? "Courier New" : "Helvetica, sans-serif"
            }}
          >
            {/* Document title for quotes/invoices */}
            {["quote", "invoice", "deposit_invoice"].includes(documentType) && (
              <div 
                className="text-right mb-6 font-bold"
                style={{ 
                  fontSize: `${styles.headerFontSize}px`,
                  color: styles.primaryColor
                }}
              >
                {documentTitles[documentType]}
              </div>
            )}

            {/* Render visible blocks in order */}
            {visibleBlocs.map(renderBlock)}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
