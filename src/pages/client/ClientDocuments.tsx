import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  FileText,
  Download,
  Eye,
  Clock,
  Filter,
  Upload,
  Plus,
  CheckCircle,
  XCircle,
  Trash2,
  Loader2,
  FileSignature,
} from "lucide-react";
import { DocumentPreview } from "@/components/ui/document-preview";
import { DocumentPreviewModal } from "@/components/admin/DocumentPreviewModal";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useState } from "react";
import { toast } from "sonner";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { SignatureDialog } from "@/components/client/SignatureDialog";

interface Document {
  id: string;
  titre_affiche: string;
  categorie: string | null;
  statut: string;
  created_at: string;
  fichier_joint: string | null;
  contenu_rempli: string | null;
  type_document: string | null;
  client_id: string;
  montant_ht: number | null;
  montant_ttc: number | null;
  taux_tva: number | null;
  numero_document: string | null;
  projets?: { nom_projet: string } | null;
  clients?: { nom_entreprise: string; email_contact: string; adresse: string | null } | null;
}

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
  projets?: { nom_projet: string } | null;
  types_document_client?: { titre: string } | null;
}

interface TypeDocument {
  id: string;
  titre: string;
  code_interne: string;
  description: string | null;
  obligatoire: boolean;
}

interface Projet {
  id: string;
  nom_projet: string;
}

