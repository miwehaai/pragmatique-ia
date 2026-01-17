import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Euro,
  TrendingUp,
  Clock,
  FileText,
  Receipt,
  ArrowUpRight,
  Percent,
} from "lucide-react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
} from "recharts";

const formatCurrency = (amount: number | null) => {
  if (amount === null || amount === undefined) return "0 €";
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

export function DashboardFinances() {
  const { data: stats } = useQuery({
    queryKey: ["dashboard-finances-stats"],
    queryFn: async () => {
      const { data: documents, error } = await supabase
        .from("documents")
        .select("*")
        .in("type_document", ["quote", "invoice", "deposit_invoice"]);

      if (error) throw error;

      const quotes = documents?.filter(d => d.type_document === "quote") || [];
      const invoices = documents?.filter(d => d.type_document === "invoice") || [];
      const deposits = documents?.filter(d => d.type_document === "deposit_invoice") || [];

      const invoicesPaid = invoices.filter(i => i.statut === "signe");
      const invoicesPaidTotal = invoicesPaid.reduce((sum, i) => sum + (i.montant_ttc || 0), 0);
      const invoicesPending = invoices.filter(i => i.statut === "valide");
      const invoicesPendingTotal = invoicesPending.reduce((sum, i) => sum + (i.montant_ttc || 0), 0);

      const depositsPaid = deposits.filter(d => d.statut === "signe");
      const depositsPaidTotal = depositsPaid.reduce((sum, d) => sum + (d.montant_ttc || 0), 0);

      const quotesValidated = quotes.filter(q => q.statut === "valide" || q.statut === "signe");
      const conversionRate = quotes.length > 0 
        ? (quotesValidated.length / quotes.length) * 100 
        : 0;

      return {
        totalRevenue: invoicesPaidTotal + depositsPaidTotal,
        pendingRevenue: invoicesPendingTotal,
        quotes: {
          total: quotes.length,
          pending: quotes.filter(q => q.statut === "brouillon").length,
          validated: quotesValidated.length,
        },
        invoices: {
          total: invoices.length,
          paid: invoicesPaid.length,
          pending: invoicesPending.length,
        },
        conversionRate,
      };
    },
  });

  const { data: monthlyData } = useQuery({
    queryKey: ["dashboard-finances-monthly"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("type_document, montant_ttc, created_at, statut")
        .in("type_document", ["quote", "invoice", "deposit_invoice"])
        .gte("created_at", new Date(new Date().getFullYear(), 0, 1).toISOString());

      if (error) throw error;

      const months = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
      const monthlyStats = months.map((month) => ({
        month,
        factures: 0,
        devis: 0,
      }));

      data?.forEach(doc => {
        const monthIndex = new Date(doc.created_at).getMonth();
        const amount = doc.montant_ttc || 0;
        
        if (doc.type_document === "invoice" && doc.statut === "signe") {
          monthlyStats[monthIndex].factures += amount;
        } else if (doc.type_document === "quote") {
          monthlyStats[monthIndex].devis += amount;
        }
      });

      return monthlyStats.slice(0, new Date().getMonth() + 1);
    },
  });

  const { data: recentDocuments } = useQuery({
    queryKey: ["dashboard-finances-recent"],
    queryFn: async () => {
      const { data } = await supabase
        .from("documents")
        .select(`
          id,
          numero_document,
          titre_affiche,
          type_document,
          montant_ttc,
          statut,
          created_at,
          clients:client_id (nom_entreprise)
        `)
        .in("type_document", ["quote", "invoice", "deposit_invoice"])
        .order("created_at", { ascending: false })
        .limit(8);
      return data || [];
    },
  });

  const getStatusBadge = (statut: string, type: string) => {
    if (type === "quote") {
      switch (statut) {
        case "brouillon":
          return <Badge variant="secondary">Brouillon</Badge>;
        case "valide":
          return <Badge className="bg-blue-500/10 text-blue-600">Validé</Badge>;
        case "signe":
          return <Badge className="bg-green-500/10 text-green-600">Signé</Badge>;
        default:
          return <Badge variant="outline">{statut}</Badge>;
      }
    } else {
      switch (statut) {
        case "brouillon":
          return <Badge variant="secondary">Brouillon</Badge>;
        case "valide":
          return <Badge className="bg-amber-500/10 text-amber-600">En attente</Badge>;
        case "signe":
          return <Badge className="bg-green-500/10 text-green-600">Payée</Badge>;
        default:
          return <Badge variant="outline">{statut}</Badge>;
      }
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "quote": return "Devis";
      case "invoice": return "Facture";
      case "deposit_invoice": return "Acompte";
      default: return type;
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Chiffre d'affaires
              <Euro className="w-4 h-4 text-green-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {formatCurrency(stats?.totalRevenue || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Factures et acomptes encaissés
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              En attente
              <Clock className="w-4 h-4 text-amber-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              {formatCurrency(stats?.pendingRevenue || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats?.invoices.pending || 0} facture(s) en attente
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Devis en cours
              <FileText className="w-4 h-4 text-blue-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.quotes.pending || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats?.quotes.total || 0} devis au total
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Taux conversion
              <TrendingUp className="w-4 h-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(stats?.conversionRate || 0).toFixed(0)}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Devis validés / Total
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Monthly Chart */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Évolution mensuelle</CardTitle>
            <Link to="/admin/finances">
              <Button variant="ghost" size="sm">
                Détails
                <ArrowUpRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData || []}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" className="text-xs" />
                  <YAxis 
                    className="text-xs"
                    tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
                  />
                  <Tooltip 
                    formatter={(value: number) => formatCurrency(value)}
                    labelStyle={{ color: 'hsl(var(--foreground))' }}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--background))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                  <Bar 
                    dataKey="factures" 
                    name="Factures payées" 
                    fill="hsl(var(--primary))" 
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar 
                    dataKey="devis" 
                    name="Devis émis" 
                    fill="hsl(var(--muted-foreground))" 
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Stats Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Résumé</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-blue-500" />
                <div>
                  <p className="font-medium">Devis</p>
                  <p className="text-sm text-muted-foreground">{stats?.quotes.total || 0} au total</p>
                </div>
              </div>
              <Badge>{stats?.quotes.validated || 0} validés</Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <Receipt className="w-5 h-5 text-green-500" />
                <div>
                  <p className="font-medium">Factures</p>
                  <p className="text-sm text-muted-foreground">{stats?.invoices.total || 0} au total</p>
                </div>
              </div>
              <Badge className="bg-green-500/10 text-green-600">{stats?.invoices.paid || 0} payées</Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <Percent className="w-5 h-5 text-primary" />
                <div>
                  <p className="font-medium">Conversion</p>
                  <p className="text-sm text-muted-foreground">Devis → Client</p>
                </div>
              </div>
              <Badge variant="outline">{(stats?.conversionRate || 0).toFixed(0)}%</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Documents */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Documents récents</CardTitle>
          <Link to="/admin/finances">
            <Button variant="ghost" size="sm">
              Voir tout
              <ArrowUpRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>N°</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Montant</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentDocuments?.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">{doc.numero_document || "-"}</TableCell>
                  <TableCell>{getTypeLabel(doc.type_document || "")}</TableCell>
                  <TableCell>{(doc.clients as any)?.nom_entreprise || "-"}</TableCell>
                  <TableCell>{formatCurrency(doc.montant_ttc)}</TableCell>
                  <TableCell>{getStatusBadge(doc.statut, doc.type_document || "")}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(doc.created_at), "dd/MM/yy", { locale: fr })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
