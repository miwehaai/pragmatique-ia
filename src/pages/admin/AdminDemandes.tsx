import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Eye,
  Trash2,
  RefreshCw,
  Building,
  Mail,
  Phone,
  User,
  Calendar,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  MessageSquare,
} from "lucide-react";
import { Label } from "@/components/ui/label";

type DemandeStatut = "nouveau" | "en_contact" | "qualifie" | "refuse" | "converti";

interface Demande {
  id: string;
  nom_entreprise: string;
  siret: string | null;
  secteur_activite: string | null;
  nom_contact: string;
  email_contact: string;
  telephone_contact: string | null;
  taille_entreprise: string | null;
  besoins_principaux: string | null;
  origine_demande: string | null;
  statut: DemandeStatut;
  date_demande: string;
  notes_internes: string | null;
}

const statutOptions: { value: DemandeStatut; label: string; color: string }[] = [
  { value: "nouveau", label: "Nouveau", color: "bg-yellow-500/20 text-yellow-500" },
  { value: "en_contact", label: "En contact", color: "bg-blue-500/20 text-blue-500" },
  { value: "qualifie", label: "Qualifié", color: "bg-green-500/20 text-green-500" },
  { value: "refuse", label: "Refusé", color: "bg-red-500/20 text-red-500" },
  { value: "converti", label: "Converti", color: "bg-primary/20 text-primary" },
];

