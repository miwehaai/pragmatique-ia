import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Handshake,
  Users,
  Euro,
  TrendingUp,
  ArrowUpRight,
  UserPlus,
  FileText,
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

export function DashboardPartners() {
  const { data: stats } = useQuery({
    queryKey: ["dashboard-partners-stats"],
    queryFn: async () => {
      const [
        partnersRes, 
        commissionsRes, 
        leadsRes,
        clientsRes,
      ] = await Promise.all([
        supabase.from("partenaires").select("id, type_partenaire, statut"),
        supabase.from("commissions").select("id, montant_commission, statut"),
        supabase.from("leads").select("id, apporteur_id, status"),
        supabase.from("clients").select("id, apporteur_id"),
      ]);

      const partners = partnersRes.data || [];
      const commissions = commissionsRes.data || [];
      const leads = leadsRes.data || [];
      const clients = clientsRes.data || [];

      const leadsFromPartners = leads.filter(l => l.apporteur_id);
      const clientsFromPartners = clients.filter(c => c.apporteur_id);
      const conversionRate = leadsFromPartners.length > 0
        ? (clientsFromPartners.length / leadsFromPartners.length) * 100
        : 0;

      const pendingCommissions = commissions.filter(c => c.statut === "a_payer");
      const paidCommissions = commissions.filter(c => c.statut === "payee");

      // Type distribution
      const typeDistribution: Record<string, number> = {};
      partners.forEach(p => {
        const type = p.type_partenaire || "Non défini";
        typeDistribution[type] = (typeDistribution[type] || 0) + 1;
      });

      const typeData = Object.entries(typeDistribution)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);

      return {
        partners: {
          total: partners.length,
          actifs: partners.filter(p => p.statut === "actif").length,
        },
        leads: {
          total: leadsFromPartners.length,
          convertis: clientsFromPartners.length,
        },
        commissions: {
          pending: pendingCommissions.length,
          pendingAmount: pendingCommissions.reduce((sum, c) => sum + (c.montant_commission || 0), 0),
          paid: paidCommissions.length,
          paidAmount: paidCommissions.reduce((sum, c) => sum + (c.montant_commission || 0), 0),
        },
        conversionRate,
        typeData,
      };
    },
  });

  const { data: topPartners } = useQuery({
    queryKey: ["dashboard-top-partners"],
    queryFn: async () => {
      const { data: commissions } = await supabase
        .from("commissions")
        .select(`
          montant_commission,
          partenaires(id, nom_entreprise)
        `);

      const partnerTotals: Record<string, { id: string; nom: string; total: number }> = {};
      
      commissions?.forEach(c => {
        const partner = c.partenaires as any;
        if (partner) {
          if (!partnerTotals[partner.id]) {
            partnerTotals[partner.id] = { id: partner.id, nom: partner.nom_entreprise, total: 0 };
          }
          partnerTotals[partner.id].total += c.montant_commission || 0;
        }
      });

      return Object.values(partnerTotals)
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);
    },
  });

  const { data: recentPartners } = useQuery({
    queryKey: ["dashboard-recent-partners"],
    queryFn: async () => {
      const { data } = await supabase
        .from("partenaires")
        .select("id, nom_structure, nom_complet, type_partenaire, statut, created_at")
        .order("created_at", { ascending: false })
        .limit(6);
      return data || [];
    },
  });

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Partenaires
              <Handshake className="w-4 h-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.partners.total || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats?.partners.actifs || 0} actifs
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Leads apportés
              <UserPlus className="w-4 h-4 text-blue-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.leads.total || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats?.leads.convertis || 0} convertis
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Commissions dues
              <Euro className="w-4 h-4 text-amber-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              {formatCurrency(stats?.commissions.pendingAmount || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats?.commissions.pending || 0} en attente
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Taux conversion
              <TrendingUp className="w-4 h-4 text-green-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {(stats?.conversionRate || 0).toFixed(0)}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Leads → Clients
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Top Partners */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Top apporteurs
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topPartners && topPartners.length > 0 ? (
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topPartners} layout="vertical">
                    <XAxis type="number" tickFormatter={(v) => `${(v / 1000).toFixed(0)}k€`} />
                    <YAxis 
                      type="category" 
                      dataKey="nom" 
                      width={100}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    <Bar 
                      dataKey="total" 
                      fill="hsl(var(--primary))" 
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-center py-8 text-muted-foreground text-sm">Aucune donnée</p>
            )}
          </CardContent>
        </Card>

        {/* Partner Type Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Répartition par type</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {stats?.typeData?.map((type) => (
                <div key={type.name} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <span className="font-medium">{type.name}</span>
                  <Badge variant="secondary">{type.value}</Badge>
                </div>
              ))}
              {(!stats?.typeData || stats.typeData.length === 0) && (
                <p className="text-center py-8 text-muted-foreground text-sm">Aucun partenaire</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Commission Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Euro className="w-4 h-4" />
              Commissions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
              <div>
                <p className="font-medium text-amber-700 dark:text-amber-400">À payer</p>
                <p className="text-sm text-amber-600 dark:text-amber-500">{stats?.commissions.pending || 0} commissions</p>
              </div>
              <span className="text-xl font-bold text-amber-600">
                {formatCurrency(stats?.commissions.pendingAmount || 0)}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
              <div>
                <p className="font-medium text-green-700 dark:text-green-400">Payées</p>
                <p className="text-sm text-green-600 dark:text-green-500">{stats?.commissions.paid || 0} commissions</p>
              </div>
              <span className="text-xl font-bold text-green-600">
                {formatCurrency(stats?.commissions.paidAmount || 0)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Partners */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Partenaires récents</CardTitle>
          <Link to="/admin/partenaires">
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
                <TableHead>Entreprise</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentPartners?.map((partner) => (
                <TableRow key={partner.id}>
                  <TableCell className="font-medium">{partner.nom_structure || partner.nom_complet}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {partner.type_partenaire || "Non défini"}
                  </TableCell>
                  <TableCell>
                    {partner.statut === "actif" ? (
                      <Badge className="bg-green-500/10 text-green-600">Actif</Badge>
                    ) : (
                      <Badge variant="secondary">{partner.statut}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(partner.created_at), "dd MMM yyyy", { locale: fr })}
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
