import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Clock,
  MessageSquare,
  FileCheck,
  UserPlus,
  TrendingUp,
  XCircle,
  LayoutGrid,
  List,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { useNavigate } from "react-router-dom";
import { LeadToClientDialog } from "@/components/admin/LeadToClientDialog";
import { LeadsKanban } from "@/components/admin/LeadsKanban";

type LeadStatus = "nouveau" | "contacte" | "qualifie" | "converti" | "perdu";

interface Lead {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  company_name: string;
  position: string | null;
  sector: string | null;
  employee_count: string | null;
  annual_revenue: string | null;
  siret: string | null;
  message: string | null;
  source: string;
  status: LeadStatus;
  notes_internes: string | null;
  is_eligible: boolean | null;
  wants_contact: boolean | null;
  notification_sent: boolean | null;
  converted_client_id: string | null;
  created_at: string;
  updated_at: string | null;
}

const statusOptions: { value: LeadStatus; label: string; color: string; icon: React.ReactNode }[] = [
  { value: "nouveau", label: "Nouveau", color: "bg-yellow-500/20 text-yellow-500", icon: <Clock className="w-3 h-3" /> },
  { value: "contacte", label: "Contacté", color: "bg-blue-500/20 text-blue-500", icon: <MessageSquare className="w-3 h-3" /> },
  { value: "qualifie", label: "Qualifié", color: "bg-green-500/20 text-green-500", icon: <CheckCircle className="w-3 h-3" /> },
  { value: "converti", label: "Converti", color: "bg-primary/20 text-primary", icon: <TrendingUp className="w-3 h-3" /> },
  { value: "perdu", label: "Perdu", color: "bg-red-500/20 text-red-500", icon: <XCircle className="w-3 h-3" /> },
];

const sourceLabels: Record<string, string> = {
  contact_form: "Formulaire de contact",
  eligibility_form: "Test d'éligibilité",
  partner_form: "Devenir partenaire",
};

