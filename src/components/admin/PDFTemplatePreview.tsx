import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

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

const MOCK_DATA = {
  companyName: "IA Partners",
  companyAddress: "123 Avenue de l'Innovation, 75001 Paris",
  companySiret: "123 456 789 00012",
  companyEmail: "contact@ia-partners.fr",
  companyPhone: "+33 1 23 45 67 89",
  clientName: "Entreprise Exemple",
  clientAddress: "456 Rue du Commerce, 69001 Lyon",
  clientEmail: "contact@exemple.com",
  documentNumber: "DEV-2025-0001",
  documentDate: "15/01/2025",
  dueDate: "14/02/2025",
  validityDays: 30,
  items: [
    { description: "Audit IA initial", quantity: 1, unitPrice: 2500 },
    { description: "Développement agent conversationnel", quantity: 1, unitPrice: 8000 },
    { description: "Formation équipe", quantity: 2, unitPrice: 1500 },
  ],
  totalHT: 13500,
  tva: 2700,
  totalTTC: 16200,
  paymentTerms: "30 jours fin de mois",
  notes: "Merci pour votre confiance.",
};

const documentTitles: Record<string, string> = {
  quote: "DEVIS",
  invoice: "FACTURE",
  deposit_invoice: "FACTURE D'ACOMPTE",
  nda: "ACCORD DE NON-DIVULGATION",
  subcontract: "CONTRAT DE SOUS-TRAITANCE",
  support_contract: "CONTRAT DE SUPPORT",
};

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
                    {MOCK_DATA.companyName}
                  </div>
                  <div className="text-xs text-gray-500">{MOCK_DATA.companyAddress}</div>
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
              <div className="font-medium">{MOCK_DATA.clientName}</div>
              <div className="text-gray-600">{MOCK_DATA.clientAddress}</div>
              <div className="text-gray-600">{MOCK_DATA.clientEmail}</div>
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
                {MOCK_DATA.documentNumber}
              </div>
            </div>
            <div>
              <div className="text-gray-500 text-xs">Date</div>
              <div className="font-medium" style={{ fontSize: `${styles.fontSize}px` }}>
                {MOCK_DATA.documentDate}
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
                {MOCK_DATA.items.map((item, idx) => (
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
                <span>{MOCK_DATA.totalHT.toLocaleString('fr-FR')} €</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>TVA (20%)</span>
                <span>{MOCK_DATA.tva.toLocaleString('fr-FR')} €</span>
              </div>
              <Separator />
              <div 
                className="flex justify-between font-bold text-lg"
                style={{ color: styles.primaryColor }}
              >
                <span>Total TTC</span>
                <span>{MOCK_DATA.totalTTC.toLocaleString('fr-FR')} €</span>
              </div>
            </div>
          </div>
        );

      case "payment_terms":
      case "payment_info":
        return (
          <div 
            key={bloc.id}
            className="p-3 rounded border-l-4 mb-4"
            style={{ 
              borderLeftColor: styles.primaryColor,
              backgroundColor: styles.secondaryColor,
              fontSize: `${styles.fontSize}px`
            }}
          >
            <span className="font-medium">Conditions de paiement: </span>
            {MOCK_DATA.paymentTerms}
          </div>
        );

      case "validity":
        return (
          <div 
            key={bloc.id}
            className="text-center p-2 rounded mb-4"
            style={{ 
              backgroundColor: styles.secondaryColor,
              fontSize: `${styles.fontSize}px`
            }}
          >
            Devis valable {MOCK_DATA.validityDays} jours à compter de sa date d'émission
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
            {MOCK_DATA.dueDate}
          </div>
        );

      case "notes":
        return (
          <div 
            key={bloc.id}
            className="p-3 rounded bg-gray-50 italic mb-4"
            style={{ fontSize: `${styles.fontSize}px` }}
          >
            {MOCK_DATA.notes}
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
              <strong>{MOCK_DATA.companyName}</strong> - {MOCK_DATA.companyAddress}
            </div>
            <div className="text-center my-2">et</div>
            <div className="p-3 rounded" style={{ backgroundColor: styles.secondaryColor }}>
              <strong>{MOCK_DATA.clientName}</strong> - {MOCK_DATA.clientAddress}
            </div>
          </div>
        );

      case "articles":
        return (
          <div key={bloc.id} className="mb-6" style={{ fontSize: `${styles.fontSize}px` }}>
            {[1, 2, 3].map((num) => (
              <div key={num} className="mb-4">
                <div className="flex items-start gap-2 mb-1">
                  <div 
                    className="w-6 h-6 rounded flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                    style={{ backgroundColor: styles.primaryColor }}
                  >
                    {num}
                  </div>
                  <div className="font-semibold">Article {num}</div>
                </div>
                <p className="text-gray-600 ml-8">
                  Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore.
                </p>
              </div>
            ))}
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
            DEV-2025-0001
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
              ACOMPTE DE 30%
            </div>
            <div className="space-y-1" style={{ fontSize: `${styles.fontSize}px` }}>
              <div className="flex justify-between">
                <span>Montant devis HT</span>
                <span>{MOCK_DATA.totalHT.toLocaleString('fr-FR')} €</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Acompte HT (30%)</span>
                <span>{(MOCK_DATA.totalHT * 0.3).toLocaleString('fr-FR')} €</span>
              </div>
              <Separator />
              <div 
                className="flex justify-between font-bold text-lg pt-2"
                style={{ color: styles.primaryColor }}
              >
                <span>ACOMPTE À PAYER TTC</span>
                <span>{(MOCK_DATA.totalTTC * 0.3).toLocaleString('fr-FR')} €</span>
              </div>
            </div>
          </div>
        );

      case "footer":
        if (!config.showFooter) return null;
        return (
          <div 
            key={bloc.id}
            className="mt-8 pt-4 border-t text-center text-xs text-gray-500"
          >
            <div>{MOCK_DATA.companyName} - SIRET: {MOCK_DATA.companySiret}</div>
            <div>{MOCK_DATA.companyEmail} - {MOCK_DATA.companyPhone}</div>
          </div>
        );

      default:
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
          Aperçu du document (données fictives)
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
