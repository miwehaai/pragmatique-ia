import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Plus,
  Edit,
  Euro,
  Building2,
  FileText,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  ExternalLink,
  Search,
  History,
} from "lucide-react";

interface AideSubvention {
  id: string;
  nom: string;
  code: string;
  description: string | null;
  organisme: string;
  type_beneficiaire: "client" | "prestataire" | "les_deux";
  montant_fixe: number | null;
  pourcentage_max: number | null;
  plafond: number | null;
  conditions_eligibilite: string | null;
  documents_requis: string[] | null;
  url_info: string | null;
  actif: boolean;
  created_at: string;
}

interface AideDocument {
  id: string;
  document_id: string;
  aide_id: string;
  montant: number;
  versee_a: "client" | "prestataire";
  statut: string;
  date_demande: string | null;
  date_accord: string | null;
  date_versement: string | null;
  numero_dossier: string | null;
  notes: string | null;
  created_at: string;
  aides_subventions?: AideSubvention;
  documents?: {
    id: string;
    numero_document: string;
    titre_affiche: string;
    type_document: string | null;
    created_at: string;
    montant_ht: number | null;
    statut: string;
    clients?: { id: string; nom_entreprise: string };
    projets?: { id: string; nom_projet: string } | null;
  };
}

interface SuiviDemande {
  id: string;
  aide_document_id: string;
  date_action: string;
  action: string;
  effectue_par: "nous" | "client";
  description: string | null;
  prochaine_action: string | null;
  date_prochaine_action: string | null;
}

const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  prevue: { label: "Prévue", color: "bg-gray-100 text-gray-800", icon: <Clock className="h-3 w-3" /> },
  demande_en_cours: { label: "Demande en cours", color: "bg-blue-100 text-blue-800", icon: <FileText className="h-3 w-3" /> },
  accordee: { label: "Accordée", color: "bg-green-100 text-green-800", icon: <CheckCircle className="h-3 w-3" /> },
  versee: { label: "Versée", color: "bg-emerald-100 text-emerald-800", icon: <Euro className="h-3 w-3" /> },
  refusee: { label: "Refusée", color: "bg-red-100 text-red-800", icon: <XCircle className="h-3 w-3" /> },
};

const beneficiaireLabels: Record<string, string> = {
  client: "Versée au client",
  prestataire: "Versée au prestataire",
  les_deux: "Client ou prestataire",
};

