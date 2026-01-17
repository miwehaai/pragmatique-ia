import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Bot,
  Users,
  Zap,
  Activity,
  ArrowUpRight,
  Building,
  Globe,
  Clock,
  CheckCircle,
  AlertTriangle,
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

export function DashboardIA() {
  const { data: stats } = useQuery({
    queryKey: ["dashboard-ia-stats"],
    queryFn: async () => {
      const [
        agentsRes, 
        libraryRes, 
        crewsRes, 
        executionsRes,
        teamsRes,
        internalTeamsRes,
      ] = await Promise.all([
        supabase.from("agents_ia").select("id, actif"),
        supabase.from("agents_library").select("id, usage_type"),
        supabase.from("crews_crewai").select("id, actif"),
        supabase.from("executions_crewai").select("id, status, duration_ms").limit(100),
        supabase.from("client_agent_teams").select("id, actif"),
        supabase.from("internal_agent_teams").select("id, actif"),
      ]);

      const agents = agentsRes.data || [];
      const library = libraryRes.data || [];
      const crews = crewsRes.data || [];
      const executions = executionsRes.data || [];
      const teams = teamsRes.data || [];
      const internalTeams = internalTeamsRes.data || [];

      const successfulExec = executions.filter(e => e.status === "completed");
      const avgDuration = successfulExec.length > 0
        ? successfulExec.reduce((sum, e) => sum + (e.duration_ms || 0), 0) / successfulExec.length
        : 0;

      return {
        agents: {
          total: agents.length,
          actifs: agents.filter(a => a.actif).length,
        },
        library: {
          total: library.length,
          internal: library.filter(a => a.usage_type === "internal" || a.usage_type === "both").length,
          client: library.filter(a => a.usage_type === "client" || a.usage_type === "both").length,
          both: library.filter(a => a.usage_type === "both").length,
        },
        crews: {
          total: crews.length,
          actifs: crews.filter(c => c.actif).length,
        },
        executions: {
          total: executions.length,
          completed: successfulExec.length,
          failed: executions.filter(e => e.status === "failed").length,
          avgDuration: Math.round(avgDuration / 1000),
        },
        teams: {
          client: teams.length,
          clientActifs: teams.filter(t => t.actif).length,
          internal: internalTeams.length,
          internalActifs: internalTeams.filter(t => t.actif).length,
        },
      };
    },
  });

  const { data: recentExecutions } = useQuery({
    queryKey: ["dashboard-ia-recent-executions"],
    queryFn: async () => {
      const { data } = await supabase
        .from("executions_crewai")
        .select(`
          id,
          status,
          duration_ms,
          created_at,
          crews_crewai(nom_crew),
          clients(nom_entreprise)
        `)
        .order("created_at", { ascending: false })
        .limit(8);
      return data || [];
    },
  });

  const { data: recentAgents } = useQuery({
    queryKey: ["dashboard-ia-recent-agents"],
    queryFn: async () => {
      const { data } = await supabase
        .from("agents_library")
        .select("id, nom_agent, usage_type, categorie, created_at")
        .order("created_at", { ascending: false })
        .limit(6);
      return data || [];
    },
  });

  const usageData = [
    { name: "Interne seul", value: (stats?.library.internal || 0) - (stats?.library.both || 0), color: "hsl(var(--chart-1))" },
    { name: "Client seul", value: (stats?.library.client || 0) - (stats?.library.both || 0), color: "hsl(var(--chart-2))" },
    { name: "Partagé", value: stats?.library.both || 0, color: "hsl(var(--primary))" },
  ].filter(d => d.value > 0);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge className="bg-green-500/10 text-green-600"><CheckCircle className="w-3 h-3 mr-1" />Succès</Badge>;
      case "failed":
        return <Badge className="bg-red-500/10 text-red-600"><AlertTriangle className="w-3 h-3 mr-1" />Échec</Badge>;
      case "running":
        return <Badge className="bg-blue-500/10 text-blue-600"><Activity className="w-3 h-3 mr-1" />En cours</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getUsageBadge = (usage_type: string) => {
    switch (usage_type) {
      case "internal":
        return <Badge variant="outline" className="bg-purple-50 dark:bg-purple-950/20"><Building className="w-3 h-3 mr-1" />Interne</Badge>;
      case "client":
        return <Badge variant="outline" className="bg-blue-50 dark:bg-blue-950/20"><Users className="w-3 h-3 mr-1" />Clients</Badge>;
      case "both":
        return <Badge className="bg-primary/10 text-primary"><Globe className="w-3 h-3 mr-1" />Tous</Badge>;
      default:
        return <Badge variant="secondary">{usage_type}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Bibliothèque agents
              <Bot className="w-4 h-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.library.total || 0}</div>
            <div className="flex gap-2 mt-2">
              <Badge variant="secondary" className="text-xs">
                {stats?.library.internal || 0} internes
              </Badge>
              <Badge variant="secondary" className="text-xs">
                {stats?.library.client || 0} clients
              </Badge>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Équipes agents
              <Users className="w-4 h-4 text-blue-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(stats?.teams.client || 0) + (stats?.teams.internal || 0)}
            </div>
            <div className="flex gap-2 mt-2">
              <Badge variant="secondary" className="text-xs">
                {stats?.teams.internal || 0} internes
              </Badge>
              <Badge variant="secondary" className="text-xs">
                {stats?.teams.client || 0} clients
              </Badge>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Crews CrewAI
              <Zap className="w-4 h-4 text-yellow-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.crews.total || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats?.crews.actifs || 0} actifs
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Exécutions
              <Activity className="w-4 h-4 text-green-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.executions.total || 0}</div>
            <div className="flex gap-2 mt-2">
              <Badge className="bg-green-500/10 text-green-600 text-xs">
                {stats?.executions.completed || 0} succès
              </Badge>
              {stats?.executions.failed ? (
                <Badge className="bg-red-500/10 text-red-600 text-xs">
                  {stats.executions.failed} échecs
                </Badge>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Usage Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Bot className="w-4 h-4" />
              Répartition des agents
            </CardTitle>
          </CardHeader>
          <CardContent>
            {usageData.length > 0 ? (
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={usageData}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {usageData.map((entry, index) => (
                        <Cell key={entry.name} fill={entry.color} />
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
              {usageData.map((item) => (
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

        {/* Recent Agents */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Agents récents</CardTitle>
            <Link to="/admin/agents-library">
              <Button variant="ghost" size="sm">
                Bibliothèque
                <ArrowUpRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Usage</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentAgents?.map((agent) => (
                  <TableRow key={agent.id}>
                    <TableCell className="font-medium">{agent.nom_agent}</TableCell>
                    <TableCell className="text-muted-foreground">{agent.categorie || "-"}</TableCell>
                    <TableCell>{getUsageBadge(agent.usage_type || "both")}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(agent.created_at), "dd/MM/yy", { locale: fr })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Recent Executions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Exécutions récentes</CardTitle>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="w-4 h-4" />
            Temps moyen: {stats?.executions.avgDuration || 0}s
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Crew</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Durée</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentExecutions?.map((exec) => (
                <TableRow key={exec.id}>
                  <TableCell className="font-medium">
                    {(exec.crews_crewai as any)?.nom_crew || "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {(exec.clients as any)?.nom_entreprise || "-"}
                  </TableCell>
                  <TableCell>{getStatusBadge(exec.status || "pending")}</TableCell>
                  <TableCell>
                    {exec.duration_ms ? `${(exec.duration_ms / 1000).toFixed(1)}s` : "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(exec.created_at!), "dd/MM HH:mm", { locale: fr })}
                  </TableCell>
                </TableRow>
              ))}
              {recentExecutions?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Aucune exécution
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
