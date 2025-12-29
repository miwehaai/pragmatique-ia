import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useState } from "react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Eye,
  FileText,
  RefreshCw,
  Mail,
  Building,
  Calendar,
  Plus,
} from "lucide-react";

interface GeneratedDocument {
  id: string;
  document_type: string;
  recipient_name: string;
  recipient_email: string;
  recipient_company: string | null;
  document_data: Record<string, any>;
  sent_at: string;
  created_at: string;
}

const documentTypeLabels: Record<string, string> = {
  nda: "NDA",
  subcontract: "Sous-traitance",
  quote: "Devis",
  invoice: "Facture",
  support_contract: "Accompagnement",
  bpi_file: "Dossier BPI",
};

const documentTypeBadgeVariants: Record<string, "default" | "secondary" | "outline"> = {
  nda: "default",
  subcontract: "secondary",
  quote: "outline",
  invoice: "default",
  support_contract: "secondary",
  bpi_file: "outline",
};

interface DocumentHistoryProps {
  onNewDocument: () => void;
}

export function DocumentHistory({ onNewDocument }: DocumentHistoryProps) {
  const [selectedDocument, setSelectedDocument] = useState<GeneratedDocument | null>(null);

  const { data: documents = [], isLoading, refetch } = useQuery({
    queryKey: ["generated-documents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("generated_documents")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as GeneratedDocument[];
    },
  });

  const renderDocumentDetails = (doc: GeneratedDocument) => {
    const data = doc.document_data;
    const type = doc.document_type;

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="text-sm text-muted-foreground">Destinataire</span>
            <p className="font-medium">{doc.recipient_name}</p>
          </div>
          <div>
            <span className="text-sm text-muted-foreground">Email</span>
            <p className="font-medium">{doc.recipient_email}</p>
          </div>
          {doc.recipient_company && (
            <div className="col-span-2">
              <span className="text-sm text-muted-foreground">Entreprise</span>
              <p className="font-medium">{doc.recipient_company}</p>
            </div>
          )}
        </div>

        <div className="border-t pt-4">
          <h4 className="font-semibold mb-2">Détails du document</h4>
          <div className="space-y-2 text-sm">
            {type === "nda" && (
              <>
                <div>
                  <span className="text-muted-foreground">Description du projet : </span>
                  {data.projectDescription}
                </div>
                <div>
                  <span className="text-muted-foreground">Durée de confidentialité : </span>
                  {data.confidentialityDuration}
                </div>
              </>
            )}

            {(type === "quote" || type === "invoice") && (
              <>
                <div>
                  <span className="text-muted-foreground">Description : </span>
                  {data.description}
                </div>
                <div>
                  <span className="text-muted-foreground">Montant HT : </span>
                  {data.amount} €
                </div>
                <div>
                  <span className="text-muted-foreground">Conditions de paiement : </span>
                  {data.paymentTerms}
                </div>
                {data.validityDays && (
                  <div>
                    <span className="text-muted-foreground">Validité : </span>
                    {data.validityDays} jours
                  </div>
                )}
              </>
            )}

            {(type === "subcontract" || type === "support_contract") && (
              <>
                <div>
                  <span className="text-muted-foreground">Services : </span>
                  {data.serviceDescription}
                </div>
                <div>
                  <span className="text-muted-foreground">Période : </span>
                  {data.startDate} - {data.endDate || "Indéterminée"}
                </div>
                <div>
                  <span className="text-muted-foreground">Montant HT : </span>
                  {data.amount} €
                </div>
                <div>
                  <span className="text-muted-foreground">Échéancier : </span>
                  {data.paymentSchedule}
                </div>
              </>
            )}

            {type === "bpi_file" && (
              <>
                <div>
                  <span className="text-muted-foreground">Nom du projet : </span>
                  {data.projectName}
                </div>
                <div>
                  <span className="text-muted-foreground">Description : </span>
                  {data.projectDescription}
                </div>
                <div>
                  <span className="text-muted-foreground">Financement demandé : </span>
                  {data.fundingAmount} €
                </div>
                <div>
                  <span className="text-muted-foreground">Durée : </span>
                  {data.projectDuration}
                </div>
                <div>
                  <span className="text-muted-foreground">Objectifs : </span>
                  {data.objectives}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="border-t pt-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="w-4 h-4" />
            Envoyé le{" "}
            {format(new Date(doc.sent_at), "dd MMMM yyyy à HH:mm", { locale: fr })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-display font-bold flex items-center gap-2">
          <FileText className="w-5 h-5" />
          Documents générés
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
          <Button size="sm" onClick={onNewDocument}>
            <Plus className="w-4 h-4 mr-2" />
            Nouveau document
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : documents.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">
                Aucun document généré pour le moment
              </p>
              <Button onClick={onNewDocument}>
                <Plus className="w-4 h-4 mr-2" />
                Créer votre premier document
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Destinataire</TableHead>
                    <TableHead>Entreprise</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {documents.map((doc) => (
                    <TableRow key={doc.id}>
                      <TableCell className="whitespace-nowrap">
                        {format(new Date(doc.sent_at), "dd MMM yyyy", {
                          locale: fr,
                        })}
                        <br />
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(doc.sent_at), "HH:mm")}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={documentTypeBadgeVariants[doc.document_type] || "default"}>
                          {documentTypeLabels[doc.document_type] || doc.document_type}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{doc.recipient_name}</div>
                        <div className="text-sm text-muted-foreground flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {doc.recipient_email}
                        </div>
                      </TableCell>
                      <TableCell>
                        {doc.recipient_company ? (
                          <div className="flex items-center gap-1">
                            <Building className="w-3 h-3 text-muted-foreground" />
                            {doc.recipient_company}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setSelectedDocument(doc)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Document Detail Modal */}
      <Dialog open={!!selectedDocument} onOpenChange={() => setSelectedDocument(null)}>
        <DialogContent className="max-w-lg">
          {selectedDocument && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  {documentTypeLabels[selectedDocument.document_type] || selectedDocument.document_type}
                </DialogTitle>
              </DialogHeader>
              {renderDocumentDetails(selectedDocument)}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
