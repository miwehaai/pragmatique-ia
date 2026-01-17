import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/admin/AdminLayout";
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
  reference_contrat: string | null;
  actif: boolean;
  notes: string | null;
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
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCharge, setEditingCharge] = useState<Charge | null>(null);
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
    reference_contrat: "",
    notes: "",
    actif: true,
  });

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

  const createMutation = useMutation({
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

  const updateMutation = useMutation({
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

  const deleteMutation = useMutation({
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
      reference_contrat: "",
      notes: "",
      actif: true,
    });
    setEditingCharge(null);
  };

  const handleEdit = (charge: Charge) => {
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
      reference_contrat: charge.reference_contrat || "",
      notes: charge.notes || "",
      actif: charge.actif,
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.libelle || formData.montant <= 0) {
      toast.error("Veuillez remplir tous les champs obligatoires");
      return;
    }

    const payload = {
      ...formData,
      montant: Number(formData.montant),
      date_debut: formData.date_debut || null,
      date_fin: formData.date_fin || null,
      date_echeance: formData.date_echeance || null,
      description: formData.description || null,
      fournisseur: formData.fournisseur || null,
      reference_contrat: formData.reference_contrat || null,
      notes: formData.notes || null,
    };

    if (editingCharge) {
      updateMutation.mutate({ id: editingCharge.id, data: payload });
    } else {
      createMutation.mutate(payload as any);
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

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Gestion des charges</h1>
            <p className="text-muted-foreground">
              Suivez les charges récurrentes et variables de la société
            </p>
          </div>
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
                    <Input
                      value={formData.fournisseur}
                      onChange={(e) => setFormData({ ...formData, fournisseur: e.target.value })}
                      placeholder="Ex: OVHcloud, Stripe..."
                    />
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
                  <Button onClick={handleSubmit}>
                    {editingCharge ? "Mettre à jour" : "Créer"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
        </div>

        {/* Table */}
        <Card>
          <CardHeader>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList>
                <TabsTrigger value="all">Toutes</TabsTrigger>
                <TabsTrigger value="recurrentes">Récurrentes</TabsTrigger>
                <TabsTrigger value="variables">Variables</TabsTrigger>
              </TabsList>
            </Tabs>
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
                          <DropdownMenuItem onClick={() => handleEdit(charge)}>
                            <Edit className="w-4 h-4 mr-2" />
                            Modifier
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => updateMutation.mutate({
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
                                deleteMutation.mutate(charge.id);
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
      </div>
    </AdminLayout>
  );
}
