import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  DialogDescription,
  DialogFooter,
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
import {
  Users,
  Handshake,
  Building,
  CheckCircle,
  XCircle,
  Clock,
  TrendingUp,
  Euro,
  Eye,
  UserPlus,
  Loader2,
  Search,
  Mail,
  Phone,
  ExternalLink,
  CreditCard,
  FileText,
  AlertCircle,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface PartnerRequest {
  id: string;
  type_partenaire: string;
  nom_complet: string;
  email: string;
  telephone: string | null;
  nom_structure: string | null;
  siret: string | null;
  site_web: string | null;
  message: string | null;
  statut: string;
  date_demande: string;
  notes_admin: string | null;
}

interface Partner {
  id: string;
  user_id: string | null;
  type_partenaire: string;
  nom_complet: string;
  email: string;
  telephone: string | null;
  nom_structure: string | null;
  siret: string | null;
  site_web: string | null;
  taux_commission: number;
  statut: string;
  date_activation: string | null;
  created_at: string;
}

interface Commission {
  id: string;
  partenaire_id: string;
  client_id: string;
  montant_base: number;
  taux_applique: number;
  montant_commission: number;
  statut: string;
  date_calcul: string;
  date_reglement: string | null;
  partenaires?: { nom_complet: string; nom_structure: string | null };
  clients?: { nom_entreprise: string };
}

interface PaymentRequest {
  id: string;
  partenaire_id: string;
  montant: number;
  description: string | null;
  statut: string;
  date_demande: string;
  date_traitement: string | null;
  notes_admin: string | null;
  client_id: string | null;
  projet_id: string | null;
  facture_partenaire_id: string | null;
  partenaires?: { nom_complet: string; nom_structure: string | null; email: string };
  clients?: { nom_entreprise: string } | null;
  projets?: { nom_projet: string } | null;
}

const partnerTypeLabels: Record<string, string> = {
  apporteur_affaires: "Apporteur d'affaires",
  consultant_bpi: "Consultant BPI",
  expert_ia: "Expert IA",
  formateur: "Formateur",
};

const statusColors: Record<string, string> = {
  en_attente: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  actif: "bg-green-500/10 text-green-600 border-green-500/20",
  suspendu: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  inactif: "bg-muted text-muted-foreground border-border",
  approuvee: "bg-green-500/10 text-green-600 border-green-500/20",
  refusee: "bg-red-500/10 text-red-600 border-red-500/20",
  a_payer: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  payee: "bg-green-500/10 text-green-600 border-green-500/20",
  annulee: "bg-muted text-muted-foreground border-border",
  en_attente_facture: "bg-purple-500/10 text-purple-600 border-purple-500/20",
};

const statusLabels: Record<string, string> = {
  en_attente: "En attente",
  actif: "Actif",
  suspendu: "Suspendu",
  inactif: "Inactif",
  approuvee: "Approuvée",
  refusee: "Refusée",
  a_payer: "À payer",
  payee: "Payée",
  annulee: "Annulée",
  en_attente_facture: "En attente facture",
};

const AdminPartenaires = () => {
  const [activeTab, setActiveTab] = useState("demandes");
  const [requests, setRequests] = useState<PartnerRequest[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRequest, setSelectedRequest] = useState<PartnerRequest | null>(null);
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [selectedPaymentRequest, setSelectedPaymentRequest] = useState<PaymentRequest | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showRequestDialog, setShowRequestDialog] = useState(false);
  const [showPartnerDialog, setShowPartnerDialog] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [adminNotes, setAdminNotes] = useState("");
  const [commissionRate, setCommissionRate] = useState("10");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>("all");
  const { toast } = useToast();

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      if (activeTab === "demandes") {
        const { data, error } = await supabase
          .from("partner_requests")
          .select("*")
          .order("date_demande", { ascending: false });
        if (error) throw error;
        setRequests(data || []);
      } else if (activeTab === "apporteurs" || activeTab === "consultants") {
        const typeFilter = activeTab === "apporteurs" ? "apporteur_affaires" : "consultant_bpi";
        const { data, error } = await supabase
          .from("partenaires")
          .select("*")
          .eq("type_partenaire", typeFilter)
          .order("created_at", { ascending: false });
        if (error) throw error;
        setPartners(data || []);
      } else if (activeTab === "commissions") {
        const { data, error } = await supabase
          .from("commissions")
          .select(`
            *,
            partenaires:partenaire_id (nom_complet, nom_structure),
            clients:client_id (nom_entreprise)
          `)
          .order("date_calcul", { ascending: false });
        if (error) throw error;
        setCommissions(data || []);
      } else if (activeTab === "paiements") {
        const { data, error } = await supabase
          .from("demandes_paiement_partenaire")
          .select(`
            *,
            partenaires:partenaire_id (nom_complet, nom_structure, email),
            clients:client_id (nom_entreprise),
            projets:projet_id (nom_projet)
          `)
          .order("date_demande", { ascending: false });
        if (error) throw error;
        setPaymentRequests(data || []);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      toast({
        title: "Erreur",
        description: "Impossible de charger les données.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveRequest = async () => {
    if (!selectedRequest) return;
    setIsProcessing(true);

    try {
      // Create partner profile first
      const { data: newPartner, error: partnerError } = await supabase
        .from("partenaires")
        .insert({
          type_partenaire: selectedRequest.type_partenaire as "apporteur_affaires" | "consultant_bpi" | "expert_ia" | "formateur",
          nom_complet: selectedRequest.nom_complet,
          email: selectedRequest.email,
          telephone: selectedRequest.telephone,
          nom_structure: selectedRequest.nom_structure,
          siret: selectedRequest.siret,
          site_web: selectedRequest.site_web,
          taux_commission: parseFloat(commissionRate),
          statut: "actif" as const,
          date_activation: new Date().toISOString(),
          notes_internes: adminNotes || null,
        })
        .select()
        .single();

      if (partnerError) throw partnerError;

      // Create user account with credentials via edge function
      const { data: session } = await supabase.auth.getSession();
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-partner-user-with-credentials`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session?.session?.access_token}`,
          },
          body: JSON.stringify({
            email: selectedRequest.email,
            nom_complet: selectedRequest.nom_complet,
            partner_id: newPartner.id,
            type_partenaire: selectedRequest.type_partenaire,
            nom_structure: selectedRequest.nom_structure,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        console.error("Error creating partner user:", errorData);
        // Don't throw, the partner is created, just warn
        toast({
          title: "Attention",
          description: "Partenaire créé mais l'envoi des identifiants a échoué. Vous devrez les créer manuellement.",
          variant: "destructive",
        });
      }

      // Update request status
      const { error: updateError } = await supabase
        .from("partner_requests")
        .update({
          statut: "approuvee",
          date_traitement: new Date().toISOString(),
          notes_admin: adminNotes || null,
          partenaire_id: newPartner.id,
        })
        .eq("id", selectedRequest.id);

      if (updateError) throw updateError;

      toast({
        title: "Demande approuvée",
        description: `${selectedRequest.nom_complet} est maintenant partenaire. Un email avec ses identifiants lui a été envoyé.`,
      });

      setShowRequestDialog(false);
      setSelectedRequest(null);
      setAdminNotes("");
      setCommissionRate("10");
      fetchData();
    } catch (error) {
      console.error("Error approving request:", error);
      toast({
        title: "Erreur",
        description: "Impossible d'approuver la demande.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRejectRequest = async () => {
    if (!selectedRequest) return;
    setIsProcessing(true);

    try {
      const { error } = await supabase
        .from("partner_requests")
        .update({
          statut: "refusee",
          date_traitement: new Date().toISOString(),
          notes_admin: adminNotes || null,
        })
        .eq("id", selectedRequest.id);

      if (error) throw error;

      toast({
        title: "Demande refusée",
        description: "La demande a été refusée.",
      });

      setShowRequestDialog(false);
      setSelectedRequest(null);
      setAdminNotes("");
      fetchData();
    } catch (error) {
      console.error("Error rejecting request:", error);
      toast({
        title: "Erreur",
        description: "Impossible de refuser la demande.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUpdatePartnerStatus = async (newStatus: string) => {
    if (!selectedPartner) return;
    setIsProcessing(true);

    try {
      const { error } = await supabase
        .from("partenaires")
        .update({
          statut: newStatus as "actif" | "en_attente" | "suspendu" | "inactif",
          ...(newStatus === "actif" && !selectedPartner.date_activation
            ? { date_activation: new Date().toISOString() }
            : {}),
        })
        .eq("id", selectedPartner.id);

      if (error) throw error;

      toast({
        title: "Statut mis à jour",
        description: `Le partenaire est maintenant ${statusLabels[newStatus]}.`,
      });

      setShowPartnerDialog(false);
      setSelectedPartner(null);
      fetchData();
    } catch (error) {
      console.error("Error updating partner status:", error);
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le statut.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUpdateCommissionRate = async () => {
    if (!selectedPartner) return;
    setIsProcessing(true);

    try {
      const { error } = await supabase
        .from("partenaires")
        .update({ taux_commission: parseFloat(commissionRate) })
        .eq("id", selectedPartner.id);

      if (error) throw error;

      toast({
        title: "Taux mis à jour",
        description: `Le taux de commission est maintenant de ${commissionRate}%.`,
      });

      setShowPartnerDialog(false);
      setSelectedPartner(null);
      fetchData();
    } catch (error) {
      console.error("Error updating commission rate:", error);
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le taux.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMarkCommissionPaid = async (commissionId: string) => {
    try {
      const { error } = await supabase
        .from("commissions")
        .update({
          statut: "payee",
          date_reglement: new Date().toISOString(),
        })
        .eq("id", commissionId);

      if (error) throw error;

      toast({
        title: "Commission marquée payée",
        description: "La commission a été marquée comme payée.",
      });

      fetchData();
    } catch (error) {
      console.error("Error marking commission paid:", error);
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour la commission.",
        variant: "destructive",
      });
    }
  };

  const filteredRequests = requests.filter(
    (r) =>
      r.nom_complet.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.nom_structure && r.nom_structure.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredPartners = partners.filter(
    (p) =>
      p.nom_complet.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.nom_structure && p.nom_structure.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleApprovePaymentRequest = async () => {
    if (!selectedPaymentRequest) return;
    setIsProcessing(true);

    try {
      const { error } = await supabase
        .from("demandes_paiement_partenaire")
        .update({
          statut: "en_attente_facture",
          date_traitement: new Date().toISOString(),
          notes_admin: adminNotes || null,
        })
        .eq("id", selectedPaymentRequest.id);

      if (error) throw error;

      toast({
        title: "Demande approuvée",
        description: "Le partenaire sera notifié pour envoyer sa facture.",
      });

      setShowPaymentDialog(false);
      setSelectedPaymentRequest(null);
      setAdminNotes("");
      fetchData();
    } catch (error) {
      console.error("Error approving payment request:", error);
      toast({
        title: "Erreur",
        description: "Impossible d'approuver la demande.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRejectPaymentRequest = async () => {
    if (!selectedPaymentRequest) return;
    setIsProcessing(true);

    try {
      const { error } = await supabase
        .from("demandes_paiement_partenaire")
        .update({
          statut: "refusee",
          date_traitement: new Date().toISOString(),
          notes_admin: adminNotes || null,
        })
        .eq("id", selectedPaymentRequest.id);

      if (error) throw error;

      toast({
        title: "Demande refusée",
        description: "La demande de paiement a été refusée.",
      });

      setShowPaymentDialog(false);
      setSelectedPaymentRequest(null);
      setAdminNotes("");
      fetchData();
    } catch (error) {
      console.error("Error rejecting payment request:", error);
      toast({
        title: "Erreur",
        description: "Impossible de refuser la demande.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMarkPaymentPaid = async (paymentId: string) => {
    try {
      const { error } = await supabase
        .from("demandes_paiement_partenaire")
        .update({
          statut: "payee",
          date_traitement: new Date().toISOString(),
        })
        .eq("id", paymentId);

      if (error) throw error;

      toast({
        title: "Paiement effectué",
        description: "Le paiement a été marqué comme effectué.",
      });

      fetchData();
    } catch (error) {
      console.error("Error marking payment paid:", error);
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le statut.",
        variant: "destructive",
      });
    }
  };

  const filteredPaymentRequests = paymentRequests.filter((pr) => {
    const matchesSearch =
      pr.partenaires?.nom_complet?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      pr.partenaires?.nom_structure?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      pr.clients?.nom_entreprise?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = paymentStatusFilter === "all" || pr.statut === paymentStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const stats = {
    pendingRequests: requests.filter((r) => r.statut === "en_attente").length,
    activeApporteurs: partners.filter((p) => p.type_partenaire === "apporteur_affaires" && p.statut === "actif").length,
    activeConsultants: partners.filter((p) => p.type_partenaire === "consultant_bpi" && p.statut === "actif").length,
    pendingCommissions: commissions.filter((c) => c.statut === "a_payer").reduce((sum, c) => sum + Number(c.montant_commission), 0),
    pendingPayments: paymentRequests.filter((pr) => pr.statut === "en_attente").length,
    pendingPaymentsAmount: paymentRequests.filter((pr) => pr.statut === "en_attente").reduce((sum, pr) => sum + Number(pr.montant), 0),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Partenaires</h1>
        <p className="text-muted-foreground">
          Gérez les apporteurs d'affaires, consultants BPI et leurs commissions
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Demandes en attente</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingRequests}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Apporteurs actifs</CardTitle>
            <Handshake className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeApporteurs}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Consultants BPI</CardTitle>
            <Building className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeConsultants}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Commissions à payer</CardTitle>
            <Euro className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.pendingCommissions.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €
            </div>
          </CardContent>
        </Card>
        <Card className={stats.pendingPayments > 0 ? "border-orange-500/50 bg-orange-500/5" : ""}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Demandes paiement</CardTitle>
            <div className="relative">
              <CreditCard className="h-4 w-4 text-muted-foreground" />
              {stats.pendingPayments > 0 && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-orange-500 animate-pulse" />
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingPayments}</div>
            <p className="text-xs text-muted-foreground">
              {stats.pendingPaymentsAmount.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} € en attente
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="demandes" className="gap-2">
            <UserPlus className="h-4 w-4" />
            Demandes
            {stats.pendingRequests > 0 && (
              <Badge variant="secondary" className="ml-1">
                {stats.pendingRequests}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="apporteurs" className="gap-2">
            <Handshake className="h-4 w-4" />
            Apporteurs d'affaires
          </TabsTrigger>
          <TabsTrigger value="consultants" className="gap-2">
            <Building className="h-4 w-4" />
            Consultants BPI
          </TabsTrigger>
          <TabsTrigger value="commissions" className="gap-2">
            <Euro className="h-4 w-4" />
            Commissions
          </TabsTrigger>
          <TabsTrigger value="paiements" className="gap-2">
            <CreditCard className="h-4 w-4" />
            Demandes paiement
            {stats.pendingPayments > 0 && (
              <Badge variant="destructive" className="ml-1 animate-pulse">
                {stats.pendingPayments}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Search Bar */}
        <div className="mt-4 flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Demandes Tab */}
        <TabsContent value="demandes" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Demandes de partenariat</CardTitle>
              <CardDescription>
                Examinez et traitez les candidatures de partenaires
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Aucune demande de partenariat
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Nom</TableHead>
                      <TableHead>Structure</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell className="whitespace-nowrap">
                          {format(new Date(request.date_demande), "dd/MM/yyyy", { locale: fr })}
                        </TableCell>
                        <TableCell className="font-medium">{request.nom_complet}</TableCell>
                        <TableCell>{request.nom_structure || "-"}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {partnerTypeLabels[request.type_partenaire] || request.type_partenaire}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1 text-sm">
                            <span className="flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              {request.email}
                            </span>
                            {request.telephone && (
                              <span className="flex items-center gap-1 text-muted-foreground">
                                <Phone className="h-3 w-3" />
                                {request.telephone}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={statusColors[request.statut]}>
                            {statusLabels[request.statut]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedRequest(request);
                              setAdminNotes(request.notes_admin || "");
                              setCommissionRate("10");
                              setShowRequestDialog(true);
                            }}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Apporteurs & Consultants Tab */}
        <TabsContent value="apporteurs" className="mt-4">
          <PartnersList
            partners={filteredPartners}
            isLoading={isLoading}
            onSelect={(partner) => {
              setSelectedPartner(partner);
              setCommissionRate(partner.taux_commission.toString());
              setShowPartnerDialog(true);
            }}
            type="apporteur"
          />
        </TabsContent>

        <TabsContent value="consultants" className="mt-4">
          <PartnersList
            partners={filteredPartners}
            isLoading={isLoading}
            onSelect={(partner) => {
              setSelectedPartner(partner);
              setShowPartnerDialog(true);
            }}
            type="consultant"
          />
        </TabsContent>

        {/* Commissions Tab */}
        <TabsContent value="commissions" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Commissions</CardTitle>
              <CardDescription>
                Suivi des commissions des apporteurs d'affaires
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : commissions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Aucune commission enregistrée
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Partenaire</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead className="text-right">Montant base</TableHead>
                      <TableHead className="text-right">Taux</TableHead>
                      <TableHead className="text-right">Commission</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {commissions.map((commission) => (
                      <TableRow key={commission.id}>
                        <TableCell className="whitespace-nowrap">
                          {format(new Date(commission.date_calcul), "dd/MM/yyyy", { locale: fr })}
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">
                              {commission.partenaires?.nom_complet || "-"}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {commission.partenaires?.nom_structure || ""}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{commission.clients?.nom_entreprise || "-"}</TableCell>
                        <TableCell className="text-right">
                          {Number(commission.montant_base).toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €
                        </TableCell>
                        <TableCell className="text-right">{commission.taux_applique}%</TableCell>
                        <TableCell className="text-right font-medium">
                          {Number(commission.montant_commission).toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €
                        </TableCell>
                        <TableCell>
                          <Badge className={statusColors[commission.statut]}>
                            {statusLabels[commission.statut]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {commission.statut === "a_payer" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleMarkCommissionPaid(commission.id)}
                            >
                              <CheckCircle className="h-4 w-4 text-green-500" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Demandes de paiement Tab */}
        <TabsContent value="paiements" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Demandes de paiement partenaires</CardTitle>
                  <CardDescription>
                    Gérez les demandes de paiement et leur traitement
                  </CardDescription>
                </div>
                <Select value={paymentStatusFilter} onValueChange={setPaymentStatusFilter}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Filtrer par statut" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les statuts</SelectItem>
                    <SelectItem value="en_attente">En attente</SelectItem>
                    <SelectItem value="approuvee">Approuvée</SelectItem>
                    <SelectItem value="en_attente_facture">En attente facture</SelectItem>
                    <SelectItem value="payee">Payée</SelectItem>
                    <SelectItem value="refusee">Refusée</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : filteredPaymentRequests.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Aucune demande de paiement
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Partenaire</TableHead>
                      <TableHead>Client / Projet</TableHead>
                      <TableHead className="text-right">Montant</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Facture</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPaymentRequests.map((payment) => (
                      <TableRow key={payment.id} className={payment.statut === "en_attente" ? "bg-orange-500/5" : ""}>
                        <TableCell className="whitespace-nowrap">
                          {format(new Date(payment.date_demande), "dd/MM/yyyy", { locale: fr })}
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">
                              {payment.partenaires?.nom_complet || "-"}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {payment.partenaires?.nom_structure || ""}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {payment.clients?.nom_entreprise && (
                              <div className="flex items-center gap-1">
                                <Building className="h-3 w-3" />
                                {payment.clients.nom_entreprise}
                              </div>
                            )}
                            {payment.projets?.nom_projet && (
                              <div className="text-muted-foreground flex items-center gap-1">
                                <FileText className="h-3 w-3" />
                                {payment.projets.nom_projet}
                              </div>
                            )}
                            {!payment.clients && !payment.projets && "-"}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {Number(payment.montant).toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">
                          {payment.description || "-"}
                        </TableCell>
                        <TableCell>
                          <Badge className={statusColors[payment.statut]}>
                            {statusLabels[payment.statut] || payment.statut}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {payment.facture_partenaire_id ? (
                            <Badge variant="outline" className="gap-1">
                              <FileText className="h-3 w-3" />
                              Reçue
                            </Badge>
                          ) : payment.statut === "en_attente_facture" ? (
                            <Badge variant="outline" className="gap-1 text-orange-600 border-orange-500/20">
                              <AlertCircle className="h-3 w-3" />
                              En attente
                            </Badge>
                          ) : (
                            "-"
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedPaymentRequest(payment);
                                setAdminNotes(payment.notes_admin || "");
                                setShowPaymentDialog(true);
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {payment.statut === "en_attente_facture" && payment.facture_partenaire_id && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleMarkPaymentPaid(payment.id)}
                                title="Marquer comme payé"
                              >
                                <CheckCircle className="h-4 w-4 text-green-500" />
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
      </Tabs>

      {/* Request Dialog */}
      <Dialog open={showRequestDialog} onOpenChange={setShowRequestDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Demande de partenariat</DialogTitle>
            <DialogDescription>
              Examinez la demande et décidez de l'approuver ou la refuser
            </DialogDescription>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Nom</Label>
                  <p className="font-medium">{selectedRequest.nom_complet}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Type</Label>
                  <p className="font-medium">
                    {partnerTypeLabels[selectedRequest.type_partenaire]}
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Email</Label>
                  <p className="font-medium">{selectedRequest.email}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Téléphone</Label>
                  <p className="font-medium">{selectedRequest.telephone || "-"}</p>
                </div>
                <div className="col-span-2">
                  <Label className="text-muted-foreground">Structure</Label>
                  <p className="font-medium">{selectedRequest.nom_structure || "-"}</p>
                </div>
                {selectedRequest.site_web && (
                  <div className="col-span-2">
                    <Label className="text-muted-foreground">Site web</Label>
                    <a
                      href={selectedRequest.site_web}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-primary hover:underline"
                    >
                      {selectedRequest.site_web}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
                {selectedRequest.message && (
                  <div className="col-span-2">
                    <Label className="text-muted-foreground">Message</Label>
                    <p className="text-sm bg-muted p-3 rounded-lg mt-1">
                      {selectedRequest.message}
                    </p>
                  </div>
                )}
              </div>

              {selectedRequest.statut === "en_attente" && (
                <>
                  {selectedRequest.type_partenaire === "apporteur_affaires" && (
                    <div className="space-y-2">
                      <Label>Taux de commission (%)</Label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={commissionRate}
                        onChange={(e) => setCommissionRate(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Notes internes (optionnel)</Label>
                    <Textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Notes visibles uniquement par les administrateurs..."
                    />
                  </div>
                </>
              )}
            </div>
          )}
          <DialogFooter>
            {selectedRequest?.statut === "en_attente" && (
              <>
                <Button
                  variant="destructive"
                  onClick={handleRejectRequest}
                  disabled={isProcessing}
                >
                  {isProcessing ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <XCircle className="h-4 w-4 mr-2" />
                  )}
                  Refuser
                </Button>
                <Button onClick={handleApproveRequest} disabled={isProcessing}>
                  {isProcessing ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <CheckCircle className="h-4 w-4 mr-2" />
                  )}
                  Approuver
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Partner Dialog */}
      <Dialog open={showPartnerDialog} onOpenChange={setShowPartnerDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Détails du partenaire</DialogTitle>
          </DialogHeader>
          {selectedPartner && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Nom</Label>
                  <p className="font-medium">{selectedPartner.nom_complet}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Statut</Label>
                  <Badge className={statusColors[selectedPartner.statut]}>
                    {statusLabels[selectedPartner.statut]}
                  </Badge>
                </div>
                <div>
                  <Label className="text-muted-foreground">Email</Label>
                  <p className="font-medium">{selectedPartner.email}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Téléphone</Label>
                  <p className="font-medium">{selectedPartner.telephone || "-"}</p>
                </div>
                <div className="col-span-2">
                  <Label className="text-muted-foreground">Structure</Label>
                  <p className="font-medium">{selectedPartner.nom_structure || "-"}</p>
                </div>
                {selectedPartner.type_partenaire === "apporteur_affaires" && (
                  <div className="col-span-2 space-y-2">
                    <Label>Taux de commission (%)</Label>
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={commissionRate}
                        onChange={(e) => setCommissionRate(e.target.value)}
                      />
                      <Button
                        onClick={handleUpdateCommissionRate}
                        disabled={isProcessing}
                      >
                        Modifier
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Changer le statut</Label>
                <Select
                  value={selectedPartner.statut}
                  onValueChange={handleUpdatePartnerStatus}
                  disabled={isProcessing}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="actif">Actif</SelectItem>
                    <SelectItem value="suspendu">Suspendu</SelectItem>
                    <SelectItem value="inactif">Inactif</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Payment Request Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Demande de paiement</DialogTitle>
            <DialogDescription>
              Examinez et traitez la demande de paiement du partenaire
            </DialogDescription>
          </DialogHeader>
          {selectedPaymentRequest && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Partenaire</Label>
                  <p className="font-medium">{selectedPaymentRequest.partenaires?.nom_complet}</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedPaymentRequest.partenaires?.nom_structure}
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Montant demandé</Label>
                  <p className="text-xl font-bold text-primary">
                    {Number(selectedPaymentRequest.montant).toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Date de demande</Label>
                  <p className="font-medium">
                    {format(new Date(selectedPaymentRequest.date_demande), "dd MMMM yyyy", { locale: fr })}
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Statut</Label>
                  <Badge className={statusColors[selectedPaymentRequest.statut]}>
                    {statusLabels[selectedPaymentRequest.statut] || selectedPaymentRequest.statut}
                  </Badge>
                </div>
                {selectedPaymentRequest.clients && (
                  <div>
                    <Label className="text-muted-foreground">Client</Label>
                    <p className="font-medium">{selectedPaymentRequest.clients.nom_entreprise}</p>
                  </div>
                )}
                {selectedPaymentRequest.projets && (
                  <div>
                    <Label className="text-muted-foreground">Projet</Label>
                    <p className="font-medium">{selectedPaymentRequest.projets.nom_projet}</p>
                  </div>
                )}
                {selectedPaymentRequest.description && (
                  <div className="col-span-2">
                    <Label className="text-muted-foreground">Description</Label>
                    <p className="text-sm bg-muted p-3 rounded-lg mt-1">
                      {selectedPaymentRequest.description}
                    </p>
                  </div>
                )}
                {selectedPaymentRequest.facture_partenaire_id && (
                  <div className="col-span-2">
                    <Label className="text-muted-foreground">Facture</Label>
                    <Badge variant="outline" className="gap-1 mt-1">
                      <FileText className="h-3 w-3" />
                      Facture reçue
                    </Badge>
                  </div>
                )}
              </div>

              {selectedPaymentRequest.statut === "en_attente" && (
                <div className="space-y-2">
                  <Label>Notes admin (optionnel)</Label>
                  <Textarea
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Notes visibles uniquement par les administrateurs..."
                  />
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            {selectedPaymentRequest?.statut === "en_attente" && (
              <>
                <Button
                  variant="destructive"
                  onClick={handleRejectPaymentRequest}
                  disabled={isProcessing}
                >
                  {isProcessing ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <XCircle className="h-4 w-4 mr-2" />
                  )}
                  Refuser
                </Button>
                <Button onClick={handleApprovePaymentRequest} disabled={isProcessing}>
                  {isProcessing ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <CheckCircle className="h-4 w-4 mr-2" />
                  )}
                  Approuver
                </Button>
              </>
            )}
            {selectedPaymentRequest?.statut === "en_attente_facture" && !selectedPaymentRequest.facture_partenaire_id && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <AlertCircle className="h-4 w-4" />
                En attente de la facture du partenaire
              </div>
            )}
            {selectedPaymentRequest?.statut === "en_attente_facture" && selectedPaymentRequest.facture_partenaire_id && (
              <Button onClick={() => handleMarkPaymentPaid(selectedPaymentRequest.id)} disabled={isProcessing}>
                {isProcessing ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <CheckCircle className="h-4 w-4 mr-2" />
                )}
                Marquer comme payé
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// Helper component for partners list
const PartnersList = ({
  partners,
  isLoading,
  onSelect,
  type,
}: {
  partners: Partner[];
  isLoading: boolean;
  onSelect: (partner: Partner) => void;
  type: "apporteur" | "consultant";
}) => (
  <Card>
    <CardHeader>
      <CardTitle>
        {type === "apporteur" ? "Apporteurs d'affaires" : "Consultants BPI"}
      </CardTitle>
      <CardDescription>
        {type === "apporteur"
          ? "Gérez les apporteurs d'affaires et leurs commissions"
          : "Gérez les consultants BPI France"}
      </CardDescription>
    </CardHeader>
    <CardContent>
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : partners.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          Aucun partenaire de ce type
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom</TableHead>
              <TableHead>Structure</TableHead>
              <TableHead>Contact</TableHead>
              {type === "apporteur" && <TableHead>Commission</TableHead>}
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {partners.map((partner) => (
              <TableRow key={partner.id}>
                <TableCell className="font-medium">{partner.nom_complet}</TableCell>
                <TableCell>{partner.nom_structure || "-"}</TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1 text-sm">
                    <span>{partner.email}</span>
                    {partner.telephone && (
                      <span className="text-muted-foreground">{partner.telephone}</span>
                    )}
                  </div>
                </TableCell>
                {type === "apporteur" && (
                  <TableCell>{partner.taux_commission}%</TableCell>
                )}
                <TableCell>
                  <Badge className={statusColors[partner.statut]}>
                    {statusLabels[partner.statut]}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => onSelect(partner)}>
                    <Eye className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CardContent>
  </Card>
);

export default AdminPartenaires;
