import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { 
  Euro, 
  TrendingUp, 
  TrendingDown, 
  FileText, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
  Receipt,
  Percent,
  RefreshCw,
  ExternalLink,
  Mail,
  MessageSquare,
  Send,
  MoreHorizontal
} from "lucide-react";
import { Link } from "react-router-dom";
import { 
  ChartContainer, 
  ChartTooltip, 
  ChartTooltipContent 
} from "@/components/ui/chart";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  LineChart,
  Line,
  CartesianGrid,
  Legend
} from "recharts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { useState } from "react";

const formatCurrency = (amount: number | null) => {
  if (amount === null || amount === undefined) return "0 €";
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

export default function AdminFinances() {
  const queryClient = useQueryClient();
  const [reminderDialog, setReminderDialog] = useState<{
    open: boolean;
    documentId: string;
    documentNumber: string;
    clientName: string;
    amount: number;
  } | null>(null);
  const [reminderMethod, setReminderMethod] = useState<"email" | "sms" | "both">("email");
  const [customMessage, setCustomMessage] = useState("");

  // Mutation for sending reminder
  const sendReminderMutation = useMutation({
    mutationFn: async ({ documentId, method, customMessage }: { 
      documentId: string; 
      method: "email" | "sms" | "both"; 
      customMessage?: string 
    }) => {
      const { data, error } = await supabase.functions.invoke("send-invoice-reminder", {
        body: { documentId, method, customMessage },
      });
      if (error) throw error;
      if (!data.success) throw new Error(data.message || "Erreur lors de l'envoi");
      return data;
    },
    onSuccess: (data) => {
      toast.success(data.message || "Relance envoyée avec succès");
      setReminderDialog(null);
      setCustomMessage("");
      queryClient.invalidateQueries({ queryKey: ["recent-financial-documents"] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de l'envoi de la relance");
    },
  });
  // Fetch financial summary
  const { data: summary, isLoading: summaryLoading, refetch } = useQuery({
    queryKey: ["financial-summary"],
    queryFn: async () => {
      // Get all documents with financial data
      const { data: documents, error } = await supabase
        .from("documents")
        .select("*")
        .in("type_document", ["quote", "invoice", "deposit_invoice"]);

      if (error) throw error;

      const quotes = documents?.filter(d => d.type_document === "quote") || [];
      const invoices = documents?.filter(d => d.type_document === "invoice") || [];
      const deposits = documents?.filter(d => d.type_document === "deposit_invoice") || [];

      // Calculate metrics
      const quotesTotal = quotes.reduce((sum, q) => sum + (q.montant_ttc || 0), 0);
      const quotesValidated = quotes.filter(q => q.statut === "valide" || q.statut === "signe");
      const quotesValidatedTotal = quotesValidated.reduce((sum, q) => sum + (q.montant_ttc || 0), 0);
      const quotesPending = quotes.filter(q => q.statut === "brouillon");
      const quotesPendingTotal = quotesPending.reduce((sum, q) => sum + (q.montant_ttc || 0), 0);

      const invoicesTotal = invoices.reduce((sum, i) => sum + (i.montant_ttc || 0), 0);
      const invoicesPaid = invoices.filter(i => i.statut === "signe"); // Using 'signe' as paid
      const invoicesPaidTotal = invoicesPaid.reduce((sum, i) => sum + (i.montant_ttc || 0), 0);
      const invoicesPending = invoices.filter(i => i.statut === "valide");
      const invoicesPendingTotal = invoicesPending.reduce((sum, i) => sum + (i.montant_ttc || 0), 0);

      const depositsTotal = deposits.reduce((sum, d) => sum + (d.montant_ttc || 0), 0);
      const depositsPaid = deposits.filter(d => d.statut === "signe");
      const depositsPaidTotal = depositsPaid.reduce((sum, d) => sum + (d.montant_ttc || 0), 0);

      // Conversion rate
      const conversionRate = quotes.length > 0 
        ? (quotesValidated.length / quotes.length) * 100 
        : 0;

      return {
        quotes: {
          total: quotes.length,
          totalAmount: quotesTotal,
          validated: quotesValidated.length,
          validatedAmount: quotesValidatedTotal,
          pending: quotesPending.length,
          pendingAmount: quotesPendingTotal,
        },
        invoices: {
          total: invoices.length,
          totalAmount: invoicesTotal,
          paid: invoicesPaid.length,
          paidAmount: invoicesPaidTotal,
          pending: invoicesPending.length,
          pendingAmount: invoicesPendingTotal,
        },
        deposits: {
          total: deposits.length,
          totalAmount: depositsTotal,
          paid: depositsPaid.length,
          paidAmount: depositsPaidTotal,
        },
        conversionRate,
        totalRevenue: invoicesPaidTotal + depositsPaidTotal,
        pendingRevenue: invoicesPendingTotal,
      };
    },
  });

  // Fetch recent documents
  const { data: recentDocuments } = useQuery({
    queryKey: ["recent-financial-documents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select(`
          *,
          clients:client_id (nom_entreprise)
        `)
        .in("type_document", ["quote", "invoice", "deposit_invoice"])
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      return data;
    },
  });

  // Fetch monthly data for chart
  const { data: monthlyData } = useQuery({
    queryKey: ["monthly-financial-data"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("type_document, montant_ttc, created_at, statut")
        .in("type_document", ["quote", "invoice", "deposit_invoice"])
        .gte("created_at", new Date(new Date().getFullYear(), 0, 1).toISOString());

      if (error) throw error;

      // Group by month
      const months = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
      const monthlyStats = months.map((month, index) => ({
        month,
        devis: 0,
        factures: 0,
        acomptes: 0,
      }));

      data?.forEach(doc => {
        const monthIndex = new Date(doc.created_at).getMonth();
        const amount = doc.montant_ttc || 0;
        
        if (doc.type_document === "quote") {
          monthlyStats[monthIndex].devis += amount;
        } else if (doc.type_document === "invoice") {
          monthlyStats[monthIndex].factures += amount;
        } else if (doc.type_document === "deposit_invoice") {
          monthlyStats[monthIndex].acomptes += amount;
        }
      });

      return monthlyStats.slice(0, new Date().getMonth() + 1);
    },
  });

  // Document status distribution
  const statusDistribution = [
    { name: "Brouillon", value: summary?.quotes.pending || 0, color: "hsl(var(--muted-foreground))" },
    { name: "Validé", value: summary?.quotes.validated || 0, color: "hsl(var(--primary))" },
    { name: "En attente paiement", value: summary?.invoices.pending || 0, color: "hsl(var(--warning))" },
    { name: "Payé", value: summary?.invoices.paid || 0, color: "hsl(var(--success))" },
  ];

  const getStatusBadge = (statut: string, type: string) => {
    if (type === "quote") {
      switch (statut) {
        case "brouillon":
          return <Badge variant="secondary">Brouillon</Badge>;
        case "valide":
          return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">Validé</Badge>;
        case "signe":
          return <Badge className="bg-green-500/10 text-green-500 border-green-500/20">Signé</Badge>;
        default:
          return <Badge variant="outline">{statut}</Badge>;
      }
    } else {
      switch (statut) {
        case "brouillon":
          return <Badge variant="secondary">Brouillon</Badge>;
        case "valide":
          return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20">En attente</Badge>;
        case "signe":
          return <Badge className="bg-green-500/10 text-green-500 border-green-500/20">Payée</Badge>;
        default:
          return <Badge variant="outline">{statut}</Badge>;
      }
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "quote":
        return "Devis";
      case "invoice":
        return "Facture";
      case "deposit_invoice":
        return "Acompte";
      default:
        return type;
    }
  };

  const chartConfig = {
    devis: {
      label: "Devis",
      color: "hsl(var(--primary))",
    },
    factures: {
      label: "Factures",
      color: "hsl(var(--success))",
    },
    acomptes: {
      label: "Acomptes",
      color: "hsl(var(--warning))",
    },
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Tableau de bord financier</h1>
          <p className="text-muted-foreground">
            Vue d'ensemble des devis, factures et acomptes
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Actualiser
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Chiffre d'affaires
            </CardTitle>
            <Euro className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {formatCurrency(summary?.totalRevenue || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Factures et acomptes encaissés
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              En attente de paiement
            </CardTitle>
            <Clock className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              {formatCurrency(summary?.pendingRevenue || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {summary?.invoices.pending || 0} facture(s) en attente
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Devis en cours
            </CardTitle>
            <FileText className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(summary?.quotes.pendingAmount || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {summary?.quotes.pending || 0} devis en attente
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Taux de conversion
            </CardTitle>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(summary?.conversionRate || 0).toFixed(0)}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Devis validés / Total devis
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" />
              Devis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Total émis</span>
              <span className="font-medium">{summary?.quotes.total || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Montant total</span>
              <span className="font-medium">{formatCurrency(summary?.quotes.totalAmount || 0)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Validés/Signés</span>
              <span className="font-medium text-green-600">{summary?.quotes.validated || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">En attente</span>
              <span className="font-medium text-amber-600">{summary?.quotes.pending || 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Receipt className="w-4 h-4 text-green-600" />
              Factures
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Total émises</span>
              <span className="font-medium">{summary?.invoices.total || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Montant total</span>
              <span className="font-medium">{formatCurrency(summary?.invoices.totalAmount || 0)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Payées</span>
              <span className="font-medium text-green-600">{summary?.invoices.paid || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">En attente</span>
              <span className="font-medium text-amber-600">{summary?.invoices.pending || 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Percent className="w-4 h-4 text-blue-600" />
              Acomptes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Total émis</span>
              <span className="font-medium">{summary?.deposits.total || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Montant total</span>
              <span className="font-medium">{formatCurrency(summary?.deposits.totalAmount || 0)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Encaissés</span>
              <span className="font-medium text-green-600">{summary?.deposits.paid || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Montant encaissé</span>
              <span className="font-medium text-green-600">{formatCurrency(summary?.deposits.paidAmount || 0)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Évolution mensuelle</CardTitle>
            <CardDescription>
              Montants par type de document (année en cours)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[300px]">
              <BarChart data={monthlyData || []}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" className="text-xs" />
                <YAxis 
                  className="text-xs" 
                  tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
                />
                <ChartTooltip 
                  content={<ChartTooltipContent />}
                  formatter={(value: number) => formatCurrency(value)}
                />
                <Bar dataKey="devis" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="factures" fill="hsl(142, 76%, 36%)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="acomptes" fill="hsl(45, 93%, 47%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Répartition des statuts</CardTitle>
            <CardDescription>
              Distribution des documents par statut
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusDistribution.filter(s => s.value > 0)}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                    labelLine={false}
                  >
                    {statusDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap justify-center gap-4 mt-4">
              {statusDistribution.map((entry, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: entry.color }}
                  />
                  <span className="text-sm text-muted-foreground">{entry.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Documents */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Derniers documents</CardTitle>
            <CardDescription>
              Devis, factures et acomptes récents
            </CardDescription>
          </div>
          <Link to="/admin/documents">
            <Button variant="outline" size="sm">
              Voir tout
              <ExternalLink className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Numéro</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Montant TTC</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="w-10">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentDocuments?.map((doc) => {
                const isInvoice = doc.type_document === "invoice" || doc.type_document === "deposit_invoice";
                const canSendReminder = isInvoice && doc.statut === "valide";
                
                return (
                  <TableRow key={doc.id}>
                    <TableCell className="font-mono text-sm">
                      {doc.numero_document || "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {getTypeLabel(doc.type_document || "")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {(doc.clients as any)?.nom_entreprise || "-"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(doc.created_at), "dd MMM yyyy", { locale: fr })}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(doc.montant_ttc)}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(doc.statut, doc.type_document || "")}
                    </TableCell>
                    <TableCell>
                      {canSendReminder && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => setReminderDialog({
                                open: true,
                                documentId: doc.id,
                                documentNumber: doc.numero_document || doc.id.slice(0, 8),
                                clientName: (doc.clients as any)?.nom_entreprise || "Client",
                                amount: doc.montant_ttc || 0,
                              })}
                            >
                              <Send className="w-4 h-4 mr-2" />
                              Envoyer une relance
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {(!recentDocuments || recentDocuments.length === 0) && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    Aucun document financier
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Reminder Dialog */}
      <Dialog 
        open={reminderDialog?.open || false} 
        onOpenChange={(open) => !open && setReminderDialog(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="h-5 w-5 text-primary" />
              Envoyer une relance
            </DialogTitle>
            <DialogDescription>
              Relancer le paiement de la facture n°{reminderDialog?.documentNumber} 
              pour {reminderDialog?.clientName} ({formatCurrency(reminderDialog?.amount || 0)})
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Mode d'envoi</Label>
              <RadioGroup
                value={reminderMethod}
                onValueChange={(v) => setReminderMethod(v as "email" | "sms" | "both")}
                className="grid grid-cols-3 gap-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="email" id="email" />
                  <Label htmlFor="email" className="flex items-center gap-1 cursor-pointer">
                    <Mail className="h-4 w-4" />
                    Email
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="sms" id="sms" />
                  <Label htmlFor="sms" className="flex items-center gap-1 cursor-pointer">
                    <MessageSquare className="h-4 w-4" />
                    SMS
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="both" id="both" />
                  <Label htmlFor="both" className="cursor-pointer">Les deux</Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label htmlFor="customMessage">Message personnalisé (optionnel)</Label>
              <Textarea
                id="customMessage"
                placeholder="Ajoutez un message personnalisé à la relance..."
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setReminderDialog(null)}
            >
              Annuler
            </Button>
            <Button
              onClick={() => {
                if (reminderDialog?.documentId) {
                  sendReminderMutation.mutate({
                    documentId: reminderDialog.documentId,
                    method: reminderMethod,
                    customMessage: customMessage || undefined,
                  });
                }
              }}
              disabled={sendReminderMutation.isPending}
            >
              {sendReminderMutation.isPending ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Envoi en cours...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Envoyer la relance
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
