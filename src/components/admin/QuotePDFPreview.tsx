import { useMemo, useEffect, useState } from "react";
import { FileText, RefreshCw, Download, Maximize2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { generateQuotePreviewURL, generateQuotePreviewPDF, QuotePreviewData, QuoteLineItem } from "@/lib/quotePreviewGenerator";

interface QuotePDFPreviewProps {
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
}

export function QuotePDFPreview({
  documentType,
  recipientName,
  recipientEmail,
  recipientCompany,
  documentNumber,
  lineItems,
  subtotalHT,
  vatRate,
  vatAmount,
  totalTTC,
  validityDays,
  paymentTerms,
  notes,
}: QuotePDFPreviewProps) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const previewData: QuotePreviewData = useMemo(() => ({
    documentType,
    recipientName,
    recipientEmail,
    recipientCompany,
    documentNumber,
    lineItems,
    subtotalHT,
    vatRate,
    vatAmount,
    totalTTC,
    validityDays,
    paymentTerms,
    notes,
  }), [
    documentType,
    recipientName,
    recipientEmail,
    recipientCompany,
    documentNumber,
    lineItems,
    subtotalHT,
    vatRate,
    vatAmount,
    totalTTC,
    validityDays,
    paymentTerms,
    notes,
  ]);

  const selectedItems = lineItems.filter(item => item.selected !== false);
  // Only require at least one line item to show preview - client can be added later
  const hasContent = selectedItems.length > 0;

  // Generate PDF URL with debounce
  useEffect(() => {
    if (!hasContent) {
      setPdfUrl(null);
      return;
    }

    setIsRefreshing(true);
    const timeoutId = setTimeout(() => {
      // Revoke old URL to prevent memory leaks
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
      
      try {
        const newUrl = generateQuotePreviewURL(previewData);
        setPdfUrl(newUrl);
      } catch (error) {
        console.error("Error generating PDF preview:", error);
      }
      setIsRefreshing(false);
    }, 500); // 500ms debounce

    return () => {
      clearTimeout(timeoutId);
    };
  }, [previewData, hasContent]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, []);

  const handleRefresh = () => {
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
    }
    setIsRefreshing(true);
    try {
      const newUrl = generateQuotePreviewURL(previewData);
      setPdfUrl(newUrl);
    } catch (error) {
      console.error("Error refreshing PDF:", error);
    }
    setIsRefreshing(false);
  };

  const handleDownload = () => {
    const doc = generateQuotePreviewPDF(previewData);
    const filename = `${documentType}_${recipientName.replace(/\s+/g, "_")}_preview_${new Date().toISOString().split("T")[0]}.pdf`;
    doc.save(filename);
  };

  const documentTypeLabels: Record<string, string> = {
    quote: "Devis",
    invoice: "Facture",
    deposit_invoice: "Facture d'acompte",
  };

  if (!hasContent) {
    return (
      <Card className="h-full">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            Aperçu PDF
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center h-64 text-muted-foreground text-sm text-center">
            <FileText className="w-12 h-12 mb-4 opacity-30" />
            <p>Ajoutez au moins une prestation</p>
            <p>pour voir l'aperçu</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-2 flex-shrink-0">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            Aperçu {documentTypeLabels[documentType]}
          </CardTitle>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={handleRefresh}
              disabled={isRefreshing}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={handleDownload}
            >
              <Download className="w-3.5 h-3.5" />
            </Button>
            <Dialog open={isFullscreen} onOpenChange={setIsFullscreen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7">
                  <Maximize2 className="w-3.5 h-3.5" />
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-5xl h-[90vh]">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-primary" />
                    Aperçu {documentTypeLabels[documentType]}
                  </DialogTitle>
                </DialogHeader>
                <div className="flex-1 h-full min-h-0">
                  {pdfUrl && (
                    <iframe
                      src={pdfUrl}
                      className="w-full h-[calc(90vh-100px)] border rounded-lg"
                      title="PDF Preview Fullscreen"
                    />
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 p-2 min-h-0">
        {isRefreshing ? (
          <div className="flex items-center justify-center h-full">
            <RefreshCw className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : pdfUrl ? (
          <iframe
            src={pdfUrl}
            className="w-full h-full min-h-[400px] border rounded-lg bg-white"
            title="PDF Preview"
          />
        ) : (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            Chargement...
          </div>
        )}
      </CardContent>
    </Card>
  );
}