export default function ClientDocuments() {
  const { clientUser } = useClientAuth();
  const queryClient = useQueryClient();
  const [categorieFilter, setCategorieFilter] = useState<string>("all");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedTypeDocument, setSelectedTypeDocument] = useState<string>("");
  const [selectedProjet, setSelectedProjet] = useState<string>("");
  const [commentaire, setCommentaire] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [signatureDialogOpen, setSignatureDialogOpen] = useState(false);
  const [selectedDocForSignature, setSelectedDocForSignature] = useState<Document | null>(null);
  const [previewDocument, setPreviewDocument] = useState<Document | null>(null);

  // Fetch IA Partners documents (from 'documents' table)
  const { data: documents = [], isLoading: isLoadingDocs } = useQuery({
    queryKey: ["client-documents", clientUser?.client_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select(`
          id, titre_affiche, categorie, statut, created_at, fichier_joint,
          contenu_rempli, type_document, client_id, montant_ht, montant_ttc, taux_tva, numero_document,
          projets (nom_projet),
          clients (nom_entreprise, email_contact, adresse)
        `)
        .eq("visible_client", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Document[];
    },
    enabled: !!clientUser?.client_id,
  });

  // Fetch client uploaded documents (from 'documents_client' table)
  const { data: myDocuments = [], isLoading: isLoadingMyDocs } = useQuery({
    queryKey: ["my-documents", clientUser?.client_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents_client")
        .select(`
          *,
          projets (nom_projet),
          types_document_client (titre)
        `)
        .order("date_upload", { ascending: false });

      if (error) throw error;
      return data as DocumentClient[];
    },
    enabled: !!clientUser?.client_id,
  });

  // Fetch document types
  const { data: typesDocument = [] } = useQuery({
    queryKey: ["types-document-client"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("types_document_client")
        .select("*")
        .order("titre");

      if (error) throw error;
      return data as TypeDocument[];
    },
  });

  // Fetch client projects
  const { data: projets = [] } = useQuery({
    queryKey: ["client-projets", clientUser?.client_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("id, nom_projet")
        .order("nom_projet");

      if (error) throw error;
      return data as Projet[];
    },
    enabled: !!clientUser?.client_id,
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (doc: DocumentClient) => {
      // Delete file from storage first
      if (doc.fichier) {
        const path = doc.fichier.split('/').slice(-2).join('/');
        await supabase.storage.from("documents-clients").remove([path]);
      }
      
      // Delete record
      const { error } = await supabase
        .from("documents_client")
        .delete()
        .eq("id", doc.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-documents"] });
      toast.success("Document supprimé");
    },
    onError: () => {
      toast.error("Erreur lors de la suppression");
    },
  });

  const handleFileSelect = (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Le fichier ne doit pas dépasser 10 Mo");
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile || !clientUser?.client_id) {
      toast.error("Veuillez sélectionner un fichier");
      return;
    }

    setIsUploading(true);

    try {
      // Generate unique filename
      const fileExt = selectedFile.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${clientUser.client_id}/${fileName}`;

      // Upload to storage
      const { error: uploadError } = await supabase.storage
        .from("documents-clients")
        .upload(filePath, selectedFile);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from("documents-clients")
        .getPublicUrl(filePath);

      // Create record in database
      const { error: dbError } = await supabase
        .from("documents_client")
        .insert({
          client_id: clientUser.client_id,
          projet_id: selectedProjet && selectedProjet !== "none" ? selectedProjet : null,
          type_document_id: selectedTypeDocument || null,
          fichier: urlData.publicUrl,
          commentaire_client: commentaire || null,
        });

      if (dbError) throw dbError;

      toast.success("Document uploadé avec succès");
      queryClient.invalidateQueries({ queryKey: ["my-documents"] });
      
      // Reset form
      setUploadDialogOpen(false);
      setSelectedFile(null);
      setSelectedTypeDocument("");
      setSelectedProjet("");
      setCommentaire("");
    } catch (error: any) {
      console.error("Upload error:", error);
      toast.error(error.message || "Erreur lors de l'upload");
    } finally {
      setIsUploading(false);
    }
  };

  const categories = [...new Set(documents.map((d) => d.categorie).filter(Boolean))];

  const filteredDocuments = categorieFilter === "all"
    ? documents
    : documents.filter((d) => d.categorie === categorieFilter);

  const getStatutBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      brouillon: { label: "Brouillon", className: "bg-gray-500/20 text-gray-500" },
      valide: { label: "Validé", className: "bg-green-500/20 text-green-500" },
      signe: { label: "Signé", className: "bg-blue-500/20 text-blue-500" },
      archive: { label: "Archivé", className: "bg-muted text-muted-foreground" },
    };
    const variant = variants[statut] || { label: statut, className: "bg-muted text-muted-foreground" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  const getValidationBadge = (doc: DocumentClient) => {
    if (doc.valide_admin) {
      return (
        <Badge className="bg-green-100 text-green-800">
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <SectionTitleWithHelp
          title="Documents"
          description="Gérez vos documents et justificatifs"
          tooltip="Retrouvez ici les documents partagés par AI-Partners (contrats, livrables) et uploadez vos propres justificatifs pour validation."
        />
      </div>

      <Tabs defaultValue="received" className="space-y-6">
        <TabsList>
          <TabsTrigger value="received">Documents reçus</TabsTrigger>
          <TabsTrigger value="uploaded">Mes uploads</TabsTrigger>
        </TabsList>

        {/* Documents received from IA Partners */}
        <TabsContent value="received" className="space-y-6">
          {/* Filter */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Select value={categorieFilter} onValueChange={setCategorieFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Toutes catégories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes catégories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat || ""}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">Total documents</p>
                <p className="text-2xl font-bold">{documents.length}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">Validés</p>
                <p className="text-2xl font-bold text-green-500">
                  {documents.filter((d) => d.statut === "valide").length}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">Signés</p>
                <p className="text-2xl font-bold text-blue-500">
                  {documents.filter((d) => d.statut === "signe").length}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">En attente</p>
                <p className="text-2xl font-bold text-yellow-500">
                  {documents.filter((d) => d.statut === "brouillon").length}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Documents Table */}
          <Card>
            <CardContent className="p-0">
              {isLoadingDocs ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredDocuments.length === 0 ? (
                <div className="text-center py-12">
                  <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">Aucun document disponible</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Document</TableHead>
                        <TableHead>Catégorie</TableHead>
                        <TableHead>Projet</TableHead>
                        <TableHead>Statut</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDocuments.map((doc) => (
                        <TableRow key={doc.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <DocumentPreview
                                fileUrl={doc.fichier_joint}
                                fileName={doc.titre_affiche}
                                size="sm"
                              />
                              <span className="font-medium">{doc.titre_affiche}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            {doc.categorie ? (
                              <Badge variant="outline">{doc.categorie}</Badge>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell>
                            {doc.projets?.nom_projet || "-"}
                          </TableCell>
                          <TableCell>{getStatutBadge(doc.statut)}</TableCell>
                          <TableCell>
                            {format(new Date(doc.created_at), "dd/MM/yyyy", { locale: fr })}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button 
                                variant="ghost" 
                                size="icon"
                                title="Demander une signature"
                                onClick={() => {
                                  setSelectedDocForSignature(doc);
                                  setSignatureDialogOpen(true);
                                }}
                              >
                                <FileSignature className="w-4 h-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                title="Voir"
                                onClick={() => setPreviewDocument(doc)}
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                              {doc.fichier_joint && (
                                <Button 
                                  variant="ghost" 
                                  size="icon"
                                  title="Télécharger"
                                  onClick={() => window.open(doc.fichier_joint!, "_blank")}
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* My uploaded documents */}
        <TabsContent value="uploaded" className="space-y-6">
          {/* Documents obligatoires */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                Documents obligatoires
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {typesDocument
                .filter((t) => t.obligatoire)
                .map((type) => {
                  const existingDoc = myDocuments.find(
                    (d) => d.type_document_id === type.id
                  );
                  const isUploadingThis = isUploading && selectedTypeDocument === type.id;
                  
                  return (
                    <div
                      key={type.id}
                      className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 border rounded-lg bg-muted/30"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{type.titre}</span>
                          <Badge variant="destructive" className="text-xs">
                            Obligatoire
                          </Badge>
                        </div>
                        {type.description && (
                          <p className="text-sm text-muted-foreground mt-1">
                            {type.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {existingDoc ? (
                          <>
                            {getValidationBadge(existingDoc)}
                            {existingDoc.fichier && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => window.open(existingDoc.fichier!, "_blank")}
                              >
                                <Download className="w-4 h-4 mr-1" />
                                Voir
                              </Button>
                            )}
                            {!existingDoc.valide_admin && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => deleteMutation.mutate(existingDoc)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                          </>
                        ) : (
                          <div className="flex items-center gap-2">
                            <input
                              type="file"
                              id={`file-${type.id}`}
                              className="hidden"
                              accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file || !clientUser?.client_id) return;
                                
                                if (file.size > 10 * 1024 * 1024) {
                                  toast.error("Le fichier ne doit pas dépasser 10 Mo");
                                  return;
                                }

                                setSelectedTypeDocument(type.id);
                                setIsUploading(true);

                                try {
                                  const fileExt = file.name.split(".").pop();
                                  const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
                                  const filePath = `${clientUser.client_id}/${fileName}`;

                                  const { error: uploadError } = await supabase.storage
                                    .from("documents-clients")
                                    .upload(filePath, file);

                                  if (uploadError) throw uploadError;

                                  const { data: urlData } = supabase.storage
                                    .from("documents-clients")
                                    .getPublicUrl(filePath);

                                  const { error: dbError } = await supabase
                                    .from("documents_client")
                                    .insert({
                                      client_id: clientUser.client_id,
                                      type_document_id: type.id,
                                      fichier: urlData.publicUrl,
                                    });

                                  if (dbError) throw dbError;

                                  toast.success(`${type.titre} uploadé avec succès`);
                                  queryClient.invalidateQueries({ queryKey: ["my-documents"] });
                                } catch (error: any) {
                                  console.error("Upload error:", error);
                                  toast.error(error.message || "Erreur lors de l'upload");
                                } finally {
                                  setIsUploading(false);
                                  setSelectedTypeDocument("");
                                  e.target.value = "";
                                }
                              }}
                              disabled={isUploadingThis}
                            />
                            <label
                              htmlFor={`file-${type.id}`}
                              className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md cursor-pointer transition-colors ${
                                isUploadingThis
                                  ? "bg-muted text-muted-foreground cursor-not-allowed"
                                  : "bg-primary text-primary-foreground hover:bg-primary/90"
                              }`}
                            >
                              {isUploadingThis ? (
                                <>
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                  Upload...
                                </>
                              ) : (
                                <>
                                  <Upload className="w-4 h-4" />
                                  Déposer
                                </>
                              )}
                            </label>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </CardContent>
          </Card>

          {/* Upload document supplémentaire */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Plus className="w-5 h-5 text-primary" />
                  Autres documents
                </span>
                <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm">
                      <Plus className="w-4 h-4 mr-2" />
                      Ajouter
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Uploader un document</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label>Type de document</Label>
                        <Select value={selectedTypeDocument} onValueChange={setSelectedTypeDocument}>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner un type" />
                          </SelectTrigger>
                          <SelectContent>
                            {typesDocument.map((type) => (
                              <SelectItem key={type.id} value={type.id}>
                                {type.titre}
                                {type.obligatoire && " *"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <Label>Projet (optionnel)</Label>
                        <Select value={selectedProjet} onValueChange={setSelectedProjet}>
                          <SelectTrigger>
                            <SelectValue placeholder="Associer à un projet" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Aucun projet</SelectItem>
                            {projets.map((projet) => (
                              <SelectItem key={projet.id} value={projet.id}>
                                {projet.nom_projet}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <Label>Fichier</Label>
                        <div className="mt-2">
                          <FileDropzone
                            onFileSelect={handleFileSelect}
                            selectedFile={selectedFile}
                            onClear={() => setSelectedFile(null)}
                            disabled={isUploading}
                          />
                        </div>
                      </div>

                      <div>
                        <Label>Commentaire (optionnel)</Label>
                        <Textarea
                          value={commentaire}
                          onChange={(e) => setCommentaire(e.target.value)}
                          placeholder="Ajoutez un commentaire pour l'équipe..."
                          rows={3}
                        />
                      </div>

                      <Button
                        className="w-full"
                        onClick={handleUpload}
                        disabled={!selectedFile || isUploading}
                      >
                        {isUploading ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Upload en cours...
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4 mr-2" />
                            Uploader
                          </>
                        )}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs text-muted-foreground">Total uploadés</p>
                  <p className="text-xl font-bold">{myDocuments.length}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs text-muted-foreground">Validés</p>
                  <p className="text-xl font-bold text-green-500">
                    {myDocuments.filter((d) => d.valide_admin).length}
                  </p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs text-muted-foreground">En attente</p>
                  <p className="text-xl font-bold text-yellow-500">
                    {myDocuments.filter((d) => !d.valide_admin && !d.commentaire_admin).length}
                  </p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs text-muted-foreground">Rejetés</p>
                  <p className="text-xl font-bold text-red-500">
                    {myDocuments.filter((d) => !d.valide_admin && d.commentaire_admin).length}
                  </p>
                </div>
              </div>

              {/* My Documents Table */}
              {isLoadingMyDocs ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : myDocuments.length === 0 ? (
                <div className="text-center py-8">
                  <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground text-sm">Aucun document uploadé</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead>Projet</TableHead>
                        <TableHead>Date d'upload</TableHead>
                        <TableHead>Statut</TableHead>
                        <TableHead>Commentaire admin</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {myDocuments.map((doc) => (
                        <TableRow key={doc.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <DocumentPreview
                                fileUrl={doc.fichier}
                                fileName={doc.types_document_client?.titre || "Document"}
                                size="sm"
                              />
                              <span className="font-medium">
                                {doc.types_document_client?.titre || "Non spécifié"}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            {doc.projets?.nom_projet || "-"}
                          </TableCell>
                          <TableCell>
                            {format(new Date(doc.date_upload), "dd/MM/yyyy HH:mm", { locale: fr })}
                          </TableCell>
                          <TableCell>{getValidationBadge(doc)}</TableCell>
                          <TableCell className="max-w-[200px]">
                            {doc.commentaire_admin ? (
                              <p className="text-sm text-muted-foreground truncate">
                                {doc.commentaire_admin}
                              </p>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              {doc.fichier && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => window.open(doc.fichier!, "_blank")}
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                              )}
                              {!doc.valide_admin && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-destructive hover:text-destructive"
                                  onClick={() => deleteMutation.mutate(doc)}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Signature Dialog */}
      {selectedDocForSignature && (
        <SignatureDialog
          document={selectedDocForSignature}
          open={signatureDialogOpen}
          onOpenChange={(open) => {
            setSignatureDialogOpen(open);
            if (!open) setSelectedDocForSignature(null);
          }}
        />
      )}

      {/* Document Preview Modal */}
      <DocumentPreviewModal
        document={previewDocument ? {
          id: previewDocument.id,
          titre_affiche: previewDocument.titre_affiche,
          fichier_joint: previewDocument.fichier_joint,
          contenu_rempli: previewDocument.contenu_rempli,
          type_document: previewDocument.type_document,
          client_id: previewDocument.client_id,
          montant_ht: previewDocument.montant_ht,
          montant_ttc: previewDocument.montant_ttc,
          taux_tva: previewDocument.taux_tva,
          numero_document: previewDocument.numero_document,
          clients: previewDocument.clients,
        } : null}
        onClose={() => setPreviewDocument(null)}
      />
    </div>
  );
}
