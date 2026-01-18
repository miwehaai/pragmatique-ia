import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import ChargesAutomation from "@/components/admin/ChargesAutomation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  Receipt,
  TrendingDown,
  Repeat,
  MoreHorizontal,
  Edit,
  Trash2,
  Calendar,
  Building,
  CreditCard,
  Wifi,
  Cloud,
  Server,
  FileText,
  Users,
  Package,
  Store,
  Mail,
  Phone,
  RefreshCw,
  Zap,
  Settings,
  CheckCircle,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface Charge {
  id: string;
  libelle: string;
  description: string | null;
  type_charge: "recurrente" | "variable";
  categorie: string;
  montant: number;
  frequence: string | null;
  date_debut: string | null;
  date_fin: string | null;
  date_echeance: string | null;
  fournisseur: string | null;
  fournisseur_id: string | null;
  reference_contrat: string | null;
  actif: boolean;
  notes: string | null;
  created_at: string;
}

interface Fournisseur {
  id: string;
  nom: string;
  type: string | null;
  email: string | null;
  telephone: string | null;
  adresse: string | null;
  siret: string | null;
  notes: string | null;
  actif: boolean;
  created_at: string;
}

const categories = [
  { value: "hebergement", label: "Hébergement / Serveurs", icon: Server },
  { value: "saas", label: "Abonnements SaaS", icon: Cloud },
  { value: "telecom", label: "Télécommunications", icon: Wifi },
  { value: "comptabilite", label: "Comptabilité / Juridique", icon: FileText },
  { value: "assurance", label: "Assurances", icon: Building },
  { value: "prestataires", label: "Prestataires externes", icon: Users },
  { value: "marketing", label: "Marketing / Communication", icon: Package },
  { value: "bancaire", label: "Frais bancaires", icon: CreditCard },
  { value: "autre", label: "Autres", icon: Receipt },
];

const typeFournisseur = [
  { value: "abonnement", label: "Abonnement / SaaS" },
  { value: "prestataire", label: "Prestataire" },
  { value: "fournisseur", label: "Fournisseur" },
  { value: "partenaire", label: "Partenaire" },
];

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

