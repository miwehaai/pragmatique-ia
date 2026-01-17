import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  LifeBuoy,
  Clock,
  CheckCircle,
  AlertTriangle,
  ArrowUpRight,
  MessageSquare,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import { format, differenceInHours } from "date-fns";
import { fr } from "date-fns/locale";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

export function DashboardSupport() {
  const { data: stats } = useQuery({
    queryKey: ["dashboard-support-stats"],
    queryFn: async () => {
      const { data: tickets, error } = await supabase
        .from("tickets_support")
        .select("id, statut, priorite, categorie, created_at, updated_at");

      if (error) throw error;

      const allTickets = tickets || [];
      const ouverts = allTickets.filter(t => t.statut === "ouvert");
      const enCours = allTickets.filter(t => t.statut === "en_cours");
      const resolus = allTickets.filter(t => t.statut === "resolu");
      const urgents = allTickets.filter(t => t.priorite === "haute" && t.statut !== "resolu");

      // Resolution time for resolved tickets
      const resolvedWithTime = resolus.filter(t => t.created_at && t.updated_at);
      const avgResolutionTime = resolvedWithTime.length > 0
        ? resolvedWithTime.reduce((sum, t) => {
            const hours = differenceInHours(new Date(t.updated_at), new Date(t.created_at));
            return sum + hours;
          }, 0) / resolvedWithTime.length
        : 0;

      // Category distribution
      const categoryDistribution: Record<string, number> = {};
      allTickets.forEach(t => {
        const cat = t.categorie || "Autre";
        categoryDistribution[cat] = (categoryDistribution[cat] || 0) + 1;
      });

      const categoryData = Object.entries(categoryDistribution)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);

      return {
        total: allTickets.length,
        ouverts: ouverts.length,
        enCours: enCours.length,
        resolus: resolus.length,
        urgents: urgents.length,
        avgResolutionTime: Math.round(avgResolutionTime),
        categoryData,
      };
    },
  });

  const { data: recentTickets } = useQuery({
    queryKey: ["dashboard-support-recent"],
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets_support")
        .select("*, clients(nom_entreprise)")
        .order("created_at", { ascending: false })
        .limit(8);
      return data || [];
    },
  });

  const { data: urgentTickets } = useQuery({
    queryKey: ["dashboard-support-urgent"],
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets_support")
        .select("*, clients(nom_entreprise)")
        .eq("priorite", "haute")
        .neq("statut", "resolu")
        .order("created_at", { ascending: true })
        .limit(5);
      return data || [];
    },
  });

  const statusData = [
    { name: "Ouverts", value: stats?.ouverts || 0, color: "hsl(48, 96%, 53%)" },
    { name: "En cours", value: stats?.enCours || 0, color: "hsl(217, 91%, 60%)" },
    { name: "Résolus", value: stats?.resolus || 0, color: "hsl(142, 71%, 45%)" },
  ].filter(d => d.value > 0);

  const getStatusBadge = (statut: string, priorite?: string) => {
    if (priorite === "haute" && statut !== "resolu") {
      return <Badge className="bg-red-500/10 text-red-600"><AlertTriangle className="w-3 h-3 mr-1" />Urgent</Badge>;
    }
    switch (statut) {
      case "ouvert":
        return <Badge className="bg-yellow-500/10 text-yellow-600"><Clock className="w-3 h-3 mr-1" />Ouvert</Badge>;
      case "en_cours":
        return <Badge className="bg-blue-500/10 text-blue-600"><MessageSquare className="w-3 h-3 mr-1" />En cours</Badge>;
      case "resolu":
        return <Badge className="bg-green-500/10 text-green-600"><CheckCircle className="w-3 h-3 mr-1" />Résolu</Badge>;
      default:
        return <Badge variant="secondary">{statut}</Badge>;
    }
  };

  const getPriorityBadge = (priorite: string) => {
    switch (priorite) {
      case "haute":
        return <Badge className="bg-red-500/10 text-red-600">Haute</Badge>;
      case "moyenne":
        return <Badge className="bg-amber-500/10 text-amber-600">Moyenne</Badge>;
      case "basse":
        return <Badge variant="secondary">Basse</Badge>;
      default:
        return <Badge variant="outline">{priorite}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Total tickets
              <LifeBuoy className="w-4 h-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Ouverts
              <Clock className="w-4 h-4 text-yellow-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{stats?.ouverts || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              + {stats?.enCours || 0} en cours
            </p>
          </CardContent>
        </Card>
        <Card className={stats?.urgents && stats.urgents > 0 ? "border-red-500/50 bg-red-50/50 dark:bg-red-950/20" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Urgents
              <AlertTriangle className={`w-4 h-4 ${stats?.urgents && stats.urgents > 0 ? "text-red-500" : "text-muted-foreground"}`} />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${stats?.urgents && stats.urgents > 0 ? "text-red-600" : ""}`}>
              {stats?.urgents || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              À traiter en priorité
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Temps résolution
              <TrendingUp className="w-4 h-4 text-green-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.avgResolutionTime || 0}h</div>
            <p className="text-xs text-muted-foreground mt-1">
              Moyenne
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Urgent Tickets Alert */}
      {urgentTickets && urgentTickets.length > 0 && (
        <Card className="border-red-500/50 bg-red-50/50 dark:bg-red-950/20">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2 text-red-700 dark:text-red-400">
              <AlertTriangle className="w-5 h-5" />
              Tickets urgents à traiter
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {urgentTickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-white dark:bg-background border"
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">{ticket.titre}</p>
                    <p className="text-sm text-muted-foreground truncate">
                      {(ticket.clients as any)?.nom_entreprise || "Client inconnu"} • 
                      {format(new Date(ticket.created_at), " dd MMM à HH:mm", { locale: fr })}
                    </p>
                  </div>
                  <Link to="/admin/support">
                    <Button size="sm" variant="destructive">
                      Traiter
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Status Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <LifeBuoy className="w-4 h-4" />
              Répartition par statut
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statusData.length > 0 ? (
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {statusData.map((entry, index) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-center py-8 text-muted-foreground text-sm">Aucun ticket</p>
            )}
            <div className="mt-4 space-y-1">
              {statusData.map((item) => (
                <div key={item.name} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                    <span>{item.name}</span>
                  </div>
                  <span className="font-medium">{item.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Category Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Par catégorie</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats?.categoryData?.map((cat) => (
                <div key={cat.name} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                  <span className="font-medium truncate">{cat.name}</span>
                  <Badge variant="secondary">{cat.value}</Badge>
                </div>
              ))}
              {(!stats?.categoryData || stats.categoryData.length === 0) && (
                <p className="text-center py-8 text-muted-foreground text-sm">Aucune donnée</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Performance</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-green-500" />
                <div>
                  <p className="font-medium">Résolus</p>
                  <p className="text-sm text-muted-foreground">Ce mois</p>
                </div>
              </div>
              <span className="text-xl font-bold text-green-600">{stats?.resolus || 0}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-blue-500" />
                <div>
                  <p className="font-medium">Temps moyen</p>
                  <p className="text-sm text-muted-foreground">Résolution</p>
                </div>
              </div>
              <span className="text-xl font-bold">{stats?.avgResolutionTime || 0}h</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <TrendingUp className="w-5 h-5 text-primary" />
                <div>
                  <p className="font-medium">Taux résolution</p>
                  <p className="text-sm text-muted-foreground">Global</p>
                </div>
              </div>
              <span className="text-xl font-bold">
                {stats?.total ? Math.round((stats.resolus / stats.total) * 100) : 0}%
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Tickets */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Tickets récents</CardTitle>
          <Link to="/admin/support">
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
                <TableHead>Titre</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Priorité</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentTickets?.map((ticket) => (
                <TableRow key={ticket.id}>
                  <TableCell className="font-medium truncate max-w-[200px]">{ticket.titre}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {(ticket.clients as any)?.nom_entreprise || "-"}
                  </TableCell>
                  <TableCell>{getPriorityBadge(ticket.priorite)}</TableCell>
                  <TableCell>{getStatusBadge(ticket.statut, ticket.priorite)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(ticket.created_at), "dd/MM HH:mm", { locale: fr })}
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
