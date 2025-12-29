import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Search,
  Trash2,
  Eye,
  RefreshCw,
  Users,
  CheckCircle,
  XCircle,
  Mail,
  Phone,
  Building,
  Calendar,
  ArrowLeft,
  LogOut,
  Shield,
  Loader2,
  FileText,
} from "lucide-react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { DocumentGenerator } from "@/components/admin/DocumentGenerator";
import { DocumentHistory } from "@/components/admin/DocumentHistory";

interface Lead {
  id: string;
  created_at: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  position: string | null;
  company_name: string;
  siret: string | null;
  sector: string | null;
  employee_count: string | null;
  annual_revenue: string | null;
  message: string | null;
  source: string;
  is_eligible: boolean | null;
  wants_contact: boolean | null;
  notification_sent: boolean | null;
}

const Admin = () => {
  const navigate = useNavigate();
  const { user, isAdmin, isLoading: authLoading, signOut } = useAdminAuth();
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [eligibilityFilter, setEligibilityFilter] = useState<string>("all");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [activeTab, setActiveTab] = useState("leads");
  const [showDocumentForm, setShowDocumentForm] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Redirect to auth if not logged in
  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    }
  }, [authLoading, user, navigate]);

  const { data: leads = [], isLoading, refetch } = useQuery({
    queryKey: ["leads", search, sourceFilter, eligibilityFilter],
    queryFn: async () => {
      let query = supabase
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false });

      if (sourceFilter !== "all") {
        query = query.eq("source", sourceFilter);
      }

      if (eligibilityFilter === "eligible") {
        query = query.eq("is_eligible", true);
      } else if (eligibilityFilter === "non-eligible") {
        query = query.eq("is_eligible", false);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Filter by search on client side for flexibility
      if (search) {
        const searchLower = search.toLowerCase();
        return (data as Lead[]).filter(
          (lead) =>
            lead.first_name.toLowerCase().includes(searchLower) ||
            lead.last_name.toLowerCase().includes(searchLower) ||
            lead.email.toLowerCase().includes(searchLower) ||
            lead.company_name.toLowerCase().includes(searchLower)
        );
      }

      return data as Lead[];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("leads").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      toast({
        title: "Lead supprimé",
        description: "Le lead a été supprimé avec succès.",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer ce lead.",
        variant: "destructive",
      });
    },
  });

  // Stats
  const totalLeads = leads.length;
  const eligibleLeads = leads.filter((l) => l.is_eligible === true).length;
  const contactFormLeads = leads.filter((l) => l.source === "contact_form").length;
  const eligibilityFormLeads = leads.filter((l) => l.source === "eligibility_form").length;

  // Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel("leads-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "leads",
        },
        () => {
          refetch();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refetch]);

  // Show loading state
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Vérification des droits d'accès...</p>
        </div>
      </div>
    );
  }

  // Show access denied if not admin
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardHeader className="text-center">
            <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-destructive" />
            </div>
            <CardTitle className="text-xl">Accès refusé</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-muted-foreground">
              Vous n'avez pas les droits d'administration nécessaires pour accéder à cette page.
            </p>
            <p className="text-sm text-muted-foreground">
              Connecté en tant que : {user?.email}
            </p>
            <div className="flex gap-2 justify-center">
              <Link to="/">
                <Button variant="outline">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Retour au site
                </Button>
              </Link>
              <Button variant="destructive" onClick={signOut}>
                <LogOut className="w-4 h-4 mr-2" />
                Déconnexion
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Retour au site
              </Button>
            </Link>
            <h1 className="text-xl font-display font-bold">Administration</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground hidden md:block">
              {user?.email}
            </span>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Actualiser
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList>
            <TabsTrigger value="leads" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Leads
            </TabsTrigger>
            <TabsTrigger value="documents" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Documents
            </TabsTrigger>
          </TabsList>

          <TabsContent value="leads" className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Leads
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" />
                <span className="text-2xl font-bold">{totalLeads}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Éligibles
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-500" />
                <span className="text-2xl font-bold">{eligibleLeads}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Formulaire Contact
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-blue-500" />
                <span className="text-2xl font-bold">{contactFormLeads}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Test Éligibilité
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Building className="w-5 h-5 text-purple-500" />
                <span className="text-2xl font-bold">{eligibilityFormLeads}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher par nom, email ou entreprise..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={sourceFilter} onValueChange={setSourceFilter}>
            <SelectTrigger className="w-full md:w-48">
              <SelectValue placeholder="Source" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les sources</SelectItem>
              <SelectItem value="contact_form">Formulaire contact</SelectItem>
              <SelectItem value="eligibility_form">Test éligibilité</SelectItem>
            </SelectContent>
          </Select>
          <Select value={eligibilityFilter} onValueChange={setEligibilityFilter}>
            <SelectTrigger className="w-full md:w-48">
              <SelectValue placeholder="Éligibilité" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les statuts</SelectItem>
              <SelectItem value="eligible">Éligibles</SelectItem>
              <SelectItem value="non-eligible">Non éligibles</SelectItem>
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
            ) : leads.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                Aucun lead trouvé
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Entreprise</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead>Éligibilité</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leads.map((lead) => (
                      <TableRow key={lead.id}>
                        <TableCell className="whitespace-nowrap">
                          {format(new Date(lead.created_at), "dd MMM yyyy", {
                            locale: fr,
                          })}
                          <br />
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(lead.created_at), "HH:mm")}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {lead.first_name} {lead.last_name}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {lead.email}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{lead.company_name}</div>
                          <div className="text-sm text-muted-foreground">
                            {lead.sector}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              lead.source === "contact_form"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {lead.source === "contact_form"
                              ? "Contact"
                              : "Éligibilité"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {lead.is_eligible === null ? (
                            <span className="text-muted-foreground">-</span>
                          ) : lead.is_eligible ? (
                            <Badge className="bg-green-500/10 text-green-500 hover:bg-green-500/20">
                              <CheckCircle className="w-3 h-3 mr-1" />
                              Éligible
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="bg-destructive/10 text-destructive hover:bg-destructive/20">
                              <XCircle className="w-3 h-3 mr-1" />
                              Non éligible
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setSelectedLead(lead)}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => {
                                if (confirm("Supprimer ce lead ?")) {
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
          </TabsContent>

          <TabsContent value="documents" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-semibold">Génération de documents</h2>
              <Button onClick={() => setShowDocumentForm(!showDocumentForm)}>
                <FileText className="w-4 h-4 mr-2" />
                {showDocumentForm ? "Voir l'historique" : "Nouveau document"}
              </Button>
            </div>

            {showDocumentForm ? (
              <DocumentGenerator 
                onBack={() => setShowDocumentForm(false)} 
                onSuccess={() => setShowDocumentForm(false)} 
              />
            ) : (
              <DocumentHistory onNewDocument={() => setShowDocumentForm(true)} />
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Lead Detail Modal */}
      <Dialog open={!!selectedLead} onOpenChange={() => setSelectedLead(null)}>
        <DialogContent className="max-w-lg">
          {selectedLead && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  {selectedLead.first_name} {selectedLead.last_name}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4">
                {/* Contact Info */}
                <div className="space-y-2">
                  <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                    Contact
                  </h4>
                  <div className="grid gap-2">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-muted-foreground" />
                      <a
                        href={`mailto:${selectedLead.email}`}
                        className="text-primary hover:underline"
                      >
                        {selectedLead.email}
                      </a>
                    </div>
                    {selectedLead.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-muted-foreground" />
                        <a
                          href={`tel:${selectedLead.phone}`}
                          className="text-primary hover:underline"
                        >
                          {selectedLead.phone}
                        </a>
                      </div>
                    )}
                    {selectedLead.position && (
                      <div className="text-sm text-muted-foreground">
                        Poste : {selectedLead.position}
                      </div>
                    )}
                  </div>
                </div>

                {/* Company Info */}
                <div className="space-y-2">
                  <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                    Entreprise
                  </h4>
                  <div className="grid gap-2">
                    <div className="flex items-center gap-2">
                      <Building className="w-4 h-4 text-muted-foreground" />
                      <span className="font-medium">{selectedLead.company_name}</span>
                    </div>
                    {selectedLead.siret && (
                      <div className="text-sm text-muted-foreground">
                        SIRET : {selectedLead.siret}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      {selectedLead.sector && (
                        <div>
                          <span className="text-muted-foreground">Secteur :</span>{" "}
                          {selectedLead.sector}
                        </div>
                      )}
                      {selectedLead.employee_count && (
                        <div>
                          <span className="text-muted-foreground">Effectif :</span>{" "}
                          {selectedLead.employee_count}
                        </div>
                      )}
                      {selectedLead.annual_revenue && (
                        <div>
                          <span className="text-muted-foreground">CA :</span>{" "}
                          {selectedLead.annual_revenue}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Meta Info */}
                <div className="space-y-2">
                  <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                    Informations
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">
                      <Calendar className="w-3 h-3 mr-1" />
                      {format(new Date(selectedLead.created_at), "dd MMMM yyyy à HH:mm", {
                        locale: fr,
                      })}
                    </Badge>
                    <Badge
                      variant={
                        selectedLead.source === "contact_form"
                          ? "default"
                          : "secondary"
                      }
                    >
                      {selectedLead.source === "contact_form"
                        ? "Formulaire contact"
                        : "Test éligibilité"}
                    </Badge>
                    {selectedLead.is_eligible !== null && (
                      <Badge
                        className={
                          selectedLead.is_eligible
                            ? "bg-green-500/10 text-green-500"
                            : "bg-destructive/10 text-destructive"
                        }
                      >
                        {selectedLead.is_eligible ? "Éligible" : "Non éligible"}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Message */}
                {selectedLead.message && (
                  <div className="space-y-2">
                    <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                      Message
                    </h4>
                    <p className="text-sm bg-muted p-3 rounded-md whitespace-pre-wrap">
                      {selectedLead.message}
                    </p>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2 pt-4 border-t">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => window.open(`mailto:${selectedLead.email}`)}
                  >
                    <Mail className="w-4 h-4 mr-2" />
                    Envoyer un email
                  </Button>
                  {selectedLead.phone && (
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => window.open(`tel:${selectedLead.phone}`)}
                    >
                      <Phone className="w-4 h-4 mr-2" />
                      Appeler
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Admin;