const AdminAidesSubventions = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("catalogue");
  const [showAideDialog, setShowAideDialog] = useState(false);
  const [showSuiviDialog, setShowSuiviDialog] = useState(false);
  const [selectedAide, setSelectedAide] = useState<AideSubvention | null>(null);
  const [selectedAideDoc, setSelectedAideDoc] = useState<AideDocument | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterOrganisme, setFilterOrganisme] = useState<string>("all");
  const [filterStatut, setFilterStatut] = useState<string>("all");

  const [aideForm, setAideForm] = useState({
    nom: "",
    code: "",
    description: "",
    organisme: "",
    type_beneficiaire: "client" as "client" | "prestataire" | "les_deux",
    montant_fixe: "",
    pourcentage_max: "",
    plafond: "",
    conditions_eligibilite: "",
    url_info: "",
    actif: true,
  });

  const [suiviForm, setSuiviForm] = useState({
    action: "",
    effectue_par: "nous" as "nous" | "client",
    description: "",
    prochaine_action: "",
    date_prochaine_action: "",
  });

  // Fetch all subsidies
  const { data: aides, isLoading: aidesLoading } = useQuery({
    queryKey: ["aides-subventions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("aides_subventions")
        .select("*")
        .order("nom");
      if (error) throw error;
      return data as AideSubvention[];
    },
  });

  // Fetch subsidies applied to documents (pending ones for us)
  const { data: aidesDocuments, isLoading: aidesDocsLoading } = useQuery({
    queryKey: ["aides-documents-suivi"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("aides_documents")
        .select(`
          *,
          aides_subventions(*),
          documents(
            id,
            numero_document, 
            titre_affiche, 
            type_document,
            created_at,
            montant_ht,
            statut,
            clients(id, nom_entreprise),
            projets:projet_id(id, nom_projet)
          )
        `)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as AideDocument[];
    },
  });

  // Fetch tracking history for selected aide
  const { data: suiviHistory } = useQuery({
    queryKey: ["suivi-demandes", selectedAideDoc?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("suivi_demandes_aides")
        .select("*")
        .eq("aide_document_id", selectedAideDoc!.id)
        .order("date_action", { ascending: false });
      if (error) throw error;
      return data as SuiviDemande[];
    },
    enabled: !!selectedAideDoc,
  });

  // Mutations
  const saveAideMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        nom: aideForm.nom,
        code: aideForm.code,
        description: aideForm.description || null,
        organisme: aideForm.organisme,
        type_beneficiaire: aideForm.type_beneficiaire,
        montant_fixe: aideForm.montant_fixe ? parseFloat(aideForm.montant_fixe) : null,
        pourcentage_max: aideForm.pourcentage_max ? parseFloat(aideForm.pourcentage_max) : null,
        plafond: aideForm.plafond ? parseFloat(aideForm.plafond) : null,
        conditions_eligibilite: aideForm.conditions_eligibilite || null,
        url_info: aideForm.url_info || null,
        actif: aideForm.actif,
      };

      if (selectedAide) {
        const { error } = await supabase
          .from("aides_subventions")
          .update(payload)
          .eq("id", selectedAide.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("aides_subventions").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["aides-subventions"] });
      toast.success(selectedAide ? "Aide mise à jour" : "Aide créée");
      setShowAideDialog(false);
      resetAideForm();
    },
    onError: (error) => {
      toast.error("Erreur lors de la sauvegarde");
      console.error(error);
    },
  });

  const updateAideDocStatut = useMutation({
    mutationFn: async ({ id, statut }: { id: string; statut: string }) => {
      const updates: Record<string, unknown> = { statut };
      if (statut === "versee") updates.date_versement = new Date().toISOString().split("T")[0];
      if (statut === "accordee") updates.date_accord = new Date().toISOString().split("T")[0];

      const { error } = await supabase.from("aides_documents").update(updates as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["aides-documents-suivi"] });
      toast.success("Statut mis à jour");
    },
  });

  const addSuiviMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("suivi_demandes_aides").insert({
        aide_document_id: selectedAideDoc!.id,
        action: suiviForm.action,
        effectue_par: suiviForm.effectue_par,
        description: suiviForm.description || null,
        prochaine_action: suiviForm.prochaine_action || null,
        date_prochaine_action: suiviForm.date_prochaine_action || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suivi-demandes"] });
      toast.success("Action ajoutée");
      setSuiviForm({ action: "", effectue_par: "nous", description: "", prochaine_action: "", date_prochaine_action: "" });
    },
  });

  const resetAideForm = () => {
    setSelectedAide(null);
    setAideForm({
      nom: "",
      code: "",
      description: "",
      organisme: "",
      type_beneficiaire: "client",
      montant_fixe: "",
      pourcentage_max: "",
      plafond: "",
      conditions_eligibilite: "",
      url_info: "",
      actif: true,
    });
  };

  const openEditAide = (aide: AideSubvention) => {
    setSelectedAide(aide);
    setAideForm({
      nom: aide.nom,
      code: aide.code,
      description: aide.description || "",
      organisme: aide.organisme,
      type_beneficiaire: aide.type_beneficiaire,
      montant_fixe: aide.montant_fixe?.toString() || "",
      pourcentage_max: aide.pourcentage_max?.toString() || "",
      plafond: aide.plafond?.toString() || "",
      conditions_eligibilite: aide.conditions_eligibilite || "",
      url_info: aide.url_info || "",
      actif: aide.actif,
    });
    setShowAideDialog(true);
  };

  // Filter and stats
  const organismes = [...new Set(aides?.map((a) => a.organisme) || [])];

  const pendingForUs = aidesDocuments?.filter(
    (ad) => ad.versee_a === "prestataire" && !["versee", "refusee"].includes(ad.statut)
  );

  const filteredAidesDocuments = aidesDocuments?.filter((ad) => {
    const matchesOrg = filterOrganisme === "all" || ad.aides_subventions?.organisme === filterOrganisme;
    const matchesStatut = filterStatut === "all" || ad.statut === filterStatut;
    const matchesSearch =
      !searchTerm ||
      ad.documents?.clients?.nom_entreprise?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ad.aides_subventions?.nom?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesOrg && matchesStatut && matchesSearch;
  });

  const stats = {
    total: aidesDocuments?.length || 0,
    enAttente: aidesDocuments?.filter((a) => a.statut === "demande_en_cours").length || 0,
    accordees: aidesDocuments?.filter((a) => a.statut === "accordee").length || 0,
    versees: aidesDocuments?.filter((a) => a.statut === "versee").length || 0,
    montantVerse: aidesDocuments?.filter((a) => a.statut === "versee").reduce((acc, a) => acc + a.montant, 0) || 0,
    montantEnAttente:
      aidesDocuments?.filter((a) => ["demande_en_cours", "accordee"].includes(a.statut)).reduce((acc, a) => acc + a.montant, 0) || 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Aides & Subventions</h1>
          <p className="text-muted-foreground mt-1">
            Gérez les aides disponibles et suivez les demandes en cours
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total aides actives</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">En attente versement</CardTitle>
            <Clock className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.enAttente + stats.accordees}</div>
            <p className="text-xs text-muted-foreground">
              {stats.montantEnAttente.toLocaleString("fr-FR")} € en attente
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Versées</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.versees}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Montant total versé</CardTitle>
            <Euro className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.montantVerse.toLocaleString("fr-FR")} €</div>
          </CardContent>
        </Card>
      </div>

      {/* Alert for pending payments to us */}
      {pendingForUs && pendingForUs.length > 0 && (
        <Card className="border-yellow-500/50 bg-yellow-50/50 dark:bg-yellow-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2 text-yellow-700 dark:text-yellow-400">
              <AlertCircle className="h-5 w-5" />
              Aides à recevoir
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-yellow-600 dark:text-yellow-300 mb-2">
              {pendingForUs.length} aide(s) en attente de versement au prestataire pour un total de{" "}
              {pendingForUs.reduce((acc, a) => acc + a.montant, 0).toLocaleString("fr-FR")} €
            </p>
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="catalogue">Catalogue des aides</TabsTrigger>
          <TabsTrigger value="suivi">Suivi des demandes</TabsTrigger>
        </TabsList>

        {/* Catalogue Tab */}
        <TabsContent value="catalogue" className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                resetAideForm();
                setShowAideDialog(true);
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              Nouvelle aide
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Aides et subventions disponibles</CardTitle>
              <CardDescription>Liste des aides configurées dans le système</CardDescription>
            </CardHeader>
            <CardContent>
              {aidesLoading ? (
                <div className="text-center py-8 text-muted-foreground">Chargement...</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nom</TableHead>
                      <TableHead>Organisme</TableHead>
                      <TableHead>Bénéficiaire</TableHead>
                      <TableHead>Montant</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {aides?.map((aide) => (
                      <TableRow key={aide.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{aide.nom}</p>
                            <p className="text-xs text-muted-foreground">{aide.code}</p>
                          </div>
                        </TableCell>
                        <TableCell>{aide.organisme}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{beneficiaireLabels[aide.type_beneficiaire]}</Badge>
                        </TableCell>
                        <TableCell>
                          {aide.montant_fixe && <span>{aide.montant_fixe.toLocaleString("fr-FR")} €</span>}
                          {aide.pourcentage_max && <span>{aide.pourcentage_max}%</span>}
                          {aide.plafond && (
                            <span className="text-xs text-muted-foreground ml-1">
                              (max {aide.plafond.toLocaleString("fr-FR")} €)
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={aide.actif ? "default" : "secondary"}>
                            {aide.actif ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button variant="ghost" size="icon" onClick={() => openEditAide(aide)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            {aide.url_info && (
                              <Button variant="ghost" size="icon" asChild>
                                <a href={aide.url_info} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-4 w-4" />
                                </a>
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Suivi Tab */}
        <TabsContent value="suivi" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Suivi des demandes d'aides</CardTitle>
              <CardDescription>Toutes les aides appliquées sur les devis et factures</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Filters */}
              <div className="flex gap-4 flex-wrap">
                <div className="flex-1 min-w-[200px]">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Rechercher par client ou aide..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                <Select value={filterOrganisme} onValueChange={setFilterOrganisme}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Organisme" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les organismes</SelectItem>
                    {organismes.map((org) => (
                      <SelectItem key={org} value={org}>
                        {org}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filterStatut} onValueChange={setFilterStatut}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Statut" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les statuts</SelectItem>
                    {Object.entries(statusConfig).map(([key, val]) => (
                      <SelectItem key={key} value={key}>
                        {val.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {aidesDocsLoading ? (
                <div className="text-center py-8 text-muted-foreground">Chargement...</div>
              ) : filteredAidesDocuments?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">Aucune aide trouvée</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Client</TableHead>
                      <TableHead>Devis / Document</TableHead>
                      <TableHead>Projet</TableHead>
                      <TableHead>Aide</TableHead>
                      <TableHead>Organisme</TableHead>
                      <TableHead>Montant aide</TableHead>
                      <TableHead>Versée à</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Dates</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAidesDocuments?.map((ad) => {
                      const status = statusConfig[ad.statut] || statusConfig.prevue;
                      const docTypeLabel = ad.documents?.type_document === "quote" ? "Devis" : 
                                          ad.documents?.type_document === "invoice" ? "Facture" : 
                                          ad.documents?.type_document || "Document";
                      return (
                        <TableRow key={ad.id}>
                          <TableCell>
                            <p className="font-medium">{ad.documents?.clients?.nom_entreprise || "—"}</p>
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                  {docTypeLabel}
                                </Badge>
                                <span className="font-mono text-sm">{ad.documents?.numero_document || "—"}</span>
                              </div>
                              <p className="text-xs text-muted-foreground mt-1">
                                {ad.documents?.titre_affiche}
                              </p>
                              {ad.documents?.montant_ht && (
                                <p className="text-xs text-muted-foreground">
                                  Montant HT: {ad.documents.montant_ht.toLocaleString("fr-FR")} €
                                </p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm">{ad.documents?.projets?.nom_projet || "—"}</p>
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className="font-medium">{ad.aides_subventions?.nom}</p>
                              <p className="text-xs text-muted-foreground">{ad.aides_subventions?.code}</p>
                            </div>
                          </TableCell>
                          <TableCell>{ad.aides_subventions?.organisme}</TableCell>
                          <TableCell className="font-medium text-green-600">
                            {ad.montant.toLocaleString("fr-FR")} €
                          </TableCell>
                          <TableCell>
                            <Badge variant={ad.versee_a === "prestataire" ? "default" : "outline"}>
                              {ad.versee_a === "prestataire" ? "Nous" : "Client"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge className={`${status.color} flex items-center gap-1 w-fit`}>
                              {status.icon}
                              {status.label}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs space-y-0.5">
                              {ad.date_demande && (
                                <p>Demande: {format(new Date(ad.date_demande), "dd/MM/yyyy", { locale: fr })}</p>
                              )}
                              {ad.date_accord && (
                                <p className="text-green-600">Accord: {format(new Date(ad.date_accord), "dd/MM/yyyy", { locale: fr })}</p>
                              )}
                              {ad.date_versement && (
                                <p className="text-emerald-600 font-medium">Versement: {format(new Date(ad.date_versement), "dd/MM/yyyy", { locale: fr })}</p>
                              )}
                              {!ad.date_demande && !ad.date_accord && !ad.date_versement && (
                                <p className="text-muted-foreground">—</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Historique des actions"
                                onClick={() => {
                                  setSelectedAideDoc(ad);
                                  setShowSuiviDialog(true);
                                }}
                              >
                                <History className="h-4 w-4" />
                              </Button>
                              {ad.statut === "prevue" && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => updateAideDocStatut.mutate({ id: ad.id, statut: "demande_en_cours" })}
                                >
                                  Démarrer
                                </Button>
                              )}
                              {ad.statut === "demande_en_cours" && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => updateAideDocStatut.mutate({ id: ad.id, statut: "accordee" })}
                                >
                                  Accordée
                                </Button>
                              )}
                              {ad.statut === "accordee" && (
                                <Button
                                  variant="default"
                                  size="sm"
                                  onClick={() => updateAideDocStatut.mutate({ id: ad.id, statut: "versee" })}
                                >
                                  Versée
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Aide Dialog */}
      <Dialog open={showAideDialog} onOpenChange={setShowAideDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedAide ? "Modifier l'aide" : "Nouvelle aide"}</DialogTitle>
            <DialogDescription>Configurez les informations de l'aide ou subvention</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Label>Nom *</Label>
              <Input
                value={aideForm.nom}
                onChange={(e) => setAideForm({ ...aideForm, nom: e.target.value })}
                placeholder="France Num - Diagnostic IA"
              />
            </div>

            <div>
              <Label>Code *</Label>
              <Input
                value={aideForm.code}
                onChange={(e) => setAideForm({ ...aideForm, code: e.target.value.toUpperCase() })}
                placeholder="FRANCE_NUM_DIAG"
              />
            </div>

            <div>
              <Label>Organisme *</Label>
              <Input
                value={aideForm.organisme}
                onChange={(e) => setAideForm({ ...aideForm, organisme: e.target.value })}
                placeholder="France Num, BPI, OPCO..."
              />
            </div>

            <div>
              <Label>Bénéficiaire *</Label>
              <Select
                value={aideForm.type_beneficiaire}
                onValueChange={(v) => setAideForm({ ...aideForm, type_beneficiaire: v as typeof aideForm.type_beneficiaire })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="client">Versée au client</SelectItem>
                  <SelectItem value="prestataire">Versée au prestataire</SelectItem>
                  <SelectItem value="les_deux">Client ou prestataire</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={aideForm.actif}
                onCheckedChange={(v) => setAideForm({ ...aideForm, actif: v })}
              />
              <Label>Aide active</Label>
            </div>

            <div>
              <Label>Montant fixe (€)</Label>
              <Input
                type="number"
                value={aideForm.montant_fixe}
                onChange={(e) => setAideForm({ ...aideForm, montant_fixe: e.target.value })}
                placeholder="0"
              />
            </div>

            <div>
              <Label>Pourcentage max (%)</Label>
              <Input
                type="number"
                value={aideForm.pourcentage_max}
                onChange={(e) => setAideForm({ ...aideForm, pourcentage_max: e.target.value })}
                placeholder="50"
              />
            </div>

            <div>
              <Label>Plafond (€)</Label>
              <Input
                type="number"
                value={aideForm.plafond}
                onChange={(e) => setAideForm({ ...aideForm, plafond: e.target.value })}
                placeholder="10000"
              />
            </div>

            <div>
              <Label>URL informations</Label>
              <Input
                value={aideForm.url_info}
                onChange={(e) => setAideForm({ ...aideForm, url_info: e.target.value })}
                placeholder="https://..."
              />
            </div>

            <div className="col-span-2">
              <Label>Conditions d'éligibilité</Label>
              <Textarea
                value={aideForm.conditions_eligibilite}
                onChange={(e) => setAideForm({ ...aideForm, conditions_eligibilite: e.target.value })}
                placeholder="TPE/PME de moins de 250 salariés..."
                rows={3}
              />
            </div>

            <div className="col-span-2">
              <Label>Description</Label>
              <Textarea
                value={aideForm.description}
                onChange={(e) => setAideForm({ ...aideForm, description: e.target.value })}
                placeholder="Description de l'aide..."
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAideDialog(false)}>
              Annuler
            </Button>
            <Button onClick={() => saveAideMutation.mutate()} disabled={!aideForm.nom || !aideForm.code || !aideForm.organisme}>
              {saveAideMutation.isPending ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suivi Dialog */}
      <Dialog open={showSuiviDialog} onOpenChange={setShowSuiviDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Suivi de la demande d'aide</DialogTitle>
            <DialogDescription>
              {selectedAideDoc?.aides_subventions?.nom} - {selectedAideDoc?.documents?.clients?.nom_entreprise}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* Add new action */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Ajouter une action</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Action effectuée *</Label>
                    <Input
                      value={suiviForm.action}
                      onChange={(e) => setSuiviForm({ ...suiviForm, action: e.target.value })}
                      placeholder="Dépôt du dossier, Relance..."
                    />
                  </div>
                  <div>
                    <Label>Effectué par</Label>
                    <Select
                      value={suiviForm.effectue_par}
                      onValueChange={(v) => setSuiviForm({ ...suiviForm, effectue_par: v as "nous" | "client" })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nous">Nous</SelectItem>
                        <SelectItem value="client">Client</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Description</Label>
                  <Textarea
                    value={suiviForm.description}
                    onChange={(e) => setSuiviForm({ ...suiviForm, description: e.target.value })}
                    placeholder="Détails de l'action..."
                    rows={2}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Prochaine action</Label>
                    <Input
                      value={suiviForm.prochaine_action}
                      onChange={(e) => setSuiviForm({ ...suiviForm, prochaine_action: e.target.value })}
                      placeholder="À faire ensuite..."
                    />
                  </div>
                  <div>
                    <Label>Date prochaine action</Label>
                    <Input
                      type="date"
                      value={suiviForm.date_prochaine_action}
                      onChange={(e) => setSuiviForm({ ...suiviForm, date_prochaine_action: e.target.value })}
                    />
                  </div>
                </div>
                <Button onClick={() => addSuiviMutation.mutate()} disabled={!suiviForm.action}>
                  Ajouter l'action
                </Button>
              </CardContent>
            </Card>

            {/* History */}
            <div>
              <h4 className="font-medium mb-2">Historique des actions</h4>
              {suiviHistory?.length === 0 ? (
                <p className="text-muted-foreground text-sm">Aucune action enregistrée</p>
              ) : (
                <div className="space-y-2">
                  {suiviHistory?.map((s) => (
                    <Card key={s.id} className="p-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">{s.action}</p>
                          {s.description && <p className="text-sm text-muted-foreground">{s.description}</p>}
                          {s.prochaine_action && (
                            <p className="text-sm mt-1">
                              <span className="text-muted-foreground">Prochaine action:</span> {s.prochaine_action}
                              {s.date_prochaine_action && ` (${format(new Date(s.date_prochaine_action), "dd/MM/yyyy")})`}
                            </p>
                          )}
                        </div>
                        <div className="text-right text-sm">
                          <Badge variant="outline">{s.effectue_par === "nous" ? "Nous" : "Client"}</Badge>
                          <p className="text-muted-foreground mt-1">
                            {format(new Date(s.date_action), "dd/MM/yyyy HH:mm", { locale: fr })}
                          </p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSuiviDialog(false)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminAidesSubventions;
