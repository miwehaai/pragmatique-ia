import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Users, Play, Clock, CheckCircle, XCircle, Loader2, History, Eye, MessagesSquare, Activity } from "lucide-react";
import { ClientTeamChatDialog } from "@/components/client/TeamChatDialog";
import { ClientTeamMonitor } from "@/components/client/ClientTeamMonitor";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface Crew {
  id: string;
  nom_crew: string;
  description: string | null;
  process: "sequential" | "hierarchical" | null;
  actif: boolean;
  use_memory: boolean | null;
}

interface Execution {
  id: string;
  crew_id: string;
  inputs: Record<string, unknown>;
  outputs: unknown;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  error_message: string | null;
  logs: unknown[];
  started_at: string | null;
  completed_at: string | null;
  duration_ms: number | null;
  created_at: string;
  crews_crewai?: { nom_crew: string };
}

export default function ClientCrews() {
  const { clientUser } = useClientAuth();
  const queryClient = useQueryClient();
  const [selectedCrew, setSelectedCrew] = useState<Crew | null>(null);
  const [isExecuteDialogOpen, setIsExecuteDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isChatDialogOpen, setIsChatDialogOpen] = useState(false);
  const [selectedExecution, setSelectedExecution] = useState<Execution | null>(null);
  const [inputValues, setInputValues] = useState<Record<string, string>>({});
  const [monitoringCrew, setMonitoringCrew] = useState<{ id: string; name: string } | null>(null);

  // Fetch crews for the client
  const { data: crews = [], isLoading: crewsLoading } = useQuery({
    queryKey: ["client-crews", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      const { data, error } = await supabase
        .from("crew_deployments")
        .select("*")
        .eq("client_id", clientUser.client_id)
        .eq("actif", true)
        .order("nom");
      if (error) throw error;
      return (data || []).map(c => ({ ...c, nom_crew: c.nom })) as Crew[];
    },
    enabled: !!clientUser?.client_id,
  });

  // Fetch execution history
  const { data: executions = [], isLoading: executionsLoading } = useQuery({
    queryKey: ["client-executions", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      const { data, error } = await supabase
        .from("executions_crewai")
        .select("*")
        .eq("client_id", clientUser.client_id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data || []).map(e => ({ ...e, crews_crewai: { nom_crew: 'Équipe' } })) as Execution[];
    },
    enabled: !!clientUser?.client_id,
  });

  // Subscribe to realtime updates for executions
  useEffect(() => {
    if (!clientUser?.client_id) return;

    const channel = supabase
      .channel("executions-updates")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "executions_crewai",
          filter: `client_id=eq.${clientUser.client_id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["client-executions", clientUser.client_id] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [clientUser?.client_id, queryClient]);

  // Execute crew mutation
  const executeCrewMutation = useMutation({
    mutationFn: async ({ crewId, inputs }: { crewId: string; inputs: Record<string, unknown> }) => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Non authentifié");

      const response = await supabase.functions.invoke("crewai-proxy", {
        body: { crewId, inputs },
      });

      if (response.error) throw new Error(response.error.message);
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["client-executions", clientUser?.client_id] });
      setIsExecuteDialogOpen(false);
      setInputValues({});
      toast.success("Crew exécuté avec succès");
      
      // Show result
      if (data.result) {
        setSelectedExecution({
          id: data.executionId,
          crew_id: selectedCrew?.id || "",
          inputs: inputValues,
          outputs: data.result,
          status: "completed",
          error_message: null,
          logs: data.logs || [],
          started_at: null,
          completed_at: null,
          duration_ms: data.durationMs,
          created_at: new Date().toISOString(),
        });
        setIsViewDialogOpen(true);
      }
    },
    onError: (error) => {
      toast.error("Erreur d'exécution: " + error.message);
    },
  });

  const handleExecute = () => {
    if (!selectedCrew) return;
    executeCrewMutation.mutate({
      crewId: selectedCrew.id,
      inputs: inputValues,
    });
  };

  const getStatusBadge = (status: Execution["status"]) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary"><Clock className="mr-1 h-3 w-3" />En attente</Badge>;
      case "running":
        return <Badge variant="default"><Loader2 className="mr-1 h-3 w-3 animate-spin" />En cours</Badge>;
      case "completed":
        return <Badge variant="default" className="bg-green-600"><CheckCircle className="mr-1 h-3 w-3" />Terminé</Badge>;
      case "failed":
        return <Badge variant="destructive"><XCircle className="mr-1 h-3 w-3" />Échec</Badge>;
      case "cancelled":
        return <Badge variant="secondary">Annulé</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Équipes IA</h1>
        <p className="text-muted-foreground">
          Exécutez vos crews CrewAI pour automatiser des workflows complexes
        </p>
      </div>

      <Tabs defaultValue="crews">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="crews" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Crews disponibles
          </TabsTrigger>
          <TabsTrigger value="chat" className="flex items-center gap-2">
            <MessagesSquare className="h-4 w-4" />
            Discussion
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-2">
            <History className="h-4 w-4" />
            Historique
          </TabsTrigger>
        </TabsList>

        <TabsContent value="crews" className="space-y-4">
          {crewsLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : crews.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Users className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">Aucun crew disponible</p>
                <p className="text-sm text-muted-foreground">
                  Contactez votre administrateur pour configurer des crews
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {crews.map((crew) => (
                <Card key={crew.id} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5" />
                      {crew.nom_crew}
                    </CardTitle>
                    <CardDescription>{crew.description || "Aucune description"}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline">{crew.process}</Badge>
                      <Dialog open={isExecuteDialogOpen && selectedCrew?.id === crew.id} onOpenChange={(open) => {
                        setIsExecuteDialogOpen(open);
                        if (open) setSelectedCrew(crew);
                        else setInputValues({});
                      }}>
                        <DialogTrigger asChild>
                        <Button size="sm" onClick={() => setSelectedCrew(crew)}>
                            <Play className="mr-2 h-4 w-4" />
                            Exécuter
                          </Button>
                        </DialogTrigger>
                        <Button size="sm" variant="outline" onClick={() => {
                          setSelectedCrew(crew);
                          setIsChatDialogOpen(true);
                        }} title="Discuter">
                          <MessagesSquare className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => {
                          setMonitoringCrew({ id: crew.id, name: crew.nom_crew });
                        }} title="Monitoring en direct">
                          <Activity className="h-4 w-4 text-green-500" />
                        </Button>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Exécuter: {crew.nom_crew}</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <p className="text-sm text-muted-foreground">
                              Entrez les variables d'entrée pour l'exécution du crew.
                            </p>
                            
                            <div className="grid gap-4">
                              <div className="grid gap-2">
                                <Label htmlFor="input_topic">Sujet / Topic</Label>
                                <Input
                                  id="input_topic"
                                  value={inputValues.topic || ""}
                                  onChange={(e) => setInputValues({ ...inputValues, topic: e.target.value })}
                                  placeholder="Ex: Intelligence Artificielle"
                                />
                              </div>
                              
                              <div className="grid gap-2">
                                <Label htmlFor="input_query">Question / Demande</Label>
                                <Textarea
                                  id="input_query"
                                  value={inputValues.query || ""}
                                  onChange={(e) => setInputValues({ ...inputValues, query: e.target.value })}
                                  placeholder="Décrivez votre demande en détail..."
                                  rows={4}
                                />
                              </div>

                              <div className="grid gap-2">
                                <Label htmlFor="input_context">Contexte additionnel (optionnel)</Label>
                                <Textarea
                                  id="input_context"
                                  value={inputValues.context || ""}
                                  onChange={(e) => setInputValues({ ...inputValues, context: e.target.value })}
                                  placeholder="Informations supplémentaires..."
                                  rows={2}
                                />
                              </div>
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" onClick={() => setIsExecuteDialogOpen(false)}>
                              Annuler
                            </Button>
                            <Button 
                              onClick={handleExecute} 
                              disabled={executeCrewMutation.isPending}
                            >
                              {executeCrewMutation.isPending ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Exécution...
                                </>
                              ) : (
                                <>
                                  <Play className="mr-2 h-4 w-4" />
                                  Exécuter
                                </>
                              )}
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="chat" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessagesSquare className="h-5 w-5" />
                Discussion avec vos équipes IA
              </CardTitle>
              <CardDescription>
                Sélectionnez une équipe pour démarrer une conversation
              </CardDescription>
            </CardHeader>
            <CardContent>
              {crewsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : crews.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Aucune équipe IA disponible</p>
                  <p className="text-sm">Contactez votre administrateur pour configurer des équipes</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {crews.map((crew) => (
                    <Card 
                      key={crew.id} 
                      className="cursor-pointer hover:shadow-md hover:border-primary/50 transition-all"
                      onClick={() => {
                        setSelectedCrew(crew);
                        setIsChatDialogOpen(true);
                      }}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="p-2 bg-primary/10 rounded-lg">
                            <Users className="h-5 w-5 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium truncate">{crew.nom_crew}</h3>
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {crew.description || "Cliquez pour démarrer une conversation"}
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                              <Badge variant="outline" className="text-xs">{crew.process}</Badge>
                              {crew.use_memory && (
                                <Badge variant="secondary" className="text-xs">Mémoire</Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Historique des exécutions</CardTitle>
              <CardDescription>Consultez les résultats de vos exécutions précédentes</CardDescription>
            </CardHeader>
            <CardContent>
              {executionsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : executions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Aucune exécution enregistrée
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Crew</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Durée</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="w-[80px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {executions.map((execution) => (
                      <TableRow key={execution.id}>
                        <TableCell className="font-medium">
                          {execution.crews_crewai?.nom_crew || "Crew supprimé"}
                        </TableCell>
                        <TableCell>{getStatusBadge(execution.status)}</TableCell>
                        <TableCell>
                          {execution.duration_ms 
                            ? `${(execution.duration_ms / 1000).toFixed(1)}s`
                            : "-"
                          }
                        </TableCell>
                        <TableCell>
                          {format(new Date(execution.created_at), "dd MMM yyyy HH:mm", { locale: fr })}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedExecution(execution);
                              setIsViewDialogOpen(true);
                            }}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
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

      {/* View Execution Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Résultat de l'exécution</DialogTitle>
          </DialogHeader>
          {selectedExecution && (
            <ScrollArea className="h-[60vh]">
              <div className="space-y-4 pr-4">
                <div className="flex items-center gap-4">
                  {getStatusBadge(selectedExecution.status)}
                  {selectedExecution.duration_ms && (
                    <span className="text-sm text-muted-foreground">
                      Durée: {(selectedExecution.duration_ms / 1000).toFixed(1)}s
                    </span>
                  )}
                </div>

                {selectedExecution.error_message && (
                  <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
                    <p className="font-medium text-destructive">Erreur</p>
                    <p className="text-sm mt-1">{selectedExecution.error_message}</p>
                  </div>
                )}

                <div>
                  <Label className="text-sm font-medium">Entrées</Label>
                  <pre className="mt-2 p-4 bg-muted rounded-lg text-sm overflow-x-auto">
                    {JSON.stringify(selectedExecution.inputs, null, 2)}
                  </pre>
                </div>

                {selectedExecution.outputs && (
                  <div>
                    <Label className="text-sm font-medium">Résultat</Label>
                    <div className="mt-2 p-4 bg-muted rounded-lg">
                      {typeof selectedExecution.outputs === "string" ? (
                        <p className="whitespace-pre-wrap">{selectedExecution.outputs}</p>
                      ) : (
                        <pre className="text-sm overflow-x-auto">
                          {JSON.stringify(selectedExecution.outputs, null, 2)}
                        </pre>
                      )}
                    </div>
                  </div>
                )}

                {selectedExecution.logs && Array.isArray(selectedExecution.logs) && selectedExecution.logs.length > 0 && (
                  <div>
                    <Label className="text-sm font-medium">Logs</Label>
                    <div className="mt-2 p-4 bg-muted rounded-lg space-y-2">
                      {selectedExecution.logs.map((log, index) => (
                        <div key={index} className="text-sm font-mono">
                          {typeof log === "string" ? log : JSON.stringify(log)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>
      {/* Team Chat Dialog */}
      <ClientTeamChatDialog
        open={isChatDialogOpen}
        onOpenChange={setIsChatDialogOpen}
        crew={selectedCrew}
        clientId={clientUser?.client_id || ""}
      />

      {/* Team Monitoring Dialog */}
      {monitoringCrew && (
        <ClientTeamMonitor
          crewDeploymentId={monitoringCrew.id}
          crewName={monitoringCrew.name}
          open={!!monitoringCrew}
          onOpenChange={(open) => !open && setMonitoringCrew(null)}
        />
      )}
    </div>
  );
}
