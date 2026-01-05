import { useClientAuth } from "@/hooks/useClientAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, Clock, CheckSquare, Coins, Users, Target } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend } from "recharts";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";

export default function ClientImpact() {
  const { clientUser } = useClientAuth();

  const { data: impactData, isLoading } = useQuery({
    queryKey: ["client-impact", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      
      // Get projects for this client
      const { data: projets } = await supabase
        .from("projets")
        .select("id, nom_projet")
        .eq("client_id", clientUser.client_id);
      
      if (!projets || projets.length === 0) return [];
      
      const projetIds = projets.map(p => p.id);
      
      // Get impact data for these projects
      const { data, error } = await supabase
        .from("impacts_ia")
        .select("*, projets(nom_projet)")
        .in("projet_id", projetIds)
        .order("periode", { ascending: true });
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!clientUser?.client_id,
  });

  // Calculate totals
  const totals = impactData?.reduce((acc, item) => ({
    heuresEconomisees: acc.heuresEconomisees + (item.heures_economisees || 0),
    tachesAutomatisees: acc.tachesAutomatisees + (item.taches_automatisees || 0),
    economiesEuros: acc.economiesEuros + (item.economie_estimee_euros || 0),
    avgAdoption: acc.avgAdoption + (item.taux_adoption_interne || 0),
    count: acc.count + 1,
  }), { heuresEconomisees: 0, tachesAutomatisees: 0, economiesEuros: 0, avgAdoption: 0, count: 0 }) || { heuresEconomisees: 0, tachesAutomatisees: 0, economiesEuros: 0, avgAdoption: 0, count: 0 };

  const avgAdoption = totals.count > 0 ? Math.round(totals.avgAdoption / totals.count) : 0;

  // Prepare chart data
  const chartData = impactData?.map(item => ({
    periode: item.periode,
    heures: item.heures_economisees || 0,
    taches: item.taches_automatisees || 0,
    economies: item.economie_estimee_euros || 0,
    adoption: item.taux_adoption_interne || 0,
  })) || [];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SectionTitleWithHelp
          title="Impact IA"
          description="Mesurez l'impact de l'IA sur votre activité"
          tooltip="Chargement des données d'impact..."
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
        title="Impact IA"
        description="Mesurez l'impact de l'IA sur votre activité"
        tooltip="Suivez les gains concrets apportés par l'IA : heures économisées, tâches automatisées, économies réalisées et taux d'adoption par vos équipes."
      />

      {impactData && impactData.length > 0 ? (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Heures économisées</CardTitle>
                <Clock className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">{totals.heuresEconomisees.toLocaleString()}h</div>
                <p className="text-xs text-muted-foreground">Total cumulé</p>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Tâches automatisées</CardTitle>
                <CheckSquare className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{totals.tachesAutomatisees.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">Processus automatisés</p>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-amber-500/10 to-amber-600/5 border-amber-500/20">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Économies réalisées</CardTitle>
                <Coins className="h-4 w-4 text-amber-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-amber-600">{totals.economiesEuros.toLocaleString()}€</div>
                <p className="text-xs text-muted-foreground">Estimées</p>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border-purple-500/20">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Taux d'adoption</CardTitle>
                <Users className="h-4 w-4 text-purple-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-purple-600">{avgAdoption}%</div>
                <p className="text-xs text-muted-foreground">Adoption interne moyenne</p>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Évolution des économies
                </CardTitle>
                <CardDescription>Heures et économies par période</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="periode" />
                    <YAxis yAxisId="left" />
                    <YAxis yAxisId="right" orientation="right" />
                    <Tooltip />
                    <Legend />
                    <Bar 
                      yAxisId="left"
                      dataKey="heures" 
                      fill="hsl(var(--primary))" 
                      name="Heures économisées"
                    />
                    <Bar 
                      yAxisId="right"
                      dataKey="economies" 
                      fill="hsl(var(--primary) / 0.5)" 
                      name="Économies (€)"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5" />
                  Adoption & Automatisation
                </CardTitle>
                <CardDescription>Évolution de l'adoption interne</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="periode" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="adoption" 
                      stroke="hsl(var(--primary))" 
                      strokeWidth={2}
                      name="Taux d'adoption (%)"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="taches" 
                      stroke="hsl(var(--chart-2))" 
                      strokeWidth={2}
                      name="Tâches automatisées"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Detail by project */}
          <Card>
            <CardHeader>
              <CardTitle>Détail par période</CardTitle>
              <CardDescription>Historique complet des impacts mesurés</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {impactData.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-medium">{item.periode}</p>
                      {item.commentaire && (
                        <p className="text-sm text-muted-foreground">{item.commentaire}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-6 text-sm">
                      <div className="text-center">
                        <p className="font-semibold text-blue-600">{item.heures_economisees || 0}h</p>
                        <p className="text-xs text-muted-foreground">économisées</p>
                      </div>
                      <div className="text-center">
                        <p className="font-semibold text-green-600">{item.taches_automatisees || 0}</p>
                        <p className="text-xs text-muted-foreground">tâches</p>
                      </div>
                      <div className="text-center">
                        <p className="font-semibold text-amber-600">{item.economie_estimee_euros || 0}€</p>
                        <p className="text-xs text-muted-foreground">économies</p>
                      </div>
                      <div className="text-center">
                        <p className="font-semibold text-purple-600">{item.taux_adoption_interne || 0}%</p>
                        <p className="text-xs text-muted-foreground">adoption</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <TrendingUp className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Aucune donnée d'impact</h3>
            <p className="text-muted-foreground text-center max-w-md">
              Les données d'impact IA apparaîtront ici une fois les premiers KPIs mesurés par l'équipe AI-Partners.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
