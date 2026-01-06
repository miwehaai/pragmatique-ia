import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, Clock, ThumbsUp, Zap, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

export function MiniMonitoring() {
  const { clientUser } = useClientAuth();

  const { data: monitoringStats, isLoading } = useQuery({
    queryKey: ["mini-monitoring", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;

      // Récupérer les IDs des projets du client
      const { data: projets } = await supabase
        .from("projets")
        .select("id")
        .eq("client_id", clientUser.client_id);

      if (!projets?.length) return null;

      const projetIds = projets.map((p) => p.id);

      // Récupérer les IDs des agents liés aux projets
      const { data: agents } = await supabase
        .from("agents_ia")
        .select("id")
        .in("projet_id", projetIds);

      if (!agents?.length) return null;

      const agentIds = agents.map((a) => a.id);

      // Récupérer les stats de monitoring du mois en cours
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const { data: stats } = await supabase
        .from("monitoring_ia")
        .select("nb_requetes, temps_moyen_reponse_ms, score_satisfaction, taux_erreur")
        .in("agent_id", agentIds)
        .gte("created_at", startOfMonth.toISOString());

      if (!stats?.length) return null;

      // Agréger les statistiques
      const totalRequetes = stats.reduce((sum, s) => sum + (s.nb_requetes || 0), 0);
      const avgTempsReponse = Math.round(
        stats.reduce((sum, s) => sum + (s.temps_moyen_reponse_ms || 0), 0) / stats.length
      );
      const avgSatisfaction = Math.round(
        (stats.filter(s => s.score_satisfaction).reduce((sum, s) => sum + (s.score_satisfaction || 0), 0) / 
        stats.filter(s => s.score_satisfaction).length) * 10
      ) / 10;
      const avgTauxErreur = Math.round(
        (stats.reduce((sum, s) => sum + (s.taux_erreur || 0), 0) / stats.length) * 10
      ) / 10;

      return {
        totalRequetes,
        avgTempsReponse,
        avgSatisfaction: isNaN(avgSatisfaction) ? null : avgSatisfaction,
        avgTauxErreur: isNaN(avgTauxErreur) ? null : avgTauxErreur,
      };
    },
    enabled: !!clientUser?.client_id,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Utilisation IA ce mois</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!monitoringStats) {
    return null; // Ne pas afficher si pas de données
  }

  const metrics = [
    {
      label: "Requêtes",
      value: monitoringStats.totalRequetes.toLocaleString(),
      icon: Zap,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      label: "Temps moyen",
      value: `${monitoringStats.avgTempsReponse}ms`,
      icon: Clock,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      label: "Satisfaction",
      value: monitoringStats.avgSatisfaction ? `${monitoringStats.avgSatisfaction}/5` : "—",
      icon: ThumbsUp,
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
    {
      label: "Taux erreur",
      value: monitoringStats.avgTauxErreur !== null ? `${monitoringStats.avgTauxErreur}%` : "—",
      icon: Activity,
      color: monitoringStats.avgTauxErreur && monitoringStats.avgTauxErreur > 5 ? "text-red-500" : "text-emerald-500",
      bgColor: monitoringStats.avgTauxErreur && monitoringStats.avgTauxErreur > 5 ? "bg-red-500/10" : "bg-emerald-500/10",
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="text-lg">Utilisation IA ce mois</CardTitle>
        <Link to="/portail/monitoring">
          <Button variant="ghost" size="sm">
            Détails
            <ArrowUpRight className="w-4 h-4 ml-1" />
          </Button>
        </Link>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className="flex items-center gap-3 p-3 rounded-lg bg-muted/50"
            >
              <div className={`p-2 rounded-lg ${metric.bgColor}`}>
                <metric.icon className={`w-4 h-4 ${metric.color}`} />
              </div>
              <div>
                <p className="text-lg font-semibold">{metric.value}</p>
                <p className="text-xs text-muted-foreground">{metric.label}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
