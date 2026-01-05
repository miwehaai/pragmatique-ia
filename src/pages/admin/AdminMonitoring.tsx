import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Activity, Lightbulb, CheckCircle, AlertTriangle, TrendingUp } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Monitoring = Tables<"monitoring_ia">;
type Suggestion = Tables<"suggestions_ia_ops">;

export default function AdminMonitoring() {
  const queryClient = useQueryClient();

  const { data: monitoring, isLoading: loadingMonitoring } = useQuery({
    queryKey: ["admin-monitoring"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("monitoring_ia")
        .select("*, agents_ia(nom_agent, projets(nom_projet, clients(nom_entreprise)))")
        .order("periode", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: suggestions, isLoading: loadingSuggestions } = useQuery({
    queryKey: ["admin-suggestions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("suggestions_ia_ops")
        .select("*, agents_ia(nom_agent, projets(nom_projet))")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const markAsProcessed = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("suggestions_ia_ops").update({ traite: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-suggestions"] });
      toast.success("Suggestion marquée comme traitée");
    },
  });

  const getSuggestionTypeIcon = (type: string) => {
    switch (type) {
      case "performance":
        return <TrendingUp className="w-4 h-4" />;
      case "qualite":
        return <CheckCircle className="w-4 h-4" />;
      case "securite":
        return <AlertTriangle className="w-4 h-4" />;
      default:
        return <Lightbulb className="w-4 h-4" />;
    }
  };

  const getPriorityBadge = (priorite: string) => {
    const variants: Record<string, "secondary" | "default" | "destructive"> = {
      basse: "secondary",
      normale: "default",
      haute: "destructive",
    };
    return <Badge variant={variants[priorite] || "secondary"}>{priorite}</Badge>;
  };

  // Calcul des stats globales
  const stats = {
    totalRequetes: monitoring?.reduce((acc, m) => acc + m.nb_requetes, 0) || 0,
    avgSatisfaction:
      monitoring?.length
        ? (monitoring.reduce((acc, m) => acc + (m.score_satisfaction || 0), 0) / monitoring.length).toFixed(1)
        : "N/A",
    avgResponseTime:
      monitoring?.length
        ? Math.round(monitoring.reduce((acc, m) => acc + (m.temps_moyen_reponse_ms || 0), 0) / monitoring.length)
        : 0,
    pendingSuggestions: suggestions?.filter((s) => !s.traite).length || 0,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold">Monitoring IA</h1>
        <p className="text-muted-foreground">Suivez les performances et suggestions des agents IA</p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total requêtes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalRequetes.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Satisfaction moyenne</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgSatisfaction}/5</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Temps réponse moyen</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgResponseTime} ms</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Suggestions en attente</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingSuggestions}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="monitoring">
        <TabsList>
          <TabsTrigger value="monitoring">
            <Activity className="w-4 h-4 mr-2" />
            Monitoring
          </TabsTrigger>
          <TabsTrigger value="suggestions">
            <Lightbulb className="w-4 h-4 mr-2" />
            Suggestions IA Ops
            {stats.pendingSuggestions > 0 && (
              <Badge variant="destructive" className="ml-2">
                {stats.pendingSuggestions}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="monitoring" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Données de monitoring</CardTitle>
              <CardDescription>Performance des agents IA par période</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingMonitoring ? (
                <p className="text-center py-8 text-muted-foreground">Chargement...</p>
              ) : !monitoring?.length ? (
                <div className="text-center py-12">
                  <Activity className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">Aucune donnée de monitoring</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Période</TableHead>
                      <TableHead>Agent</TableHead>
                      <TableHead>Requêtes</TableHead>
                      <TableHead>Temps moyen</TableHead>
                      <TableHead>Taux erreur</TableHead>
                      <TableHead>Satisfaction</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {monitoring.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium">{m.periode}</TableCell>
                        <TableCell>
                          {(m as any).agents_ia?.nom_agent}
                          <br />
                          <span className="text-xs text-muted-foreground">
                            {(m as any).agents_ia?.projets?.nom_projet}
                          </span>
                        </TableCell>
                        <TableCell>{m.nb_requetes.toLocaleString()}</TableCell>
                        <TableCell>{m.temps_moyen_reponse_ms ? `${m.temps_moyen_reponse_ms} ms` : "-"}</TableCell>
                        <TableCell>
                          {m.taux_erreur !== null ? (
                            <span className={m.taux_erreur > 5 ? "text-destructive" : ""}>
                              {m.taux_erreur.toFixed(1)}%
                            </span>
                          ) : (
                            "-"
                          )}
                        </TableCell>
                        <TableCell>{m.score_satisfaction ? `${m.score_satisfaction}/5` : "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="suggestions" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Suggestions IA Ops</CardTitle>
              <CardDescription>Recommandations d'amélioration générées automatiquement</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingSuggestions ? (
                <p className="text-center py-8 text-muted-foreground">Chargement...</p>
              ) : !suggestions?.length ? (
                <div className="text-center py-12">
                  <Lightbulb className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">Aucune suggestion</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Agent</TableHead>
                      <TableHead>Contenu</TableHead>
                      <TableHead>Priorité</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {suggestions.map((s) => (
                      <TableRow key={s.id} className={s.traite ? "opacity-50" : ""}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getSuggestionTypeIcon(s.type_suggestion)}
                            <span className="capitalize">{s.type_suggestion}</span>
                          </div>
                        </TableCell>
                        <TableCell>{(s as any).agents_ia?.nom_agent}</TableCell>
                        <TableCell className="max-w-md">{s.contenu}</TableCell>
                        <TableCell>{getPriorityBadge(s.priorite)}</TableCell>
                        <TableCell>
                          {s.traite ? (
                            <Badge variant="secondary">Traité</Badge>
                          ) : (
                            <Badge variant="default">En attente</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {!s.traite && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => markAsProcessed.mutate(s.id)}
                              disabled={markAsProcessed.isPending}
                            >
                              <CheckCircle className="w-4 h-4 mr-1" />
                              Marquer traité
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