export default function AdminCharges() {
  const queryClient = useQueryClient();
  const [mainTab, setMainTab] = useState("charges");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [fournisseurDialogOpen, setFournisseurDialogOpen] = useState(false);
  const [editingCharge, setEditingCharge] = useState<Charge | null>(null);
  const [editingFournisseur, setEditingFournisseur] = useState<Fournisseur | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  
  const [formData, setFormData] = useState({
    libelle: "",
    description: "",
    type_charge: "recurrente" as "recurrente" | "variable",
    categorie: "saas",
    montant: 0,
    frequence: "mensuel",
    date_debut: "",
    date_fin: "",
    date_echeance: "",
    fournisseur: "",
    fournisseur_id: "",
    reference_contrat: "",
    notes: "",
    actif: true,
  });

  const [fournisseurForm, setFournisseurForm] = useState({
    nom: "",
    type: "prestataire",
    email: "",
    telephone: "",
    adresse: "",
    siret: "",
    notes: "",
    actif: true,
  });

  // Queries
  const { data: charges, isLoading } = useQuery({
    queryKey: ["charges-societe"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("charges_societe")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Charge[];
    },
  });

  const { data: fournisseurs } = useQuery({
    queryKey: ["fournisseurs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fournisseurs")
        .select("*")
        .order("nom", { ascending: true });
      if (error) throw error;
      return data as Fournisseur[];
    },
  });

  // Mutations for Charges
  const createChargeMutation = useMutation({
    mutationFn: async (data: Omit<Charge, "id" | "created_at">) => {
      const { error } = await supabase.from("charges_societe").insert(data);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["charges-societe"] });
      toast.success("Charge créée avec succès");
      resetForm();
      setDialogOpen(false);
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const updateChargeMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Charge> }) => {
      const { error } = await supabase
        .from("charges_societe")
        .update(data)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["charges-societe"] });
      toast.success("Charge mise à jour");
      resetForm();
      setDialogOpen(false);
    },
    onError: () => toast.error("Erreur lors de la mise à jour"),
  });

  const deleteChargeMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("charges_societe")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["charges-societe"] });
      toast.success("Charge supprimée");
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  // Mutations for Fournisseurs
  const createFournisseurMutation = useMutation({
    mutationFn: async (data: Omit<Fournisseur, "id" | "created_at">) => {
      const { error } = await supabase.from("fournisseurs").insert(data);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fournisseurs"] });
      toast.success("Fournisseur créé avec succès");
      resetFournisseurForm();
      setFournisseurDialogOpen(false);
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const updateFournisseurMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Fournisseur> }) => {
      const { error } = await supabase
        .from("fournisseurs")
        .update(data)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fournisseurs"] });
      toast.success("Fournisseur mis à jour");
      resetFournisseurForm();
      setFournisseurDialogOpen(false);
    },
    onError: () => toast.error("Erreur lors de la mise à jour"),
  });

  const deleteFournisseurMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("fournisseurs")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fournisseurs"] });
      toast.success("Fournisseur supprimé");
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  const resetForm = () => {
    setFormData({
      libelle: "",
      description: "",
      type_charge: "recurrente",
      categorie: "saas",
      montant: 0,
      frequence: "mensuel",
      date_debut: "",
      date_fin: "",
      date_echeance: "",
      fournisseur: "",
      fournisseur_id: "",
      reference_contrat: "",
      notes: "",
      actif: true,
    });
    setEditingCharge(null);
  };

  const resetFournisseurForm = () => {
    setFournisseurForm({
      nom: "",
      type: "prestataire",
      email: "",
      telephone: "",
      adresse: "",
      siret: "",
      notes: "",
      actif: true,
    });
    setEditingFournisseur(null);
  };

  const handleEditCharge = (charge: Charge) => {
    setEditingCharge(charge);
    setFormData({
      libelle: charge.libelle,
      description: charge.description || "",
      type_charge: charge.type_charge,
      categorie: charge.categorie,
      montant: charge.montant,
      frequence: charge.frequence || "mensuel",
      date_debut: charge.date_debut || "",
      date_fin: charge.date_fin || "",
      date_echeance: charge.date_echeance || "",
      fournisseur: charge.fournisseur || "",
      fournisseur_id: charge.fournisseur_id || "",
      reference_contrat: charge.reference_contrat || "",
      notes: charge.notes || "",
      actif: charge.actif,
    });
    setDialogOpen(true);
  };

  const handleEditFournisseur = (fournisseur: Fournisseur) => {
    setEditingFournisseur(fournisseur);
    setFournisseurForm({
      nom: fournisseur.nom,
      type: fournisseur.type || "prestataire",
      email: fournisseur.email || "",
      telephone: fournisseur.telephone || "",
      adresse: fournisseur.adresse || "",
      siret: fournisseur.siret || "",
      notes: fournisseur.notes || "",
      actif: fournisseur.actif,
    });
    setFournisseurDialogOpen(true);
  };

  const handleSubmitCharge = () => {
    if (!formData.libelle || formData.montant <= 0) {
      toast.error("Veuillez remplir tous les champs obligatoires");
      return;
    }

    const selectedFournisseur = fournisseurs?.find(f => f.id === formData.fournisseur_id);

    const payload = {
      ...formData,
      montant: Number(formData.montant),
      date_debut: formData.date_debut || null,
      date_fin: formData.date_fin || null,
      date_echeance: formData.date_echeance || null,
      description: formData.description || null,
      fournisseur: selectedFournisseur?.nom || formData.fournisseur || null,
      fournisseur_id: formData.fournisseur_id || null,
      reference_contrat: formData.reference_contrat || null,
      notes: formData.notes || null,
    };

    if (editingCharge) {
      updateChargeMutation.mutate({ id: editingCharge.id, data: payload });
    } else {
      createChargeMutation.mutate(payload as any);
    }
  };

  const handleSubmitFournisseur = () => {
    if (!fournisseurForm.nom) {
      toast.error("Le nom du fournisseur est obligatoire");
      return;
    }

    const payload = {
      ...fournisseurForm,
      email: fournisseurForm.email || null,
      telephone: fournisseurForm.telephone || null,
      adresse: fournisseurForm.adresse || null,
      siret: fournisseurForm.siret || null,
      notes: fournisseurForm.notes || null,
    };

    if (editingFournisseur) {
      updateFournisseurMutation.mutate({ id: editingFournisseur.id, data: payload });
    } else {
      createFournisseurMutation.mutate(payload as any);
    }
  };

  const filteredCharges = charges?.filter((c) => {
    if (activeTab === "recurrentes") return c.type_charge === "recurrente";
    if (activeTab === "variables") return c.type_charge === "variable";
    return true;
  });

  const stats = {
    totalMensuel: charges
      ?.filter((c) => c.actif && c.type_charge === "recurrente")
      .reduce((sum, c) => {
        const montant = c.montant;
        if (c.frequence === "annuel") return sum + montant / 12;
        if (c.frequence === "trimestriel") return sum + montant / 3;
        return sum + montant;
      }, 0) || 0,
    totalVariable: charges
      ?.filter((c) => c.actif && c.type_charge === "variable")
      .reduce((sum, c) => sum + c.montant, 0) || 0,
    nbAbonnements: charges?.filter((c) => c.type_charge === "recurrente" && c.actif).length || 0,
    nbPrestataires: charges?.filter((c) => c.type_charge === "variable" && c.actif).length || 0,
    nbFournisseurs: fournisseurs?.filter((f) => f.actif).length || 0,
  };

  const getCategoryIcon = (cat: string) => {
    const category = categories.find((c) => c.value === cat);
    if (category) {
      const Icon = category.icon;
      return <Icon className="w-4 h-4" />;
    }
    return <Receipt className="w-4 h-4" />;
  };

  const getCategoryLabel = (cat: string) => {
    return categories.find((c) => c.value === cat)?.label || cat;
  };

  const getFrequenceLabel = (freq: string | null) => {
    switch (freq) {
      case "mensuel": return "Mensuel";
      case "trimestriel": return "Trimestriel";
      case "annuel": return "Annuel";
      case "ponctuel": return "Ponctuel";
      default: return "-";
    }
  };

  const getTypeFournisseurLabel = (type: string | null) => {
    return typeFournisseur.find((t) => t.value === type)?.label || type || "-";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Gestion des charges</h1>
          <p className="text-muted-foreground">
            Suivez les charges récurrentes et variables de la société
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Charges récurrentes / mois
              <Repeat className="w-4 h-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">
              {formatCurrency(stats.totalMensuel)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.nbAbonnements} abonnement(s) actif(s)
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Charges variables
              <TrendingDown className="w-4 h-4 text-amber-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              {formatCurrency(stats.totalVariable)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.nbPrestataires} prestataire(s)
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Total annuel estimé
              <Calendar className="w-4 h-4 text-blue-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(stats.totalMensuel * 12 + stats.totalVariable)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Projection sur 12 mois
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Total charges
              <Receipt className="w-4 h-4" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{charges?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {charges?.filter((c) => c.actif).length || 0} active(s)
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Fournisseurs
              <Store className="w-4 h-4 text-purple-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{fournisseurs?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.nbFournisseurs} actif(s)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs */}
      <Tabs value={mainTab} onValueChange={setMainTab}>
        <TabsList>
          <TabsTrigger value="charges">
            <Receipt className="w-4 h-4 mr-2" />
            Charges
          </TabsTrigger>
          <TabsTrigger value="fournisseurs">
            <Store className="w-4 h-4 mr-2" />
            Fournisseurs
          </TabsTrigger>
          <TabsTrigger value="automation">
            <Zap className="w-4 h-4 mr-2" />
            Automatisation
          </TabsTrigger>
        </TabsList>

        <TabsContent value="automation" className="mt-4">
          <ChargesAutomation />
        </TabsContent>

        <TabsContent value="charges" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList>
                  <TabsTrigger value="all">Toutes</TabsTrigger>
                  <TabsTrigger value="recurrentes">Récurrentes</TabsTrigger>
                  <TabsTrigger value="variables">Variables</TabsTrigger>
                </TabsList>
              </Tabs>
              <Dialog open={dialogOpen} onOpenChange={(open) => {
                setDialogOpen(open);
                if (!open) resetForm();
              }}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    Ajouter une charge
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>
                      {editingCharge ? "Modifier la charge" : "Nouvelle charge"}
                    </DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="libelle">Libellé *</Label>
                        <Input
                          id="libelle"
                          value={formData.libelle}
                          onChange={(e) => setFormData({ ...formData, libelle: e.target.value })}
                          placeholder="Ex: Abonnement OVHcloud"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="montant">Montant (€) *</Label>
                        <Input
                          id="montant"
                          type="number"
                          value={formData.montant}
                          onChange={(e) => setFormData({ ...formData, montant: parseFloat(e.target.value) || 0 })}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Type de charge</Label>
                        <Select
                          value={formData.type_charge}
                          onValueChange={(v: "recurrente" | "variable") => setFormData({ ...formData, type_charge: v })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="recurrente">Récurrente (abonnement)</SelectItem>
                            <SelectItem value="variable">Variable (prestataire)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Catégorie</Label>
                        <Select
                          value={formData.categorie}
                          onValueChange={(v) => setFormData({ ...formData, categorie: v })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {categories.map((cat) => (
                              <SelectItem key={cat.value} value={cat.value}>
                                <div className="flex items-center gap-2">
                                  <cat.icon className="w-4 h-4" />
                                  {cat.label}
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {formData.type_charge === "recurrente" && (
                      <div className="space-y-2">
                        <Label>Fréquence</Label>
                        <Select
                          value={formData.frequence}
                          onValueChange={(v) => setFormData({ ...formData, frequence: v })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="mensuel">Mensuel</SelectItem>
                            <SelectItem value="trimestriel">Trimestriel</SelectItem>
                            <SelectItem value="annuel">Annuel</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Fournisseur</Label>
                        <Select
                          value={formData.fournisseur_id || "none"}
                          onValueChange={(v) => setFormData({ ...formData, fournisseur_id: v === "none" ? "" : v })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner un fournisseur" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Aucun</SelectItem>
                            {fournisseurs?.map((f) => (
                              <SelectItem key={f.id} value={f.id}>
                                {f.nom}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Référence contrat</Label>
                        <Input
                          value={formData.reference_contrat}
                          onChange={(e) => setFormData({ ...formData, reference_contrat: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label>Date début</Label>
                        <Input
                          type="date"
                          value={formData.date_debut}
                          onChange={(e) => setFormData({ ...formData, date_debut: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Date fin</Label>
                        <Input
                          type="date"
                          value={formData.date_fin}
                          onChange={(e) => setFormData({ ...formData, date_fin: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Échéance</Label>
                        <Input
                          type="date"
                          value={formData.date_echeance}
                          onChange={(e) => setFormData({ ...formData, date_echeance: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Description</Label>
                      <Textarea
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        placeholder="Description de la charge..."
                        rows={2}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Notes</Label>
                      <Textarea
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        placeholder="Notes internes..."
                        rows={2}
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setDialogOpen(false)}>
                        Annuler
                      </Button>
                      <Button onClick={handleSubmitCharge}>
                        {editingCharge ? "Mettre à jour" : "Créer"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Libellé</TableHead>
                    <TableHead>Catégorie</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Fréquence</TableHead>
                    <TableHead>Montant</TableHead>
                    <TableHead>Fournisseur</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCharges?.map((charge) => (
                    <TableRow key={charge.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{charge.libelle}</p>
                          {charge.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1">
                              {charge.description}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getCategoryIcon(charge.categorie)}
                          <span className="text-sm">{getCategoryLabel(charge.categorie)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {charge.type_charge === "recurrente" ? (
                          <Badge variant="outline" className="bg-primary/10 text-primary">
                            <Repeat className="w-3 h-3 mr-1" />
                            Récurrente
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-amber-500/10 text-amber-600">
                            Variable
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{getFrequenceLabel(charge.frequence)}</TableCell>
                      <TableCell className="font-medium">
                        {formatCurrency(charge.montant)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {charge.fournisseur || "-"}
                      </TableCell>
                      <TableCell>
                        {charge.actif ? (
                          <Badge className="bg-green-500/10 text-green-600">Active</Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEditCharge(charge)}>
                              <Edit className="w-4 h-4 mr-2" />
                              Modifier
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => updateChargeMutation.mutate({
                                id: charge.id,
                                data: { actif: !charge.actif }
                              })}
                            >
                              {charge.actif ? "Désactiver" : "Activer"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => {
                                if (confirm("Supprimer cette charge ?")) {
                                  deleteChargeMutation.mutate(charge.id);
                                }
                              }}
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredCharges?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        Aucune charge enregistrée
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fournisseurs" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Liste des fournisseurs</CardTitle>
              <Dialog open={fournisseurDialogOpen} onOpenChange={(open) => {
                setFournisseurDialogOpen(open);
                if (!open) resetFournisseurForm();
              }}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    Ajouter un fournisseur
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>
                      {editingFournisseur ? "Modifier le fournisseur" : "Nouveau fournisseur"}
                    </DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="nom">Nom *</Label>
                        <Input
                          id="nom"
                          value={fournisseurForm.nom}
                          onChange={(e) => setFournisseurForm({ ...fournisseurForm, nom: e.target.value })}
                          placeholder="Ex: OVHcloud"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Type</Label>
                        <Select
                          value={fournisseurForm.type}
                          onValueChange={(v) => setFournisseurForm({ ...fournisseurForm, type: v })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {typeFournisseur.map((t) => (
                              <SelectItem key={t.value} value={t.value}>
                                {t.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Email</Label>
                        <Input
                          type="email"
                          value={fournisseurForm.email}
                          onChange={(e) => setFournisseurForm({ ...fournisseurForm, email: e.target.value })}
                          placeholder="contact@example.com"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Téléphone</Label>
                        <Input
                          value={fournisseurForm.telephone}
                          onChange={(e) => setFournisseurForm({ ...fournisseurForm, telephone: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>SIRET</Label>
                      <Input
                        value={fournisseurForm.siret}
                        onChange={(e) => setFournisseurForm({ ...fournisseurForm, siret: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Adresse</Label>
                      <Textarea
                        value={fournisseurForm.adresse}
                        onChange={(e) => setFournisseurForm({ ...fournisseurForm, adresse: e.target.value })}
                        rows={2}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Notes</Label>
                      <Textarea
                        value={fournisseurForm.notes}
                        onChange={(e) => setFournisseurForm({ ...fournisseurForm, notes: e.target.value })}
                        rows={2}
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setFournisseurDialogOpen(false)}>
                        Annuler
                      </Button>
                      <Button onClick={handleSubmitFournisseur}>
                        {editingFournisseur ? "Mettre à jour" : "Créer"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nom</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Téléphone</TableHead>
                    <TableHead>SIRET</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fournisseurs?.map((fournisseur) => (
                    <TableRow key={fournisseur.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Store className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">{fournisseur.nom}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {getTypeFournisseurLabel(fournisseur.type)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {fournisseur.email ? (
                          <div className="flex items-center gap-1 text-sm">
                            <Mail className="w-3 h-3" />
                            {fournisseur.email}
                          </div>
                        ) : "-"}
                      </TableCell>
                      <TableCell>
                        {fournisseur.telephone ? (
                          <div className="flex items-center gap-1 text-sm">
                            <Phone className="w-3 h-3" />
                            {fournisseur.telephone}
                          </div>
                        ) : "-"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {fournisseur.siret || "-"}
                      </TableCell>
                      <TableCell>
                        {fournisseur.actif ? (
                          <Badge className="bg-green-500/10 text-green-600">Actif</Badge>
                        ) : (
                          <Badge variant="secondary">Inactif</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEditFournisseur(fournisseur)}>
                              <Edit className="w-4 h-4 mr-2" />
                              Modifier
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => updateFournisseurMutation.mutate({
                                id: fournisseur.id,
                                data: { actif: !fournisseur.actif }
                              })}
                            >
                              {fournisseur.actif ? "Désactiver" : "Activer"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => {
                                if (confirm("Supprimer ce fournisseur ?")) {
                                  deleteFournisseurMutation.mutate(fournisseur.id);
                                }
                              }}
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                  {fournisseurs?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        Aucun fournisseur enregistré
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
