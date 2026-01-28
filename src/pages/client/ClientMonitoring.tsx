import { useState } from "react";
import { useClientAuth } from "@/hooks/useClientAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Activity, BarChart3, Clock, AlertCircle, TrendingUp, ThumbsUp, Users, Eye } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";
import { ClientTeamMonitor } from "@/components/client/ClientTeamMonitor";

interface CrewDeployment {
  id: string;
  nom: string;
  description: string | null;
  status: string | null;
  _count?: { members: number };
}

export default function ClientMonitoring() {
  const { clientUser } = useClientAuth();
  const [selectedCrew, setSelectedCrew] = useState<{ id: string; name: string } | null>(null);

  // Fetch crew deployments for this client
  const { data: crewDeployments = [], isLoading: loadingCrews } = useQuery({
    queryKey: ["client-crew-deployments", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      
      const { data, error } = await supabase
        .from("crew_deployments")
        .select(`
          id, nom, description, status,
          crew_deployment_members(id)
        `)
        .eq("client_id", clientUser.client_id)
        .eq("actif", true);
      
      if (error) throw error;
      
      return (data || []).map(crew => ({
        ...crew,
        _count: { members: crew.crew_deployment_members?.length || 0 }
      })) as CrewDeployment[];
    },
    enabled: !!clientUser?.client_id,
  });

  const { data: monitoringData, isLoading } = useQuery({
    queryKey: ["client-monitoring", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return { stats: [], agents: [] };
      
      // Get projects for this client
      const { data: projets } = await supabase
        .from("projets")
        .select("id")
        .eq("client_id", clientUser.client_id);
      
      if (!projets || projets.length === 0) return { stats: [], agents: [] };
      
      const projetIds = projets.map(p => p.id);
      
      // Get agents for these projects
      const { data: agents } = await supabase
        .from("agents_ia")
        .select("id, nom_agent")
        .in("projet_id", projetIds);
      
      if (!agents || agents.length === 0) return { stats: [], agents: [] };
      
      const agentIds = agents.map(a => a.id);
      
      // Get monitoring stats
      const { data: stats, error } = await supabase
        .from("monitoring_ia")
        .select("*")
        .in("agent_id", agentIds)
        .order("periode", { ascending: true });
      
      if (error) throw error;
      return { stats: stats || [], agents: agents || [] };
    },
    enabled: !!clientUser?.client_id,
  });

  const aggregatedStats = monitoringData?.stats.reduce((acc, stat) => {
    return {
      totalRequests: acc.totalRequests + stat.nb_requetes,
      avgResponseTime: acc.avgResponseTime + (stat.temps_moyen_reponse_ms || 0),
      avgErrorRate: acc.avgErrorRate + (stat.taux_erreur || 0),
      avgSatisfaction: acc.avgSatisfaction + (stat.score_satisfaction || 0),
      count: acc.count + 1,
    };
  }, { totalRequests: 0, avgResponseTime: 0, avgErrorRate: 0, avgSatisfaction: 0, count: 0 });

  const averages = aggregatedStats?.count ? {
    avgResponseTime: Math.round(aggregatedStats.avgResponseTime / aggregatedStats.count),
    avgErrorRate: (aggregatedStats.avgErrorRate / aggregatedStats.count).toFixed(1),
    avgSatisfaction: (aggregatedStats.avgSatisfaction / aggregatedStats.count).toFixed(1),
  } : null;

  const chartData = monitoringData?.stats.map(stat => ({
    periode: stat.periode,
    requetes: stat.nb_requetes,
    tempsReponse: stat.temps_moyen_reponse_ms,
    tauxErreur: stat.taux_erreur,
  })) || [];

  if (isLoading || loadingCrews) {
    return (
      <div className="space-y-6">
        <SectionTitleWithHelp
          title="Monitoring IA"
          description="Statistiques d'usage de vos agents IA"
          tooltip="Chargement des statistiques..."
        />
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionTitleWithHelp
        title="Monitoring IA"
        description="Statistiques d'usage et suivi en temps réel de vos agents IA"
        tooltip="Visualisez les performances de vos agents IA : nombre de requêtes, temps de réponse, taux d'erreur et score de satisfaction utilisateurs."
      />

      {/* Real-time Team Monitoring Section */}
      {crewDeployments.length > 0 && (
        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Équipes IA en temps réel
            </CardTitle>
            <CardDescription>
              Surveillez l'activité de vos équipes d'agents et interagissez directement avec eux
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {crewDeployments.map((crew) => (
                <div
                  key={crew.id}
                  className="flex items-center justify-between p-4 rounded-lg border bg-card hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Users className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h4 className="font-medium">{crew.nom}</h4>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="outline" className="text-xs">
                          {crew._count?.members || 0} agents
                        </Badge>
                        {crew.status === "active" && (
                          <Badge variant="outline" className="text-xs bg-green-500/10 text-green-600 border-green-500/20">
                            Actif
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => setSelectedCrew({ id: crew.id, name: crew.nom })}
                  >
                    <Eye className="w-4 h-4 mr-1" />
                    Voir
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {monitoringData?.stats && monitoringData.stats.length > 0 ? (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total requêtes</CardTitle>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{aggregatedStats?.totalRequests.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">Toutes périodes confondues</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Temps moyen</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{averages?.avgResponseTime || 0} ms</div>
                <p className="text-xs text-muted-foreground">Temps de réponse</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Taux d'erreur</CardTitle>
                <AlertCircle className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{averages?.avgErrorRate || 0}%</div>
                <p className="text-xs text-muted-foreground">Moyenne globale</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Satisfaction</CardTitle>
                <ThumbsUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{averages?.avgSatisfaction || 0}/10</div>
                <p className="text-xs text-muted-foreground">Score moyen</p>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Évolution des requêtes
                </CardTitle>
                <CardDescription>Nombre de requêtes par période</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="periode" />
                    <YAxis />
                    <Tooltip />
                    <Area 
                      type="monotone" 
                      dataKey="requetes" 
                      stroke="hsl(var(--primary))" 
                      fill="hsl(var(--primary) / 0.2)" 
                      name="Requêtes"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Temps de réponse
                </CardTitle>
                <CardDescription>Temps moyen en millisecondes</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="periode" />
                    <YAxis />
                    <Tooltip />
                    <Bar 
                      dataKey="tempsReponse" 
                      fill="hsl(var(--primary))" 
                      name="Temps (ms)"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Agents list */}
          <Card>
            <CardHeader>
              <CardTitle>Agents surveillés</CardTitle>
              <CardDescription>Liste des agents IA dont les statistiques sont suivies</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {monitoringData.agents.map((agent) => (
                  <div key={agent.id} className="flex items-center gap-2 bg-muted px-3 py-1.5 rounded-full text-sm">
                    <Activity className="h-4 w-4 text-primary" />
                    {agent.nom_agent}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        !crewDeployments.length && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Activity className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">Aucune donnée de monitoring</h3>
              <p className="text-muted-foreground text-center max-w-md">
                Les statistiques d'usage de vos agents IA apparaîtront ici une fois qu'ils seront en activité.
              </p>
            </CardContent>
          </Card>
        )
      )}

      {/* Team Monitor Dialog */}
      {selectedCrew && (
        <ClientTeamMonitor
          crewDeploymentId={selectedCrew.id}
          crewName={selectedCrew.name}
          open={!!selectedCrew}
          onOpenChange={(open) => !open && setSelectedCrew(null)}
        />
      )}
    </div>
  );
}