export default function AdminDemandes() {
  const [search, setSearch] = useState("");
  const [statutFilter, setStatutFilter] = useState<string>("all");
  const [selectedDemande, setSelectedDemande] = useState<Demande | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: demandes = [], isLoading, refetch } = useQuery({
    queryKey: ["demandes", search, statutFilter],
    queryFn: async () => {
      let query = supabase
        .from("demandes_inscription")
        .select("*")
        .order("date_demande", { ascending: false });

      if (statutFilter !== "all") {
        query = query.eq("statut", statutFilter as DemandeStatut);
      }

      const { data, error } = await query;
      if (error) throw error;

      if (search) {
        const searchLower = search.toLowerCase();
        return (data as Demande[]).filter(
          (d) =>
            d.nom_entreprise.toLowerCase().includes(searchLower) ||
            d.nom_contact.toLowerCase().includes(searchLower) ||
            d.email_contact.toLowerCase().includes(searchLower)
        );
      }

      return data as Demande[];
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: { statut?: DemandeStatut; notes_internes?: string } }) => {
      const { error } = await supabase
        .from("demandes_inscription")
        .update(updates)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["demandes"] });
      toast({ title: "Demande mise à jour" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de mettre à jour", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("demandes_inscription").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["demandes"] });
      setSelectedDemande(null);
      toast({ title: "Demande supprimée" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de supprimer", variant: "destructive" });
    },
  });

  const handleStatutChange = (id: string, statut: DemandeStatut) => {
    updateMutation.mutate({ id, updates: { statut } });
  };

  const handleSaveNotes = () => {
    if (selectedDemande) {
      updateMutation.mutate({
        id: selectedDemande.id,
        updates: { notes_internes: editNotes },
      });
    }
  };

  const getStatutBadge = (statut: DemandeStatut) => {
    const option = statutOptions.find((o) => o.value === statut);
    return <Badge className={option?.color}>{option?.label}</Badge>;
  };

  const stats = {
    total: demandes.length,
    nouveau: demandes.filter((d) => d.statut === "nouveau").length,
    en_contact: demandes.filter((d) => d.statut === "en_contact").length,
    qualifie: demandes.filter((d) => d.statut === "qualifie").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Demandes d'inscription</h1>
          <p className="text-muted-foreground">Gérez les demandes de contact</p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Actualiser
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
              <FileText className="w-8 h-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Nouvelles</p>
                <p className="text-2xl font-bold text-yellow-500">{stats.nouveau}</p>
              </div>
              <Clock className="w-8 h-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">En contact</p>
                <p className="text-2xl font-bold text-blue-500">{stats.en_contact}</p>
              </div>
              <MessageSquare className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Qualifiées</p>
                <p className="text-2xl font-bold text-green-500">{stats.qualifie}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher par nom, email ou entreprise..."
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
          ) : demandes.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              Aucune demande trouvée
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Entreprise</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Taille</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {demandes.map((demande) => (
                    <TableRow key={demande.id}>
                      <TableCell className="whitespace-nowrap">
                        {format(new Date(demande.date_demande), "dd MMM yyyy", { locale: fr })}
                        <br />
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(demande.date_demande), "HH:mm")}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{demande.nom_entreprise}</div>
                        <div className="text-sm text-muted-foreground">
                          {demande.secteur_activite}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>{demande.nom_contact}</div>
                        <div className="text-sm text-muted-foreground">
                          {demande.email_contact}
                        </div>
                      </TableCell>
                      <TableCell>
                        {demande.taille_entreprise || "-"}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={demande.statut}
                          onValueChange={(value) => handleStatutChange(demande.id, value as DemandeStatut)}
                        >
                          <SelectTrigger className="w-32 h-8">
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
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setSelectedDemande(demande);
                              setEditNotes(demande.notes_internes || "");
                            }}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => {
                              if (confirm("Supprimer cette demande ?")) {
                                deleteMutation.mutate(demande.id);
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

      {/* Detail Dialog */}
      <Dialog open={!!selectedDemande} onOpenChange={() => setSelectedDemande(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Détail de la demande</DialogTitle>
          </DialogHeader>
          {selectedDemande && (
            <div className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <Building className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-medium">{selectedDemande.nom_entreprise}</p>
                      <p className="text-sm text-muted-foreground">
                        {selectedDemande.secteur_activite || "Secteur non renseigné"}
                      </p>
                      {selectedDemande.siret && (
                        <p className="text-sm text-muted-foreground">
                          SIRET: {selectedDemande.siret}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <User className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-medium">{selectedDemande.nom_contact}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Mail className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <a
                        href={`mailto:${selectedDemande.email_contact}`}
                        className="text-primary hover:underline"
                      >
                        {selectedDemande.email_contact}
                      </a>
                    </div>
                  </div>

                  {selectedDemande.telephone_contact && (
                    <div className="flex items-start gap-3">
                      <Phone className="w-5 h-5 text-primary mt-0.5" />
                      <div>
                        <a
                          href={`tel:${selectedDemande.telephone_contact}`}
                          className="text-primary hover:underline"
                        >
                          {selectedDemande.telephone_contact}
                        </a>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <Calendar className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">Demande reçue le</p>
                      <p>
                        {format(new Date(selectedDemande.date_demande), "dd MMMM yyyy 'à' HH:mm", {
                          locale: fr,
                        })}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label>Taille de l'entreprise</Label>
                    <p className="mt-1">{selectedDemande.taille_entreprise || "-"}</p>
                  </div>
                  <div>
                    <Label>Origine de la demande</Label>
                    <p className="mt-1">{selectedDemande.origine_demande || "-"}</p>
                  </div>
                  <div>
                    <Label>Statut actuel</Label>
                    <div className="mt-1">{getStatutBadge(selectedDemande.statut)}</div>
                  </div>
                </div>
              </div>

              {selectedDemande.besoins_principaux && (
                <div>
                  <Label>Besoins exprimés</Label>
                  <p className="mt-1 p-3 bg-muted rounded-lg whitespace-pre-wrap">
                    {selectedDemande.besoins_principaux}
                  </p>
                </div>
              )}

              <div>
                <Label>Notes internes</Label>
                <Textarea
                  className="mt-1"
                  rows={4}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Ajoutez des notes internes..."
                />
                <Button className="mt-2" onClick={handleSaveNotes}>
                  Enregistrer les notes
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
