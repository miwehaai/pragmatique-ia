import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Users,
  Building2,
  FolderKanban,
  FileCheck,
  ArrowUpRight,
  UserPlus,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

export function DashboardClients() {
  const { data: stats } = useQuery({
    queryKey: ["dashboard-clients-stats"],
    queryFn: async () => {
      const [clientsRes, projetsRes, docsClientsRes] = await Promise.all([
        supabase.from("clients").select("id, secteur_activite, created_at"),
        supabase.from("projets").select("id, client_id, statut"),
        supabase.from("documents_client").select("id, valide_admin, commentaire_admin"),
      ]);

      const clients = clientsRes.data || [];
      const projets = projetsRes.data || [];
      const docsClients = docsClientsRes.data || [];

      // Clients this month
      const thisMonth = new Date();
      thisMonth.setDate(1);
      thisMonth.setHours(0, 0, 0, 0);
      const newClientsThisMonth = clients.filter(c => new Date(c.created_at) >= thisMonth).length;

      // Sector distribution
      const sectorCounts: Record<string, number> = {};
      clients.forEach(c => {
        const sector = c.secteur_activite || "Non défini";
        sectorCounts[sector] = (sectorCounts[sector] || 0) + 1;
      });

      const sectorData = Object.entries(sectorCounts)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6);

      return {
        total: clients.length,
        newThisMonth: newClientsThisMonth,
        projetsActifs: projets.filter(p => p.statut === "en_cours").length,
        docsEnAttente: docsClients.filter(d => !d.valide_admin && !d.commentaire_admin).length,
        sectorData,
      };
    },
  });

  const { data: recentClients } = useQuery({
    queryKey: ["dashboard-recent-clients"],
    queryFn: async () => {
      const { data } = await supabase
        .from("clients")
        .select("id, nom_entreprise, secteur_activite, email_contact, created_at")
        .order("created_at", { ascending: false })
        .limit(8);
      return data || [];
    },
  });

  const { data: clientsWithProjects } = useQuery({
    queryKey: ["dashboard-clients-projects"],
    queryFn: async () => {
      const { data } = await supabase
        .from("clients")
        .select(`
          id, 
          nom_entreprise,
          projets(id, statut),
          documents_client(id, valide_admin)
        `)
        .order("created_at", { ascending: false })
        .limit(5);
      return data || [];
    },
  });

  const COLORS = [
    "hsl(var(--primary))",
    "hsl(var(--chart-2))",
    "hsl(var(--chart-3))",
    "hsl(var(--chart-4))",
    "hsl(var(--chart-5))",
    "hsl(var(--muted-foreground))",
  ];

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Total clients
              <Users className="w-4 h-4 text-blue-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Nouveaux ce mois
              <UserPlus className="w-4 h-4 text-green-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats?.newThisMonth || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Projets actifs
              <FolderKanban className="w-4 h-4 text-purple-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.projetsActifs || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Docs en attente
              <FileCheck className="w-4 h-4 text-orange-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{stats?.docsEnAttente || 0}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Sector Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              Répartition par secteur
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.sectorData && stats.sectorData.length > 0 ? (
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.sectorData}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {stats.sectorData.map((entry, index) => (
                        <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-center py-8 text-muted-foreground text-sm">Aucune donnée</p>
            )}
            <div className="mt-4 space-y-1">
              {stats?.sectorData?.map((sector, index) => (
                <div key={sector.name} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span className="truncate">{sector.name}</span>
                  </div>
                  <span className="font-medium">{sector.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Recent Clients */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Derniers clients</CardTitle>
            <Link to="/admin/clients">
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
                  <TableHead>Secteur</TableHead>
                  <TableHead>Date création</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentClients?.map((client) => (
                  <TableRow key={client.id}>
                    <TableCell>
                      <Link 
                        to={`/admin/clients/${client.id}`}
                        className="font-medium hover:text-primary"
                      >
                        {client.nom_entreprise}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {client.secteur_activite || "Non défini"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(client.created_at), "dd MMM yyyy", { locale: fr })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Clients Activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Activité clients</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client</TableHead>
                <TableHead>Projets</TableHead>
                <TableHead>En cours</TableHead>
                <TableHead>Documents validés</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clientsWithProjects?.map((client) => {
                const projets = (client.projets as any[]) || [];
                const docsClient = (client.documents_client as any[]) || [];
                return (
                  <TableRow key={client.id}>
                    <TableCell>
                      <Link 
                        to={`/admin/clients/${client.id}`}
                        className="font-medium hover:text-primary"
                      >
                        {client.nom_entreprise}
                      </Link>
                    </TableCell>
                    <TableCell>{projets.length}</TableCell>
                    <TableCell>
                      {projets.filter((p: any) => p.statut === "en_cours").length > 0 ? (
                        <Badge className="bg-green-500/10 text-green-500">
                          {projets.filter((p: any) => p.statut === "en_cours").length} actif(s)
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Aucun</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {docsClient.filter((d: any) => d.valide_admin).length}/{docsClient.length}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
