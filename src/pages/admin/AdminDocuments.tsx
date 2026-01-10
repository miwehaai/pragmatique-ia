import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  FileText,
  Building,
  Eye,
  EyeOff,
  Upload,
  Loader2,
  Download,
} from "lucide-react";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { DocumentPreview } from "@/components/ui/document-preview";
type DocumentStatut = "brouillon" | "valide" | "signe" | "archive";

interface Document {
  id: string;
  modele_id: string | null;
  client_id: string;
  projet_id: string | null;
  titre_affiche: string;
  categorie: string | null;
  contenu_rempli: string | null;
  fichier_joint: string | null;
  statut: DocumentStatut;
  cree_par: string | null;
  visible_client: boolean;
  created_at: string;
  updated_at: string;
  clients?: {
    nom_entreprise: string;
  };
  projets?: {
    nom_projet: string;
  };
}

interface Client {
  id: string;
  nom_entreprise: string;
}

interface Projet {
  id: string;
  nom_projet: string;
  client_id: string;
}

const statutOptions: { value: DocumentStatut; label: string; color: string }[] = [
  { value: "brouillon", label: "Brouillon", color: "bg-yellow-500/20 text-yellow-500" },
  { value: "valide", label: "Validé", color: "bg-blue-500/20 text-blue-500" },
  { value: "signe", label: "Signé", color: "bg-green-500/20 text-green-500" },
  { value: "archive", label: "Archivé", color: "bg-muted text-muted-foreground" },
];

const categories = [
  "Contrat",
  "Devis",
  "Facture",
  "NDA",
  "Rapport",
  "Diagnostic",
  "Roadmap",
  "Formation",
  "Autre",
];

