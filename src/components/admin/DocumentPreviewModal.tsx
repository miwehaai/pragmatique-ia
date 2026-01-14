import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { FileText, Eye, Download, Loader2, AlertCircle } from "lucide-react";
import { getSignedUrl } from "@/hooks/useSignedUrl";
import { supabase } from "@/integrations/supabase/client";
import { generateQuotePreviewPDF } from "@/lib/quotePreviewGenerator";

interface Document {
  id: string;
  titre_affiche: string;
  fichier_joint: string | null;
  contenu_rempli: string | null;
  type_document?: string | null;
  client_id?: string;
  montant_ht?: number | null;
  montant_ttc?: number | null;
  taux_tva?: number | null;
  numero_document?: string | null;
}

interface DocumentPreviewModalProps {
  document: Document | null;
  onClose: () => void;
}

export function DocumentPreviewModal({ document, onClose }: DocumentPreviewModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDocument = async () => {
      if (!document) return;
      
      setLoading(true);
      setError(null);
      setBlobUrl(null);
      setSignedUrl(null);
      
      try {
        // Check if this is a generated document (quote/invoice)
        const isGeneratedDoc = document.type_document && 
          ['quote', 'invoice', 'deposit_invoice'].includes(document.type_document);
        
        if (isGeneratedDoc && document.client_id) {
          // Generate PDF dynamically from document data
          const { data: client } = await supabase
            .from("clients")
            .select("nom_entreprise, email_contact")
            .eq("id", document.client_id)
            .single();
          
          // Fetch line items
          const { data: lineItems } = await supabase
            .from("lignes_documents")
            .select("*")
            .eq("document_id", document.id)
            .order("ordre");
          
          const formattedLineItems = (lineItems || []).map(item => ({
            description: item.description,
            quantity: item.quantite || 1,
            unit: item.unite || "forfait",
            unitPrice: item.prix_unitaire,
            selected: true,
          }));
          
          const subtotalHT = document.montant_ht || 0;
          const vatRate = document.taux_tva || 20;
          const vatAmount = (document.montant_ttc || 0) - subtotalHT;
          const totalTTC = document.montant_ttc || 0;
          
          const pdfDoc = generateQuotePreviewPDF({
            documentType: document.type_document as "quote" | "invoice" | "deposit_invoice",
            recipientName: client?.nom_entreprise || "Client",
            recipientEmail: client?.email_contact || "",
            recipientCompany: client?.nom_entreprise || "",
            documentNumber: document.numero_document || undefined,
            lineItems: formattedLineItems,
            subtotalHT,
            vatRate,
            vatAmount,
            totalTTC,
            validityDays: 30,
            paymentTerms: "30 jours fin de mois",
          });
          
          const blob = pdfDoc.output("blob");
          const url = URL.createObjectURL(blob);
          setBlobUrl(url);
        } else if (document.fichier_joint) {
          // Existing file - get signed URL
          const signed = await getSignedUrl(document.fichier_joint);
          setSignedUrl(signed);
          
          // For PDFs, fetch as blob to avoid CORS/CSP issues
          if (isPdf(document.fichier_joint)) {
            const response = await fetch(signed);
            if (!response.ok) {
              throw new Error(`Erreur ${response.status}: ${response.statusText}`);
            }
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            setBlobUrl(url);
          }
        }
      } catch (err) {
        console.error("Error fetching document:", err);
        setError(err instanceof Error ? err.message : "Impossible de charger le document");
      } finally {
        setLoading(false);
      }
    };

    fetchDocument();

    // Cleanup blob URL on unmount
    return () => {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
      }
    };
  }, [document?.id, document?.fichier_joint, document?.type_document]);

  const getFileExtension = (url: string | null): string => {
    if (!url) return "";
    return url.split(".").pop()?.toLowerCase().split("?")[0] || "";
  };

  const isImage = (url: string | null): boolean => {
    const ext = getFileExtension(url);
    return ["jpg", "jpeg", "png", "gif", "webp", "bmp"].includes(ext);
  };

  const isPdf = (url: string | null): boolean => {
    return getFileExtension(url) === "pdf";
  };

  const handleOpenInNewTab = async () => {
    if (blobUrl) {
      window.open(blobUrl, "_blank");
    } else if (signedUrl) {
      window.open(signedUrl, "_blank");
    }
  };

  const handleDownload = async () => {
    if (!document) return;
    
    try {
      let downloadUrl = blobUrl || signedUrl;
      
      if (downloadUrl) {
        const response = await fetch(downloadUrl);
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = window.document.createElement("a");
        link.href = url;
        
        // Determine extension
        const isGenerated = document.type_document && 
          ['quote', 'invoice', 'deposit_invoice'].includes(document.type_document);
        const ext = isGenerated ? "pdf" : getFileExtension(document.fichier_joint);
        
        link.download = `IA_Partners_${document.titre_affiche}.${ext}`;
        link.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("Download error:", err);
      // Fallback: open in new tab
      if (blobUrl || signedUrl) {
        window.open(blobUrl || signedUrl || "", "_blank");
      }
    }
  };

  const isGeneratedDoc = document?.type_document && 
    ['quote', 'invoice', 'deposit_invoice'].includes(document.type_document);

  return (
    <Dialog open={!!document} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            {document?.titre_affiche}
          </DialogTitle>
          <DialogDescription>
            Prévisualisation du document
          </DialogDescription>
        </DialogHeader>
        {document && (
          <div className="flex-1 overflow-auto">
            {loading ? (
              <div className="flex flex-col items-center justify-center p-8">
                <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                <p className="text-muted-foreground">Chargement du document...</p>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center p-8 text-center">
                <AlertCircle className="w-12 h-12 text-destructive mb-4" />
                <p className="text-destructive mb-2">Erreur de chargement</p>
                <p className="text-muted-foreground text-sm mb-4">{error}</p>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={handleOpenInNewTab}>
                    <Eye className="w-4 h-4 mr-2" />
                    Ouvrir dans un nouvel onglet
                  </Button>
                  <Button variant="outline" onClick={handleDownload}>
                    <Download className="w-4 h-4 mr-2" />
                    Télécharger
                  </Button>
                </div>
              </div>
            ) : blobUrl || (document.fichier_joint && signedUrl) ? (
              <>
                {isImage(document.fichier_joint) && signedUrl ? (
                  <div className="flex items-center justify-center p-4">
                    <img
                      src={signedUrl}
                      alt={document.titre_affiche}
                      className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-lg"
                    />
                  </div>
                ) : (isPdf(document.fichier_joint) || isGeneratedDoc) && blobUrl ? (
                  <div className="flex flex-col h-[70vh]">
                    <object
                      data={blobUrl}
                      type="application/pdf"
                      className="w-full flex-1 rounded-lg border"
                      title={document.titre_affiche}
                    >
                      <div className="flex flex-col items-center justify-center h-full p-8 text-center bg-muted rounded-lg">
                        <FileText className="w-16 h-16 text-muted-foreground mb-4" />
                        <p className="text-muted-foreground mb-4">
                          Votre navigateur ne peut pas afficher ce PDF
                        </p>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" onClick={handleOpenInNewTab}>
                            <Eye className="w-4 h-4 mr-2" />
                            Ouvrir dans un nouvel onglet
                          </Button>
                          <Button variant="outline" size="sm" onClick={handleDownload}>
                            <Download className="w-4 h-4 mr-2" />
                            Télécharger
                          </Button>
                        </div>
                      </div>
                    </object>
                    <div className="flex justify-center gap-2 mt-3">
                      <Button variant="outline" size="sm" onClick={handleOpenInNewTab}>
                        <Eye className="w-4 h-4 mr-2" />
                        Ouvrir dans un nouvel onglet
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleDownload}>
                        <Download className="w-4 h-4 mr-2" />
                        Télécharger
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-8 text-center">
                    <FileText className="w-16 h-16 text-muted-foreground mb-4" />
                    <p className="text-muted-foreground mb-4">
                      Aperçu non disponible pour ce type de fichier
                    </p>
                    <Button variant="outline" onClick={handleDownload}>
                      <Download className="w-4 h-4 mr-2" />
                      Télécharger le fichier
                    </Button>
                  </div>
                )}
              </>
            ) : document.contenu_rempli ? (
              <div className="p-4">
                <Card>
                  <CardContent className="pt-4">
                    <div className="prose prose-sm max-w-none dark:prose-invert whitespace-pre-wrap">
                      {document.contenu_rempli}
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center">
                <FileText className="w-16 h-16 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Ce document n'a pas de contenu à afficher
                </p>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
