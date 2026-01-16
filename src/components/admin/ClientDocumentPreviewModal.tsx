import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { FileText, Eye, Download, Loader2, AlertCircle } from "lucide-react";
import { getSignedUrl } from "@/hooks/useSignedUrl";

interface ClientDocument {
  id: string;
  fichier: string | null;
  types_document_client?: { titre: string } | null;
  clients?: { nom_entreprise: string };
  commentaire_client: string | null;
}

interface ClientDocumentPreviewModalProps {
  document: ClientDocument | null;
  onClose: () => void;
}

export function ClientDocumentPreviewModal({ document, onClose }: ClientDocumentPreviewModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDocument = async () => {
      if (!document?.fichier) return;
      
      setLoading(true);
      setError(null);
      setBlobUrl(null);
      setSignedUrl(null);
      
      try {
        // Get signed URL for the private file
        const signed = await getSignedUrl(document.fichier);
        setSignedUrl(signed);
        
        // Fetch as blob to display in iframe/object
        const response = await fetch(signed);
        if (!response.ok) {
          throw new Error(`Erreur ${response.status}: ${response.statusText}`);
        }
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        setBlobUrl(url);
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
  }, [document?.id, document?.fichier]);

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
    if (!document?.fichier) return;
    
    try {
      const downloadUrl = blobUrl || signedUrl;
      
      if (downloadUrl) {
        const response = await fetch(downloadUrl);
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = window.document.createElement("a");
        link.href = url;
        
        const ext = getFileExtension(document.fichier);
        const fileName = document.types_document_client?.titre || "Document";
        link.download = `${fileName}.${ext}`;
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

  const documentTitle = document?.types_document_client?.titre || "Document";

  return (
    <Dialog open={!!document} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            {documentTitle}
          </DialogTitle>
          <DialogDescription>
            {document?.clients?.nom_entreprise && (
              <span>Document de {document.clients.nom_entreprise}</span>
            )}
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
            ) : blobUrl ? (
              <>
                {isImage(document.fichier) ? (
                  <div className="flex items-center justify-center p-4">
                    <img
                      src={blobUrl}
                      alt={documentTitle}
                      className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-lg"
                    />
                  </div>
                ) : isPdf(document.fichier) ? (
                  <div className="flex flex-col h-[70vh]">
                    <object
                      data={blobUrl}
                      type="application/pdf"
                      className="w-full flex-1 rounded-lg border"
                      title={documentTitle}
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
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-8 text-center">
                    <FileText className="w-16 h-16 text-muted-foreground mb-4" />
                    <p className="text-muted-foreground mb-4">
                      Aperçu non disponible pour ce type de fichier
                    </p>
                  </div>
                )}
                {/* Action buttons */}
                <div className="flex justify-center gap-2 mt-3 pt-3 border-t">
                  <Button variant="outline" size="sm" onClick={handleOpenInNewTab}>
                    <Eye className="w-4 h-4 mr-2" />
                    Ouvrir dans un nouvel onglet
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleDownload}>
                    <Download className="w-4 h-4 mr-2" />
                    Télécharger
                  </Button>
                </div>
              </>
            ) : !document.fichier ? (
              <div className="flex flex-col items-center justify-center p-8 text-center">
                <FileText className="w-16 h-16 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Ce document n'a pas de fichier associé
                </p>
              </div>
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
