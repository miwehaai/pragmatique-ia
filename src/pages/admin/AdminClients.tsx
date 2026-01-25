import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AddressInput } from "@/components/admin/AddressInput";
import { Checkbox } from "@/components/ui/checkbox";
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
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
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
  Eye,
  Edit,
  Trash2,
  RefreshCw,
  Building,
  Mail,
  Phone,
  MapPin,
  Users,
  FolderKanban,
  CheckSquare,
  Loader2,
  User,
} from "lucide-react";

const secteurs = [
  "Agriculture / Agroalimentaire",
  "BTP / Construction",
  "Commerce / Distribution",
  "Industrie / Manufacturing",
  "Santé / Médical",
  "Services aux entreprises",
  "Tech / Digital",
  "Transport / Logistique",
  "Autre",
];

interface Client {
  id: string;
  nom_entreprise: string;
  siret: string | null;
  secteur_activite: string | null;
  email_contact: string;
  telephone_contact: string | null;
  adresse: string | null;
  created_at: string;
}

interface AddressData {
  adresse: string;
  code_postal: string;
  ville: string;
}

interface ClientFormData {
  nom_entreprise: string;
  siret: string;
  secteur_activite: string;
  email_contact: string;
  telephone_contact: string;
  address: AddressData;
  nom_contact: string;
  nom_projet: string;
}

interface EtapeAccompagnement {
  id: string;
  code: string;
  libelle: string;
  description: string | null;
  ordre: number;
}

const initialFormData: ClientFormData = {
  nom_entreprise: "",
  siret: "",
  secteur_activite: "",
  email_contact: "",
  telephone_contact: "",
  address: {
    adresse: "",
    code_postal: "",
    ville: "",
  },
  nom_contact: "",
  nom_projet: "",
};