export default function AdminDocuments() {
  const [search, setSearch] = useState("");
  const [statutFilter, setStatutFilter] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [editingDoc, setEditingDoc] = useState<Document | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [formData, setFormData] = useState({
    client_id: "",
    projet_id: "",
    titre_affiche: "",
    categorie: "",
    contenu_rempli: "",
    statut: "brouillon" as DocumentStatut,
    visible_client: true,
  });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: documents = [], isLoading, refetch } = useQuery({
    queryKey: ["documents", search, statutFilter],
    queryFn: async () => {
      let query = supabase
        .from("documents")
        .select("*, clients(nom_entreprise), projets(nom_projet)")
        .order("updated_at", { ascending: false });

      if (statutFilter !== "all") {
        query = query.eq("statut", statutFilter as DocumentStatut);
      }

      const { data, error } = await query;
      if (error) throw error;

      if (search) {
        const searchLower = search.toLowerCase();
        return (data as Document[]).filter(
          (d) =>
            d.titre_affiche.toLowerCase().includes(searchLower) ||
            d.clients?.nom_entreprise.toLowerCase().includes(searchLower)
        );
      }

      return data as Document[];
    },
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["clients-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, nom_entreprise")
        .order("nom_entreprise");
      if (error) throw error;
      return data as Client[];
    },
  });

  const { data: projets = [] } = useQuery({
    queryKey: ["projets-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("id, nom_projet, client_id")
        .order("nom_projet");
      if (error) throw error;
      return data as Projet[];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("documents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      toast({ title: "Document supprimé" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de supprimer", variant: "destructive" });
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.client_id || !formData.titre_affiche) {
      toast({ title: "Erreur", description: "Client et titre requis", variant: "destructive" });
      return;
    }

    setIsUploading(true);
    let fichierUrl: string | null = editingDoc?.fichier_joint || null;

    try {
      // Upload file if selected
      if (selectedFile) {
        const fileExt = selectedFile.name.split(".").pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `admin/${formData.client_id}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("documents-clients")
          .upload(filePath, selectedFile);

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from("documents-clients")
          .getPublicUrl(filePath);

        fichierUrl = urlData.publicUrl;
      }

      if (editingDoc) {
        const { error } = await supabase
          .from("documents")
          .update({
            client_id: formData.client_id,
            projet_id: formData.projet_id || null,
            titre_affiche: formData.titre_affiche,
            categorie: formData.categorie || null,
            contenu_rempli: formData.contenu_rempli || null,
            fichier_joint: fichierUrl,
            statut: formData.statut,
            visible_client: formData.visible_client,
          })
          .eq("id", editingDoc.id);
        if (error) throw error;
        toast({ title: "Document mis à jour" });
      } else {
        const { error } = await supabase.from("documents").insert({
          client_id: formData.client_id,
          projet_id: formData.projet_id || null,
          titre_affiche: formData.titre_affiche,
          categorie: formData.categorie || null,
          contenu_rempli: formData.contenu_rempli || null,
          fichier_joint: fichierUrl,
          statut: formData.statut,
          visible_client: formData.visible_client,
          cree_par: "admin",
        });
        if (error) throw error;
        toast({ title: "Document créé avec succès" });
      }

      queryClient.invalidateQueries({ queryKey: ["documents"] });
      closeForm();
    } catch (error: any) {
      console.error("Error:", error);
      toast({ title: "Erreur", description: error.message || "Impossible de sauvegarder", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const openEditForm = (doc: Document) => {
    setEditingDoc(doc);
    setFormData({
      client_id: doc.client_id,
      projet_id: doc.projet_id || "",
      titre_affiche: doc.titre_affiche,
      categorie: doc.categorie || "",
      contenu_rempli: doc.contenu_rempli || "",
      statut: doc.statut,
      visible_client: doc.visible_client,
    });
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingDoc(null);
    setSelectedFile(null);
    setFormData({
      client_id: "",
      projet_id: "",
      titre_affiche: "",
      categorie: "",
      contenu_rempli: "",
      statut: "brouillon",
      visible_client: true,
    });
  };

  const getStatutBadge = (statut: DocumentStatut) => {
    const option = statutOptions.find((o) => o.value === statut);
    return <Badge className={option?.color}>{option?.label}</Badge>;
  };

  const filteredProjets = formData.client_id
    ? projets.filter((p) => p.client_id === formData.client_id)
    : projets;

  const DocumentForm = () => (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Client *</Label>
          <Select
            value={formData.client_id}
            onValueChange={(value) =>
              setFormData({ ...formData, client_id: value, projet_id: "" })
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Sélectionner un client" />
            </SelectTrigger>
            <SelectContent>
              {clients.map((client) => (
                <SelectItem key={client.id} value={client.id}>
                  {client.nom_entreprise}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Projet (optionnel)</Label>
          <Select
            value={formData.projet_id}
            onValueChange={(value) => setFormData({ ...formData, projet_id: value })}
            disabled={!formData.client_id}
          >
            <SelectTrigger>
              <SelectValue placeholder="Sélectionner un projet" />
            </SelectTrigger>
            <SelectContent>
              {filteredProjets.map((projet) => (
                <SelectItem key={projet.id} value={projet.id}>
                  {projet.nom_projet}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Titre *</Label>
        <Input
          value={formData.titre_affiche}
          onChange={(e) => setFormData({ ...formData, titre_affiche: e.target.value })}
          required
        />
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Catégorie</Label>
          <Select
            value={formData.categorie}
            onValueChange={(value) => setFormData({ ...formData, categorie: value })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Sélectionner une catégorie" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Statut</Label>
          <Select
            value={formData.statut}
            onValueChange={(value) =>
              setFormData({ ...formData, statut: value as DocumentStatut })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statutOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Contenu (optionnel)</Label>
        <Textarea
          value={formData.contenu_rempli}
          onChange={(e) => setFormData({ ...formData, contenu_rempli: e.target.value })}
          rows={4}
          placeholder="Contenu du document..."
        />
      </div>
      <div className="space-y-2">
        <Label>Fichier joint (optionnel)</Label>
        <FileDropzone
          onFileSelect={setSelectedFile}
          selectedFile={selectedFile}
          onClear={() => setSelectedFile(null)}
          disabled={isUploading}
        />
        {editingDoc?.fichier_joint && !selectedFile && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <FileText className="w-4 h-4" />
            <span>Fichier existant attaché</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => window.open(editingDoc.fichier_joint!, "_blank")}
            >
              <Download className="w-4 h-4 mr-1" />
              Voir
            </Button>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Switch
          checked={formData.visible_client}
          onCheckedChange={(checked) =>
            setFormData({ ...formData, visible_client: checked })
          }
        />
        <Label>Visible par le client</Label>
      </div>
      <div className="flex gap-2 justify-end">
        <Button type="button" variant="outline" onClick={closeForm} disabled={isUploading}>
          Annuler
        </Button>
        <Button type="submit" disabled={isUploading}>
          {isUploading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {selectedFile ? "Upload en cours..." : "Enregistrement..."}
            </>
          ) : (
            editingDoc ? "Mettre à jour" : "Créer le document"
          )}
        </Button>
      </div>
    </form>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Documents AI-Partners</h1>
          <p className="text-muted-foreground">Documents générés pour les clients</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
          <Dialog open={showForm || !!editingDoc} onOpenChange={(open) => !open && closeForm()}>
            <DialogTrigger asChild>
              <Button onClick={() => setShowForm(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Nouveau document
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingDoc ? "Modifier le document" : "Nouveau document"}
                </DialogTitle>
              </DialogHeader>
              <DocumentForm />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher par titre ou client..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statutFilter} onValueChange={setStatutFilter}>
          <SelectTrigger className="w-full md:w-48">
            <SelectValue placeholder="Statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les statuts</SelectItem>
            {statutOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : documents.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              Aucun document trouvé
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Catégorie</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Visible</TableHead>
                    <TableHead>Mis à jour</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {documents.map((doc) => (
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
                        {doc.projets?.nom_projet && (
                          <div className="text-xs text-muted-foreground mt-1">
                            Projet: {doc.projets.nom_projet}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Building className="w-4 h-4 text-muted-foreground" />
                          {doc.clients?.nom_entreprise}
                        </div>
                      </TableCell>
                      <TableCell>{doc.categorie || "-"}</TableCell>
                      <TableCell>{getStatutBadge(doc.statut)}</TableCell>
                      <TableCell>
                        {doc.visible_client ? (
                          <Eye className="w-4 h-4 text-green-500" />
                        ) : (
                          <EyeOff className="w-4 h-4 text-muted-foreground" />
                        )}
                      </TableCell>
                      <TableCell>
                        {format(new Date(doc.updated_at), "dd/MM/yyyy", { locale: fr })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditForm(doc)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => {
                              if (confirm("Supprimer ce document ?")) {
                                deleteMutation.mutate(doc.id);
                              }
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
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
    </div>
  );
}
