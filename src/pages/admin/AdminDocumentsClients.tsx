import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Search,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  MessageSquare,
  Download,
  Filter,
} from "lucide-react";
import { DocumentPreview } from "@/components/ui/document-preview";
import { ClientDocumentPreviewModal } from "@/components/admin/ClientDocumentPreviewModal";

interface DocumentClient {
  id: string;
  client_id: string;
  projet_id: string | null;
  type_document_id: string | null;
  fichier: string | null;
  commentaire_client: string | null;
  valide_admin: boolean;
  commentaire_admin: string | null;
  date_upload: string;
  created_at: string;
  clients?: { nom_entreprise: string };
  projets?: { nom_projet: string } | null;
  types_document_client?: { titre: string } | null;
}

export default function AdminDocumentsClients() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [selectedDocument, setSelectedDocument] = useState<DocumentClient | null>(null);
  const [previewDocument, setPreviewDocument] = useState<DocumentClient | null>(null);
  const [commentaire, setCommentaire] = useState("");

  const { data: documents, isLoading } = useQuery({
    queryKey: ["documents-clients"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents_client")
        .select(`
          *,
          clients(nom_entreprise),
          projets(nom_projet),
          types_document_client(titre)
        `)
        .order("date_upload", { ascending: false });

      if (error) throw error;
      return data as DocumentClient[];
    },
  });

  const validateMutation = useMutation({
    mutationFn: async ({ id, valide, commentaire }: { id: string; valide: boolean; commentaire: string }) => {
      // Get document details for email
      const doc = documents?.find(d => d.id === id);
      
      const { error } = await supabase
        .from("documents_client")
        .update({
          valide_admin: valide,
          commentaire_admin: commentaire,
        })
        .eq("id", id);

      if (error) throw error;

      // Send email notification
      if (doc?.clients?.nom_entreprise) {
        try {
          // Get client email
          const { data: clientData } = await supabase
            .from("clients")
            .select("email_contact")
            .eq("id", doc.client_id)
            .single();

          if (clientData?.email_contact) {
            await supabase.functions.invoke("send-notification-email", {
              body: {
                type: valide ? "document_validated" : "document_rejected",
                recipient_email: clientData.email_contact,
                recipient_name: doc.clients.nom_entreprise,
                details: {
                  document_name: doc.types_document_client?.titre || "Document",
                  comment: commentaire || undefined,
                },
              },
            });
          }
        } catch (emailError) {
          console.error("Failed to send email notification:", emailError);
          // Don't fail the mutation if email fails
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents-clients"] });
      toast.success("Document mis à jour");
      setSelectedDocument(null);
      setCommentaire("");
    },
    onError: () => {
      toast.error("Erreur lors de la mise à jour");
    },
  });

  const filteredDocuments = documents?.filter((doc) => {
    const matchesSearch =
      doc.clients?.nom_entreprise?.toLowerCase().includes(search.toLowerCase()) ||
      doc.types_document_client?.titre?.toLowerCase().includes(search.toLowerCase()) ||
      doc.projets?.nom_projet?.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "validated" && doc.valide_admin) ||
      (filterStatus === "pending" && !doc.valide_admin && !doc.commentaire_admin) ||
      (filterStatus === "rejected" && !doc.valide_admin && doc.commentaire_admin);

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (doc: DocumentClient) => {
    if (doc.valide_admin) {
      return (
        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
          <CheckCircle className="w-3 h-3 mr-1" />
          Validé
        </Badge>
      );
    }
    if (doc.commentaire_admin) {
      return (
        <Badge variant="destructive">
          <XCircle className="w-3 h-3 mr-1" />
          Rejeté
        </Badge>
      );
    }
    return (
      <Badge variant="secondary">
        <Clock className="w-3 h-3 mr-1" />
        En attente
      </Badge>
    );
  };

  const stats = {
    total: documents?.length || 0,
    pending: documents?.filter((d) => !d.valide_admin && !d.commentaire_admin).length || 0,
    validated: documents?.filter((d) => d.valide_admin).length || 0,
    rejected: documents?.filter((d) => !d.valide_admin && d.commentaire_admin).length || 0,
  };

  const openValidationDialog = (doc: DocumentClient) => {
    setSelectedDocument(doc);
    setCommentaire(doc.commentaire_admin || "");
  };

  const handleValidate = (valide: boolean) => {
    if (!selectedDocument) return;
    validateMutation.mutate({
      id: selectedDocument.id,
      valide,
      commentaire,
    });
  };

  const handlePreviewFile = (doc: DocumentClient) => {
    setPreviewDocument(doc);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold">Documents clients</h1>
        <p className="text-muted-foreground">
          Gérez et validez les documents uploadés par les clients
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Total</span>
            </div>
            <p className="text-2xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-yellow-600" />
              <span className="text-sm text-muted-foreground">En attente</span>
            </div>
            <p className="text-2xl font-bold text-yellow-600">{stats.pending}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="text-sm text-muted-foreground">Validés</span>
            </div>
            <p className="text-2xl font-bold text-green-600">{stats.validated}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-600" />
              <span className="text-sm text-muted-foreground">Rejetés</span>
            </div>
            <p className="text-2xl font-bold text-red-600">{stats.rejected}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Rechercher par client, type ou projet..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-full sm:w-48">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Filtrer par statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="pending">En attente</SelectItem>
                <SelectItem value="validated">Validés</SelectItem>
                <SelectItem value="rejected">Rejetés</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Documents Table */}
      <Card>
        <CardHeader>
          <CardTitle>Liste des documents</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Chargement...
            </div>
          ) : filteredDocuments?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Aucun document trouvé
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Type de document</TableHead>
                  <TableHead>Projet</TableHead>
                  <TableHead>Date d'upload</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDocuments?.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium">
                      {doc.clients?.nom_entreprise || "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <DocumentPreview
                          fileUrl={doc.fichier}
                          fileName={doc.types_document_client?.titre || "Document"}
                          size="sm"
                        />
                        <span>{doc.types_document_client?.titre || "Non spécifié"}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {doc.projets?.nom_projet || "—"}
                    </TableCell>
                    <TableCell>
                      {format(new Date(doc.date_upload), "dd MMM yyyy", {
                        locale: fr,
                      })}
                    </TableCell>
                    <TableCell>{getStatusBadge(doc)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {doc.fichier && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handlePreviewFile(doc)}
                            title="Voir le document"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openValidationDialog(doc)}
                          title="Voir / Valider"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Validation Dialog */}
      <Dialog open={!!selectedDocument} onOpenChange={() => setSelectedDocument(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Validation du document</DialogTitle>
          </DialogHeader>
          {selectedDocument && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Client</span>
                  <p className="font-medium">
                    {selectedDocument.clients?.nom_entreprise}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Type</span>
                  <p className="font-medium">
                    {selectedDocument.types_document_client?.titre || "Non spécifié"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Projet</span>
                  <p className="font-medium">
                    {selectedDocument.projets?.nom_projet || "—"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Date d'upload</span>
                  <p className="font-medium">
                    {format(new Date(selectedDocument.date_upload), "dd MMM yyyy", {
                      locale: fr,
                    })}
                  </p>
                </div>
              </div>

              {selectedDocument.commentaire_client && (
                <div>
                  <span className="text-sm text-muted-foreground">
                    Commentaire du client
                  </span>
                  <p className="mt-1 p-3 bg-muted rounded-md text-sm">
                    {selectedDocument.commentaire_client}
                  </p>
                </div>
              )}

              {selectedDocument.fichier && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => handlePreviewFile(selectedDocument)}
                >
                  <Eye className="h-4 w-4 mr-2" />
                  Voir le document
                </Button>
              )}

              <div>
                <label className="text-sm text-muted-foreground flex items-center gap-1 mb-2">
                  <MessageSquare className="h-4 w-4" />
                  Commentaire admin
                </label>
                <Textarea
                  value={commentaire}
                  onChange={(e) => setCommentaire(e.target.value)}
                  placeholder="Ajoutez un commentaire (optionnel)..."
                  rows={3}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => handleValidate(false)}
                  disabled={validateMutation.isPending}
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  Rejeter
                </Button>
                <Button
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  onClick={() => handleValidate(true)}
                  disabled={validateMutation.isPending}
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Valider
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Document Preview Modal */}
      <ClientDocumentPreviewModal
        document={previewDocument}
        onClose={() => setPreviewDocument(null)}
      />
    </div>
  );
}