export default function AdminClients() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [formData, setFormData] = useState<ClientFormData>(initialFormData);
  const [selectedEtapes, setSelectedEtapes] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState("client");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: clients = [], isLoading, refetch } = useQuery({
    queryKey: ["clients", search],
    queryFn: async () => {
      let query = supabase
        .from("clients")
        .select("*")
        .order("created_at", { ascending: false });

      const { data, error } = await query;
      if (error) throw error;

      if (search) {
        const searchLower = search.toLowerCase();
        return (data as Client[]).filter(
          (c) =>
            c.nom_entreprise.toLowerCase().includes(searchLower) ||
            c.email_contact.toLowerCase().includes(searchLower)
        );
      }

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
      return data as EtapeAccompagnement[];
    },
  });

  // Select all etapes by default when they load
  useEffect(() => {
    if (etapes.length > 0 && selectedEtapes.length === 0 && showForm && !editingClient) {
      setSelectedEtapes(etapes.map((e) => e.id));
    }
  }, [etapes, showForm, editingClient]);

  const { data: clientStats } = useQuery({
    queryKey: ["client-stats"],
    queryFn: async () => {
      const [projetsRes, utilisateursRes] = await Promise.all([
        supabase.from("projets").select("client_id"),
        supabase.from("utilisateurs_client").select("client_id"),
      ]);

      const projets = projetsRes.data || [];
      const utilisateurs = utilisateursRes.data || [];

      const projetsByClient: Record<string, number> = {};
      const utilisateursByClient: Record<string, number> = {};

      projets.forEach((p) => {
        projetsByClient[p.client_id] = (projetsByClient[p.client_id] || 0) + 1;
      });

      utilisateurs.forEach((u) => {
        utilisateursByClient[u.client_id] = (utilisateursByClient[u.client_id] || 0) + 1;
      });

      return { projetsByClient, utilisateursByClient };
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: ClientFormData) => {
      // 1. Create the client
      const { data: clientData, error } = await supabase.from("clients").insert({
        nom_entreprise: data.nom_entreprise,
        siret: data.siret || null,
        secteur_activite: data.secteur_activite || null,
        email_contact: data.email_contact,
        telephone_contact: data.telephone_contact || null,
        adresse: data.address.adresse || null,
        code_postal: data.address.code_postal || null,
        ville: data.address.ville || null,
      }).select().single();
      
      if (error) throw error;

      // 2. Create etapes_client for selected etapes
      if (selectedEtapes.length > 0) {
        const etapesClientData = selectedEtapes.map((etapeId) => ({
          client_id: clientData.id,
          etape_id: etapeId,
          active: true,
        }));

        const { error: etapesError } = await supabase
          .from("etapes_client")
          .insert(etapesClientData);

        if (etapesError) throw etapesError;
      }

      // 3. Create initial project if name provided
      if (data.nom_projet.trim()) {
        const { error: projetError } = await supabase
          .from("projets")
          .insert({
            client_id: clientData.id,
            nom_projet: data.nom_projet,
            statut: "en_preparation",
            date_debut: new Date().toISOString().split("T")[0],
          });

        if (projetError) throw projetError;
      }
      
      // 4. Create user account with credentials and send email
      const { data: session } = await supabase.auth.getSession();
      const accessToken = session?.session?.access_token;
      
      if (!accessToken) {
        console.error("No access token available");
        return { client: clientData, userCreated: false };
      }
      
      const { data: userResult, error: userError } = await supabase.functions.invoke(
        "create-client-user-with-credentials",
        {
          body: {
            email: data.email_contact,
            nom_complet: data.nom_contact || data.nom_entreprise,
            client_id: clientData.id,
            nom_entreprise: data.nom_entreprise,
            telephone: data.telephone_contact || null,
          },
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (userError) {
        console.error("Error creating user:", userError);
        return { client: clientData, userCreated: false };
      }

      return { client: clientData, userCreated: true };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      setShowForm(false);
      setFormData(initialFormData);
      setSelectedEtapes([]);
      setActiveTab("client");
      
      if (result.userCreated) {
        toast({ 
          title: "Client créé avec succès",
          description: "Les identifiants de connexion ont été envoyés par email."
        });
      } else {
        toast({ 
          title: "Client créé",
          description: "Le client a été créé mais l'envoi des identifiants a échoué. Vous pouvez renvoyer les identifiants depuis la fiche client.",
          variant: "default"
        });
      }
    },
    onError: (error: any) => {
      let description = "Impossible de créer le client";
      if (error?.code === "23505" || error?.message?.includes("unique constraint")) {
        if (error?.message?.includes("siret")) {
          description = "Ce numéro SIRET existe déjà dans la base";
        } else if (error?.message?.includes("email")) {
          description = "Cette adresse email existe déjà dans la base";
        } else {
          description = "Un client avec ces informations existe déjà";
        }
      }
      toast({ title: "Erreur", description, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ClientFormData }) => {
      const { error } = await supabase
        .from("clients")
        .update({
          nom_entreprise: data.nom_entreprise,
          siret: data.siret || null,
          secteur_activite: data.secteur_activite || null,
          email_contact: data.email_contact,
          telephone_contact: data.telephone_contact || null,
          adresse: data.address.adresse || null,
          code_postal: data.address.code_postal || null,
          ville: data.address.ville || null,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      setEditingClient(null);
      setFormData(initialFormData);
      toast({ title: "Client mis à jour" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de mettre à jour", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      // Détacher les leads convertis liés à ce client
      await supabase
        .from("leads")
        .update({ converted_client_id: null })
        .eq("converted_client_id", id);

      // Supprimer les étapes client
      await supabase.from("etapes_client").delete().eq("client_id", id);

      // Supprimer les documents client
      await supabase.from("documents_client").delete().eq("client_id", id);

      // Supprimer les activations d'intégration
      await supabase.from("activations_integration").delete().eq("client_id", id);

      // Supprimer les utilisateurs client
      await supabase.from("utilisateurs_client").delete().eq("client_id", id);

      // Supprimer les projets et leurs dépendances
      const { data: projets } = await supabase.from("projets").select("id").eq("client_id", id);
      if (projets) {
        for (const projet of projets) {
          await supabase.from("avancements_projet").delete().eq("projet_id", projet.id);
          await supabase.from("documents").delete().eq("projet_id", projet.id);
          await supabase.from("agents_ia").delete().eq("projet_id", projet.id);
        }
        await supabase.from("projets").delete().eq("client_id", id);
      }

      // Supprimer les déploiements d'agents
      await supabase.from("agent_deployments").delete().eq("client_id", id);
      
      // Supprimer les déploiements de crews
      await supabase.from("crew_deployments").delete().eq("client_id", id);

      // Enfin, supprimer le client
      const { error } = await supabase.from("clients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      toast({ title: "Client supprimé", description: "Le client et toutes ses données ont été supprimés." });
    },
    onError: (error: any) => {
      console.error("Erreur suppression client:", error);
      toast({ 
        title: "Erreur", 
        description: `Impossible de supprimer: ${error?.message || "dépendance non gérée"}`, 
        variant: "destructive" 
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nom_entreprise || !formData.email_contact) {
      toast({ title: "Erreur", description: "Nom et email requis", variant: "destructive" });
      return;
    }
    if (editingClient) {
      updateMutation.mutate({ id: editingClient.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const openEditForm = (client: Client) => {
    setEditingClient(client);
    setFormData({
      nom_entreprise: client.nom_entreprise,
      siret: client.siret || "",
      secteur_activite: client.secteur_activite || "",
      email_contact: client.email_contact,
      telephone_contact: client.telephone_contact || "",
      address: {
        adresse: client.adresse || "",
        code_postal: (client as any).code_postal || "",
        ville: (client as any).ville || "",
      },
      nom_contact: "",
      nom_projet: "",
    });
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingClient(null);
    setFormData(initialFormData);
    setSelectedEtapes([]);
    setActiveTab("client");
  };

  const openNewClientForm = () => {
    setFormData({
      ...initialFormData,
      nom_projet: "Projet IA",
    });
    setSelectedEtapes(etapes.map((e) => e.id));
    setActiveTab("client");
    setShowForm(true);
  };

  const toggleEtape = (etapeId: string) => {
    setSelectedEtapes((prev) =>
      prev.includes(etapeId)
        ? prev.filter((id) => id !== etapeId)
        : [...prev, etapeId]
    );
  };

  const selectAllEtapes = () => setSelectedEtapes(etapes.map((e) => e.id));
  const deselectAllEtapes = () => setSelectedEtapes([]);

  // Form for editing (simple version)
  const editFormContent = (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="nom_entreprise">Nom de l'entreprise *</Label>
          <Input
            id="nom_entreprise"
            value={formData.nom_entreprise}
            onChange={(e) => setFormData({ ...formData, nom_entreprise: e.target.value })}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="siret">SIRET</Label>
          <Input
            id="siret"
            value={formData.siret}
            onChange={(e) => setFormData({ ...formData, siret: e.target.value })}
          />
        </div>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="email_contact">Email de contact *</Label>
          <Input
            id="email_contact"
            type="email"
            value={formData.email_contact}
            onChange={(e) => setFormData({ ...formData, email_contact: e.target.value })}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="telephone_contact">Téléphone</Label>
          <Input
            id="telephone_contact"
            value={formData.telephone_contact}
            onChange={(e) => setFormData({ ...formData, telephone_contact: e.target.value })}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="secteur_activite">Secteur d'activité</Label>
        <Select 
          value={formData.secteur_activite} 
          onValueChange={(value) => setFormData({ ...formData, secteur_activite: value })}
        >
          <SelectTrigger>
            <SelectValue placeholder="Sélectionnez un secteur" />
          </SelectTrigger>
          <SelectContent>
            {secteurs.map((secteur) => (
              <SelectItem key={secteur} value={secteur}>
                {secteur}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <AddressInput
        value={formData.address}
        onChange={(address) => setFormData({ ...formData, address })}
      />
      <div className="flex gap-2 justify-end">
        <Button type="button" variant="outline" onClick={closeForm}>
          Annuler
        </Button>
        <Button type="submit" disabled={updateMutation.isPending}>
          Mettre à jour
        </Button>
      </div>
    </form>
  );

  // Form for new client (full version with tabs)
  const newClientFormContent = (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="client" className="gap-2">
            <Building className="w-4 h-4" />
            Informations client
          </TabsTrigger>
          <TabsTrigger value="accompagnement" className="gap-2">
            <CheckSquare className="w-4 h-4" />
            Accompagnement ({selectedEtapes.length}/{etapes.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="client" className="space-y-4 mt-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="nom_entreprise">Nom de l'entreprise *</Label>
              <Input
                id="nom_entreprise"
                value={formData.nom_entreprise}
                onChange={(e) => {
                  const newName = e.target.value;
                  setFormData({ 
                    ...formData, 
                    nom_entreprise: newName,
                    nom_projet: formData.nom_projet === "Projet IA" || formData.nom_projet === `Projet ${formData.nom_entreprise}` 
                      ? `Projet ${newName}` 
                      : formData.nom_projet
                  });
                }}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="siret">SIRET</Label>
              <Input
                id="siret"
                value={formData.siret}
                onChange={(e) => setFormData({ ...formData, siret: e.target.value })}
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="nom_contact">Nom du contact *</Label>
              <Input
                id="nom_contact"
                value={formData.nom_contact}
                onChange={(e) => setFormData({ ...formData, nom_contact: e.target.value })}
                placeholder="Prénom Nom"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email_contact">Email de contact *</Label>
              <Input
                id="email_contact"
                type="email"
                value={formData.email_contact}
                onChange={(e) => setFormData({ ...formData, email_contact: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="telephone_contact">Téléphone</Label>
              <Input
                id="telephone_contact"
                value={formData.telephone_contact}
                onChange={(e) => setFormData({ ...formData, telephone_contact: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="secteur_activite">Secteur d'activité</Label>
              <Select 
                value={formData.secteur_activite} 
                onValueChange={(value) => setFormData({ ...formData, secteur_activite: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionnez un secteur" />
                </SelectTrigger>
                <SelectContent>
                  {secteurs.map((secteur) => (
                    <SelectItem key={secteur} value={secteur}>
                      {secteur}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <AddressInput
            value={formData.address}
            onChange={(address) => setFormData({ ...formData, address })}
          />

          <div className="space-y-2 pt-4 border-t">
            <Label htmlFor="nom_projet">Nom du premier projet</Label>
            <Input
              id="nom_projet"
              value={formData.nom_projet}
              onChange={(e) => setFormData({ ...formData, nom_projet: e.target.value })}
              placeholder="Ex: Projet IA Commercial"
            />
          </div>
        </TabsContent>

        <TabsContent value="accompagnement" className="space-y-4 mt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Sélectionnez les étapes d'accompagnement pour ce client
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={selectAllEtapes}
              >
                Tout sélectionner
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={deselectAllEtapes}
              >
                Tout désélectionner
              </Button>
            </div>
          </div>

          <div className="space-y-3 max-h-[300px] overflow-y-auto">
            {etapes.map((etape) => (
              <div
                key={etape.id}
                className={`flex items-start gap-3 p-3 rounded-lg border transition-colors cursor-pointer ${
                  selectedEtapes.includes(etape.id)
                    ? "bg-primary/5 border-primary/30"
                    : "hover:bg-muted/50"
                }`}
                onClick={() => toggleEtape(etape.id)}
              >
                <Checkbox
                  checked={selectedEtapes.includes(etape.id)}
                  onCheckedChange={() => toggleEtape(etape.id)}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-medium">
                      {etape.ordre}
                    </span>
                    <span className="font-medium">{etape.libelle}</span>
                  </div>
                  {etape.description && (
                    <p className="text-sm text-muted-foreground mt-1 ml-8">
                      {etape.description}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {selectedEtapes.length === 0 && (
            <p className="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg">
              ⚠️ Aucune étape sélectionnée. Le client n'aura pas d'étapes d'accompagnement configurées.
            </p>
          )}
        </TabsContent>
      </Tabs>

      <div className="flex gap-2 justify-end pt-4 border-t">
        <Button type="button" variant="outline" onClick={closeForm}>
          Annuler
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={
            createMutation.isPending ||
            !formData.nom_entreprise ||
            !formData.email_contact ||
            !formData.nom_contact
          }
        >
          {createMutation.isPending && (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          )}
          Créer le client
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Clients</h1>
          <p className="text-muted-foreground">Gérez les clients AI-Partners</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
          <Dialog open={showForm || !!editingClient} onOpenChange={(open) => !open && closeForm()}>
            <DialogTrigger asChild>
              <Button onClick={openNewClientForm}>
                <Plus className="w-4 h-4 mr-2" />
                Nouveau client
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Building className="w-5 h-5 text-primary" />
                  {editingClient ? "Modifier le client" : "Nouveau client"}
                </DialogTitle>
                {!editingClient && (
                  <DialogDescription>
                    Créez un nouveau client, son projet et envoyez-lui ses identifiants de connexion
                  </DialogDescription>
                )}
              </DialogHeader>
              {editingClient ? editFormContent : newClientFormContent}
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Rechercher par nom ou email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total clients</p>
                <p className="text-2xl font-bold">{clients.length}</p>
              </div>
              <Building className="w-8 h-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : clients.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              Aucun client trouvé
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Entreprise</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Secteur</TableHead>
                    <TableHead>Projets</TableHead>
                    <TableHead>Utilisateurs</TableHead>
                    <TableHead>Créé le</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clients.map((client) => (
                    <TableRow key={client.id}>
                      <TableCell>
                        <div className="font-medium">{client.nom_entreprise}</div>
                        {client.siret && (
                          <div className="text-xs text-muted-foreground">
                            SIRET: {client.siret}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{client.email_contact}</div>
                        {client.telephone_contact && (
                          <div className="text-xs text-muted-foreground">
                            {client.telephone_contact}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>{client.secteur_activite || "-"}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <FolderKanban className="w-4 h-4 text-muted-foreground" />
                          {clientStats?.projetsByClient[client.id] || 0}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Users className="w-4 h-4 text-muted-foreground" />
                          {clientStats?.utilisateursByClient[client.id] || 0}
                        </div>
                      </TableCell>
                      <TableCell>
                        {format(new Date(client.created_at), "dd/MM/yyyy", { locale: fr })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => navigate(`/admin/clients/${client.id}`)}
                            title="Voir la fiche client"
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditForm(client)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => {
                              if (confirm("Supprimer ce client ? Cette action supprimera aussi ses projets.")) {
                                deleteMutation.mutate(client.id);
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
