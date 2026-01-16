import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  FolderKanban,
  Building,
} from "lucide-react";

type ProjetStatut = "en_preparation" | "en_cours" | "suspendu" | "termine";

interface Projet {
  id: string;
  client_id: string;
  nom_projet: string;
  date_debut: string | null;
  statut: ProjetStatut;
  etape_actuelle_id: string | null;
  created_at: string;
  clients?: {
    nom_entreprise: string;
  };
  etapes_accompagnement?: {
    libelle: string;
  };
}

interface Client {
  id: string;
  nom_entreprise: string;
}

interface Etape {
  id: string;
  libelle: string;
  ordre: number;
}

const statutOptions: { value: ProjetStatut; label: string; color: string }[] = [
  { value: "en_preparation", label: "En préparation", color: "bg-yellow-500/20 text-yellow-500" },
  { value: "en_cours", label: "En cours", color: "bg-blue-500/20 text-blue-500" },
  { value: "suspendu", label: "Suspendu", color: "bg-orange-500/20 text-orange-500" },
  { value: "termine", label: "Terminé", color: "bg-green-500/20 text-green-500" },
];

export default function AdminProjets() {
  const [search, setSearch] = useState("");
  const [statutFilter, setStatutFilter] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [editingProjet, setEditingProjet] = useState<Projet | null>(null);
  const [formData, setFormData] = useState({
    client_id: "",
    nom_projet: "",
    date_debut: "",
    statut: "en_preparation" as ProjetStatut,
    etape_actuelle_id: "",
  });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: projets = [], isLoading, refetch } = useQuery({
    queryKey: ["projets", search, statutFilter],
    queryFn: async () => {
      let query = supabase
        .from("projets")
        .select("*, clients(nom_entreprise), etapes_accompagnement(libelle)")
        .order("created_at", { ascending: false });

      if (statutFilter !== "all") {
        query = query.eq("statut", statutFilter as ProjetStatut);
      }

      const { data, error } = await query;
      if (error) throw error;

      if (search) {
        const searchLower = search.toLowerCase();
        return (data as Projet[]).filter(
          (p) =>
            p.nom_projet.toLowerCase().includes(searchLower) ||
            p.clients?.nom_entreprise.toLowerCase().includes(searchLower)
        );
      }

      return data as Projet[];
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

  const { data: etapes = [] } = useQuery({
    queryKey: ["etapes-accompagnement"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("etapes_accompagnement")
        .select("*")
        .order("ordre");
      if (error) throw error;
      return data as Etape[];
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase.from("projets").insert({
        client_id: data.client_id,
        nom_projet: data.nom_projet,
        date_debut: data.date_debut || null,
        statut: data.statut,
        etape_actuelle_id: data.etape_actuelle_id || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projets"] });
      closeForm();
      toast({ title: "Projet créé avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de créer le projet", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      const { error } = await supabase
        .from("projets")
        .update({
          client_id: data.client_id,
          nom_projet: data.nom_projet,
          date_debut: data.date_debut || null,
          statut: data.statut,
          etape_actuelle_id: data.etape_actuelle_id || null,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projets"] });
      closeForm();
      toast({ title: "Projet mis à jour" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de mettre à jour", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("projets").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projets"] });
      toast({ title: "Projet supprimé" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de supprimer", variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.client_id || !formData.nom_projet) {
      toast({ title: "Erreur", description: "Client et nom du projet requis", variant: "destructive" });
      return;
    }
    if (editingProjet) {
      updateMutation.mutate({ id: editingProjet.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const openEditForm = (projet: Projet) => {
    setEditingProjet(projet);
    setFormData({
      client_id: projet.client_id,
      nom_projet: projet.nom_projet,
      date_debut: projet.date_debut || "",
      statut: projet.statut,
      etape_actuelle_id: projet.etape_actuelle_id || "",
    });
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingProjet(null);
    setFormData({
      client_id: "",
      nom_projet: "",
      date_debut: "",
      statut: "en_preparation",
      etape_actuelle_id: "",
    });
  };

  const getStatutBadge = (statut: ProjetStatut) => {
    const option = statutOptions.find((o) => o.value === statut);
    return <Badge className={option?.color}>{option?.label}</Badge>;
  };

  const stats = {
    total: projets.length,
    en_cours: projets.filter((p) => p.statut === "en_cours").length,
    en_preparation: projets.filter((p) => p.statut === "en_preparation").length,
    termine: projets.filter((p) => p.statut === "termine").length,
  };

  const projetFormContent = (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="client_id">Client *</Label>
        <Select
          value={formData.client_id}
          onValueChange={(value) => setFormData({ ...formData, client_id: value })}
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
        <Label htmlFor="nom_projet">Nom du projet *</Label>
        <Input
          id="nom_projet"
          value={formData.nom_projet}
          onChange={(e) => setFormData({ ...formData, nom_projet: e.target.value })}
          required
        />
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="date_debut">Date de début</Label>
          <Input
            id="date_debut"
            type="date"
            value={formData.date_debut}
            onChange={(e) => setFormData({ ...formData, date_debut: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="statut">Statut</Label>
          <Select
            value={formData.statut}
            onValueChange={(value) => setFormData({ ...formData, statut: value as ProjetStatut })}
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
        <Label htmlFor="etape_actuelle_id">Étape actuelle</Label>
        <Select
          value={formData.etape_actuelle_id}
          onValueChange={(value) => setFormData({ ...formData, etape_actuelle_id: value })}
        >
          <SelectTrigger>
            <SelectValue placeholder="Sélectionner une étape" />
          </SelectTrigger>
          <SelectContent>
            {etapes.map((etape) => (
              <SelectItem key={etape.id} value={etape.id}>
                {etape.ordre}. {etape.libelle}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex gap-2 justify-end">
        <Button type="button" variant="outline" onClick={closeForm}>
          Annuler
        </Button>
        <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
          {editingProjet ? "Mettre à jour" : "Créer le projet"}
        </Button>
      </div>
    </form>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Projets</h1>
          <p className="text-muted-foreground">Gérez les projets d'accompagnement</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
          <Dialog open={showForm || !!editingProjet} onOpenChange={(open) => !open && closeForm()}>
            <DialogTrigger asChild>
              <Button onClick={() => setShowForm(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Nouveau projet
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>
                  {editingProjet ? "Modifier le projet" : "Nouveau projet"}
                </DialogTitle>
              </DialogHeader>
              {projetFormContent}
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Total</p>
            <p className="text-2xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">En cours</p>
            <p className="text-2xl font-bold text-blue-500">{stats.en_cours}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">En préparation</p>
            <p className="text-2xl font-bold text-yellow-500">{stats.en_preparation}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Terminés</p>
            <p className="text-2xl font-bold text-green-500">{stats.termine}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher par nom ou client..."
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
          ) : projets.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              Aucun projet trouvé
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Projet</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Date début</TableHead>
                    <TableHead>Étape</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {projets.map((projet) => (
                    <TableRow key={projet.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <FolderKanban className="w-4 h-4 text-primary" />
                          <span className="font-medium">{projet.nom_projet}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Building className="w-4 h-4 text-muted-foreground" />
                          {projet.clients?.nom_entreprise}
                        </div>
                      </TableCell>
                      <TableCell>
                        {projet.date_debut
                          ? format(new Date(projet.date_debut), "dd/MM/yyyy", { locale: fr })
                          : "-"}
                      </TableCell>
                      <TableCell>
                        {projet.etapes_accompagnement?.libelle || "-"}
                      </TableCell>
                      <TableCell>{getStatutBadge(projet.statut)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditForm(projet)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => {
                              if (confirm("Supprimer ce projet ?")) {
                                deleteMutation.mutate(projet.id);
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
