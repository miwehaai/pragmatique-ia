import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Euro,
  TrendingUp,
  TrendingDown,
  Clock,
  FileText,
  Receipt,
  ArrowUpRight,
  Percent,
  Repeat,
  PiggyBank,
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
  Legend,
  PieChart,
  Pie,
  Cell,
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
  // Revenue stats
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

  // Charges stats
  const { data: chargesStats } = useQuery({
    queryKey: ["dashboard-charges-stats"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("charges_societe")
        .select("*")
        .eq("actif", true);

      if (error) throw error;

      const charges = data || [];
      const recurrentes = charges.filter(c => c.type_charge === "recurrente");
      const variables = charges.filter(c => c.type_charge === "variable");

      // Calculate monthly recurring charges
      const monthlyCost = recurrentes.reduce((sum, c) => {
        const montant = Number(c.montant) || 0;
        if (c.frequence === "annuel") return sum + montant / 12;
        if (c.frequence === "trimestriel") return sum + montant / 3;
        return sum + montant;
      }, 0);

      const variableTotal = variables.reduce((sum, c) => sum + (Number(c.montant) || 0), 0);

      // Group by category
      const byCategory = charges.reduce((acc, c) => {
        const cat = c.categorie || "autre";
        if (!acc[cat]) acc[cat] = 0;
        const montant = Number(c.montant) || 0;
        if (c.type_charge === "recurrente") {
          if (c.frequence === "annuel") acc[cat] += montant / 12;
          else if (c.frequence === "trimestriel") acc[cat] += montant / 3;
          else acc[cat] += montant;
        } else {
          acc[cat] += montant;
        }
        return acc;
      }, {} as Record<string, number>);

      return {
        monthlyCost,
        variableTotal,
        totalCharges: charges.length,
        recurrentesCount: recurrentes.length,
        variablesCount: variables.length,
        byCategory,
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
        revenus: 0,
        devis: 0,
      }));

      data?.forEach(doc => {
        const monthIndex = new Date(doc.created_at).getMonth();
        const amount = doc.montant_ttc || 0;
        
        if ((doc.type_document === "invoice" || doc.type_document === "deposit_invoice") && doc.statut === "signe") {
          monthlyStats[monthIndex].revenus += amount;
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
        .limit(6);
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

  // Rentability calculation
  const monthlyRevenue = (stats?.totalRevenue || 0) / Math.max(new Date().getMonth() + 1, 1);
  const monthlyCharges = chargesStats?.monthlyCost || 0;
  const rentability = monthlyRevenue - monthlyCharges;
  const rentabilityPercent = monthlyRevenue > 0 ? (rentability / monthlyRevenue) * 100 : 0;

  // Charges by category for pie chart
  const categoryColors: Record<string, string> = {
    hebergement: "hsl(var(--chart-1))",
    saas: "hsl(var(--chart-2))",
    telecom: "hsl(var(--chart-3))",
    comptabilite: "hsl(var(--chart-4))",
    assurance: "hsl(var(--chart-5))",
    prestataires: "hsl(var(--primary))",
    marketing: "hsl(221 83% 53%)",
    bancaire: "hsl(280 65% 60%)",
    autre: "hsl(var(--muted-foreground))",
  };

  const categoryLabels: Record<string, string> = {
    hebergement: "Hébergement",
    saas: "SaaS",
    telecom: "Télécom",
    comptabilite: "Compta/Juridique",
    assurance: "Assurances",
    prestataires: "Prestataires",
    marketing: "Marketing",
    bancaire: "Bancaire",
    autre: "Autres",
  };

  const chargesPieData = Object.entries(chargesStats?.byCategory || {})
    .map(([key, value]) => ({
      name: categoryLabels[key] || key,
      value: Math.round(value),
      color: categoryColors[key] || "hsl(var(--muted))",
    }))
    .filter(d => d.value > 0);

  return (
    <div className="space-y-6">
      {/* KPI Cards - Row 1: Revenues */}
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
              {formatCurrency(monthlyRevenue)} / mois en moyenne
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
              Charges mensuelles
              <TrendingDown className="w-4 h-4 text-red-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {formatCurrency(monthlyCharges)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {chargesStats?.recurrentesCount || 0} abonnement(s)
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Rentabilité
              <PiggyBank className="w-4 h-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${rentability >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {formatCurrency(rentability)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {rentabilityPercent.toFixed(0)}% de marge
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Secondary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Charges variables
              <Receipt className="w-4 h-4 text-amber-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              {formatCurrency(chargesStats?.variableTotal || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {chargesStats?.variablesCount || 0} prestataire(s)
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Factures payées
              <Percent className="w-4 h-4 text-green-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.invoices.paid || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              sur {stats?.invoices.total || 0} factures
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
                  <Legend />
                  <Bar 
                    dataKey="revenus" 
                    name="Revenus encaissés" 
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

        {/* Charges Pie Chart */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Répartition des charges</CardTitle>
            <Link to="/admin/charges">
              <Button variant="ghost" size="sm">
                Gérer
                <ArrowUpRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {chargesPieData.length > 0 ? (
              <>
                <div className="h-[160px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chargesPieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={35}
                        outerRadius={70}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {chargesPieData.map((entry, index) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value: number) => formatCurrency(value)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 space-y-1">
                  {chargesPieData.slice(0, 4).map((item) => (
                    <div key={item.name} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="text-muted-foreground">{item.name}</span>
                      </div>
                      <span className="font-medium">{formatCurrency(item.value)}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-[200px] text-muted-foreground">
                <Receipt className="w-8 h-8 mb-2 opacity-50" />
                <p className="text-sm">Aucune charge</p>
                <Link to="/admin/charges">
                  <Button variant="link" size="sm">Ajouter des charges</Button>
                </Link>
              </div>
            )}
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