export default function AdminDemandes() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [convertDialogOpen, setConvertDialogOpen] = useState(false);
  const [leadToConvert, setLeadToConvert] = useState<Lead | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "kanban">("kanban");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: leads = [], isLoading, refetch } = useQuery({
    queryKey: ["leads", search, statusFilter, sourceFilter],
    queryFn: async () => {
      let query = supabase
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false });

      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter as LeadStatus);
      }

      if (sourceFilter !== "all") {
        query = query.eq("source", sourceFilter);
      }

      const { data, error } = await query;
      if (error) throw error;

      if (search) {
        const searchLower = search.toLowerCase();
        return (data as Lead[]).filter(
          (d) =>
            d.company_name.toLowerCase().includes(searchLower) ||
            d.first_name.toLowerCase().includes(searchLower) ||
            d.last_name.toLowerCase().includes(searchLower) ||
            d.email.toLowerCase().includes(searchLower)
        );
      }

      return data as Lead[];
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: LeadStatus }) => {
      const { error } = await supabase
        .from("leads")
        .update({ status })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      toast({ title: "Statut mis à jour" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de mettre à jour", variant: "destructive" });
    },
  });

  const updateNotesMutation = useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes: string }) => {
      const { error } = await supabase
        .from("leads")
        .update({ notes_internes: notes })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      toast({ title: "Notes enregistrées" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de sauvegarder les notes", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("leads").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      setSelectedLead(null);
      toast({ title: "Demande supprimée" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de supprimer", variant: "destructive" });
    },
  });

  const handleCreateQuote = (lead: Lead) => {
    // Si le lead a été converti en client, on peut créer un devis
    if (lead.converted_client_id) {
      navigate("/admin/documents", { 
        state: { 
          openQuoteGenerator: true,
          clientId: lead.converted_client_id,
        }
      });
    } else {
      // Sinon, on doit d'abord convertir en client
      toast({
        title: "Action requise",
        description: "Vous devez d'abord convertir ce lead en client avant de créer un devis.",
        variant: "destructive",
      });
    }
  };

  const handleConvertToClient = (lead: Lead) => {
    setLeadToConvert(lead);
    setConvertDialogOpen(true);
  };

  const getStatusBadge = (status: LeadStatus) => {
    const option = statusOptions.find((o) => o.value === status);
    return (
      <Badge className={`${option?.color} gap-1`}>
        {option?.icon}
        {option?.label}
      </Badge>
    );
  };

  const getSourceBadge = (source: string) => {
    const colors: Record<string, string> = {
      contact_form: "bg-blue-500/20 text-blue-500",
      eligibility_form: "bg-green-500/20 text-green-500",
      partner_form: "bg-purple-500/20 text-purple-500",
    };
    return <Badge className={colors[source] || "bg-muted text-muted-foreground"}>{sourceLabels[source] || source}</Badge>;
  };

  const formatEmployeeCount = (count: string | null) => {
    const labels: Record<string, string> = {
      "1-9": "1 à 9",
      "10-49": "10 à 49",
      "50-249": "50 à 249",
      "250+": "250+",
    };
    return labels[count || ""] || count || "-";
  };

  const formatRevenue = (revenue: string | null) => {
    const labels: Record<string, string> = {
      "0-500k": "0 - 500k€",
      "500k-1m": "500k - 1M€",
      "1m-5m": "1M - 5M€",
      "5m-20m": "5M - 20M€",
      "20m-50m": "20M - 50M€",
      "50m+": "50M€+",
    };
    return labels[revenue || ""] || revenue || "-";
  };

  const stats = {
    total: leads.length,
    nouveau: leads.filter((d) => d.status === "nouveau").length,
    contacte: leads.filter((d) => d.status === "contacte").length,
    qualifie: leads.filter((d) => d.status === "qualifie").length,
    converti: leads.filter((d) => d.status === "converti").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Pipeline Commercial</h1>
          <p className="text-muted-foreground">Gérez vos leads et convertissez-les en clients</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center border rounded-lg p-1">
            <Button
              variant={viewMode === "kanban" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewMode("kanban")}
              className="gap-2"
            >
              <LayoutGrid className="w-4 h-4" />
              Kanban
            </Button>
            <Button
              variant={viewMode === "list" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewMode("list")}
              className="gap-2"
            >
              <List className="w-4 h-4" />
              Liste
            </Button>
          </div>
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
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
                <p className="text-sm text-muted-foreground">Nouveaux</p>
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
                <p className="text-sm text-muted-foreground">Contactés</p>
                <p className="text-2xl font-bold text-blue-500">{stats.contacte}</p>
              </div>
              <MessageSquare className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Qualifiés</p>
                <p className="text-2xl font-bold text-green-500">{stats.qualifie}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Convertis</p>
                <p className="text-2xl font-bold text-primary">{stats.converti}</p>
              </div>
              <TrendingUp className="w-8 h-8 text-primary" />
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
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full md:w-40">
            <SelectValue placeholder="Statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les statuts</SelectItem>
            {statusOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="w-full md:w-48">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les sources</SelectItem>
            <SelectItem value="contact_form">Formulaire de contact</SelectItem>
            <SelectItem value="eligibility_form">Test d'éligibilité</SelectItem>
            <SelectItem value="partner_form">Devenir partenaire</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* View content */}
      {viewMode === "kanban" ? (
        <LeadsKanban
          leads={leads}
          onViewLead={(lead) => {
            setSelectedLead(lead);
            setEditNotes(lead.notes_internes || "");
          }}
          onConvertLead={handleConvertToClient}
          onCreateQuote={handleCreateQuote}
          onDeleteLead={(lead) => {
            if (confirm("Supprimer cette demande ?")) {
              deleteMutation.mutate(lead.id);
            }
          }}
        />
      ) : (
        /* Table View */
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : leads.length === 0 ? (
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
                      <TableHead>Effectif</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leads.map((lead) => (
                      <TableRow key={lead.id} className={lead.status === "converti" ? "opacity-60" : ""}>
                        <TableCell className="whitespace-nowrap">
                          {format(new Date(lead.created_at), "dd MMM yyyy", { locale: fr })}
                          <br />
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(lead.created_at), "HH:mm")}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{lead.company_name}</div>
                          <div className="text-sm text-muted-foreground">
                            {lead.sector || "-"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>{lead.first_name} {lead.last_name}</div>
                          <div className="text-sm text-muted-foreground">
                            {lead.email}
                          </div>
                        </TableCell>
                        <TableCell>
                          {formatEmployeeCount(lead.employee_count)}
                        </TableCell>
                        <TableCell>
                          <Select
                            value={lead.status}
                            onValueChange={(value) => updateStatusMutation.mutate({ id: lead.id, status: value as LeadStatus })}
                            disabled={lead.status === "converti"}
                          >
                            <SelectTrigger className="w-32 h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {statusOptions.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          {getSourceBadge(lead.source)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setSelectedLead(lead);
                                setEditNotes(lead.notes_internes || "");
                              }}
                              title="Voir détails"
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            {lead.status !== "converti" && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleConvertToClient(lead)}
                                  title="Convertir en client"
                                  className="text-green-600 hover:text-green-700"
                                >
                                  <UserPlus className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleCreateQuote(lead)}
                                  title="Créer un devis"
                                  className="text-primary hover:text-primary"
                                >
                                  <FileCheck className="w-4 h-4" />
                                </Button>
                              </>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => {
                                if (confirm("Supprimer cette demande ?")) {
                                  deleteMutation.mutate(lead.id);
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
      )}

      {/* Detail Dialog */}
      <Dialog open={!!selectedLead} onOpenChange={() => setSelectedLead(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Détail du lead</DialogTitle>
          </DialogHeader>
          {selectedLead && (
            <div className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <Building className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-medium">{selectedLead.company_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {selectedLead.sector || "Secteur non renseigné"}
                      </p>
                      {selectedLead.siret && (
                        <p className="text-sm text-muted-foreground">
                          SIRET: {selectedLead.siret}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <User className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-medium">{selectedLead.first_name} {selectedLead.last_name}</p>
                      {selectedLead.position && (
                        <p className="text-sm text-muted-foreground">{selectedLead.position}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Mail className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <a
                        href={`mailto:${selectedLead.email}`}
                        className="text-primary hover:underline"
                      >
                        {selectedLead.email}
                      </a>
                    </div>
                  </div>

                  {selectedLead.phone && (
                    <div className="flex items-start gap-3">
                      <Phone className="w-5 h-5 text-primary mt-0.5" />
                      <div>
                        <a
                          href={`tel:${selectedLead.phone}`}
                          className="text-primary hover:underline"
                        >
                          {selectedLead.phone}
                        </a>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <Calendar className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">Demande reçue le</p>
                      <p>
                        {format(new Date(selectedLead.created_at), "dd MMMM yyyy 'à' HH:mm", {
                          locale: fr,
                        })}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label>Effectif</Label>
                    <p className="mt-1">{formatEmployeeCount(selectedLead.employee_count)}</p>
                  </div>
                  <div>
                    <Label>Chiffre d'affaires</Label>
                    <p className="mt-1">{formatRevenue(selectedLead.annual_revenue)}</p>
                  </div>
                  <div>
                    <Label>Statut</Label>
                    <div className="mt-1">{getStatusBadge(selectedLead.status)}</div>
                  </div>
                  <div>
                    <Label>Source</Label>
                    <div className="mt-1">{getSourceBadge(selectedLead.source)}</div>
                  </div>
                  <div>
                    <Label>Souhaite être recontacté</Label>
                    <p className="mt-1">
                      {selectedLead.wants_contact ? (
                        <Badge className="bg-green-500/20 text-green-500">Oui</Badge>
                      ) : (
                        <Badge className="bg-muted text-muted-foreground">Non</Badge>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {selectedLead.message && (
                <div>
                  <Label>Message</Label>
                  <p className="mt-1 p-3 bg-muted rounded-lg whitespace-pre-wrap">
                    {selectedLead.message}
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
                <Button 
                  className="mt-2" 
                  onClick={() => updateNotesMutation.mutate({ id: selectedLead.id, notes: editNotes })}
                  disabled={updateNotesMutation.isPending}
                >
                  Enregistrer les notes
                </Button>
              </div>

              {selectedLead.status !== "converti" && (
                <div className="flex gap-3 pt-4 border-t">
                  <Button onClick={() => {
                    setSelectedLead(null);
                    handleConvertToClient(selectedLead);
                  }} className="flex-1">
                    <UserPlus className="w-4 h-4 mr-2" />
                    Convertir en client
                  </Button>
                  <Button onClick={() => handleCreateQuote(selectedLead)} variant="outline" className="flex-1">
                    <FileCheck className="w-4 h-4 mr-2" />
                    Créer un devis
                  </Button>
                  <Button variant="outline" asChild className="flex-1">
                    <a href={`mailto:${selectedLead.email}`}>
                      <Mail className="w-4 h-4 mr-2" />
                      Envoyer un email
                    </a>
                  </Button>
                </div>
              )}

              {selectedLead.status === "converti" && selectedLead.converted_client_id && (
                <div className="flex gap-3 pt-4 border-t">
                  <Button 
                    onClick={() => navigate(`/admin/clients/${selectedLead.converted_client_id}`)} 
                    className="flex-1"
                  >
                    <Building className="w-4 h-4 mr-2" />
                    Voir la fiche client
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Convert to Client Dialog */}
      <LeadToClientDialog
        lead={leadToConvert}
        open={convertDialogOpen}
        onOpenChange={setConvertDialogOpen}
        onSuccess={() => {
          setLeadToConvert(null);
          refetch();
        }}
      />
    </div>
  );
}
