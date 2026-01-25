import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Bot,
  Users,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Server,
  Cloud,
  Upload,
  RotateCcw,
  Trash2,
  Activity,
  Power,
  PowerOff,
  Eye,
  AlertTriangle,
  Zap,
  RefreshCw,
  Building2,
  Timer,
  TrendingUp,
  Palette,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MultimodalCapabilitiesBadge, type MultimodalCapabilities } from "./MultimodalCapabilitiesBadge";

interface AgentDeployment {
  id: string;
  nom: string;
  source_agent_id: string;
  client_id: string;
  status: string | null;
  sync_status: string | null;
  sync_error: string | null;
  deployment_target: string | null;
  auth_type: string | null;
  endpoint_url: string | null;
  deployed_at: string | null;
  last_sync_at: string | null;
  actif: boolean | null;
  killswitch_activated: boolean | null;
  created_at: string | null;
  // Multimodal capabilities
  vision_enabled: boolean | null;
  vision_model: string | null;
  image_generation_enabled: boolean | null;
  comfyui_workflows: string[] | null;
  modalities: string[] | null;
  // Memory and learning
  use_memory: boolean | null;
  memory_type: string | null;
  learning_enabled: boolean | null;
  clients?: {
    nom_entreprise: string;
    crewai_endpoint?: string | null;
  };
  agents?: {
    nom: string;
    vision_enabled?: boolean | null;
    image_generation_enabled?: boolean | null;
    use_memory?: boolean | null;
    learning_enabled?: boolean | null;
  };
}

interface CrewDeployment {
  id: string;
  nom: string;
  source_crew_id: string | null;
  client_id: string;
  status: string | null;
  deployed_at: string | null;
  actif: boolean | null;
  process: string | null;
  created_at: string | null;
  clients?: {
    nom_entreprise: string;
  };
}

interface OperationStats {
  running: number;
  pending: number;
  completed_today: number;
  error_today: number;
}

export function DeploymentsDashboard() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"all" | "agents" | "crews">("all");
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch agent deployments with multimodal fields
  const { data: agentDeployments = [], isLoading: loadingAgents } = useQuery({
    queryKey: ["dashboard-agent-deployments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_deployments")
        .select(`
          *,
          clients(nom_entreprise, crewai_endpoint),
          agents:source_agent_id(nom, vision_enabled, image_generation_enabled, use_memory, learning_enabled)
        `)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as AgentDeployment[];
    },
    refetchInterval: 30000, // Refresh every 30s
  });

  // Fetch crew deployments
  const { data: crewDeployments = [], isLoading: loadingCrews } = useQuery({
    queryKey: ["dashboard-crew-deployments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crew_deployments")
        .select("*, clients(nom_entreprise)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as CrewDeployment[];
    },
    refetchInterval: 30000,
  });

  // Fetch operation stats
  const { data: operationStats } = useQuery({
    queryKey: ["dashboard-operation-stats"],
    queryFn: async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const [running, pending, completedToday, errorToday] = await Promise.all([
        supabase.from("agent_operations").select("id", { count: "exact" }).eq("status", "running"),
        supabase.from("agent_operations").select("id", { count: "exact" }).eq("status", "pending"),
        supabase.from("agent_operations").select("id", { count: "exact" }).eq("status", "completed").gte("created_at", today.toISOString()),
        supabase.from("agent_operations").select("id", { count: "exact" }).eq("status", "error").gte("created_at", today.toISOString()),
      ]);

      return {
        running: running.count || 0,
        pending: pending.count || 0,
        completed_today: completedToday.count || 0,
        error_today: errorToday.count || 0,
      } as OperationStats;
    },
    refetchInterval: 10000, // Refresh every 10s for live status
  });

  // Toggle agent deployment active status
  const toggleAgentMutation = useMutation({
    mutationFn: async ({ id, actif }: { id: string; actif: boolean }) => {
      const { error } = await supabase
        .from("agent_deployments")
        .update({ actif, killswitch_activated: !actif, killswitch_activated_at: !actif ? new Date().toISOString() : null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-agent-deployments"] });
      toast.success("Statut mis à jour");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Toggle crew deployment active status
  const toggleCrewMutation = useMutation({
    mutationFn: async ({ id, actif }: { id: string; actif: boolean }) => {
      const { error } = await supabase
        .from("crew_deployments")
        .update({ actif })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-crew-deployments"] });
      toast.success("Statut mis à jour");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Delete agent deployment
  const deleteAgentMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agent_deployments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-agent-deployments"] });
      toast.success("Déploiement supprimé");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Delete crew deployment
  const deleteCrewMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("crew_deployments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-crew-deployments"] });
      toast.success("Déploiement supprimé");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Resync agent
  const resyncAgentMutation = useMutation({
    mutationFn: async (deploy: AgentDeployment) => {
      await supabase.from("agent_deployments").update({ 
        status: "syncing",
        sync_status: "syncing",
        last_sync_at: new Date().toISOString()
      }).eq("id", deploy.id);
      
      const { data: result, error: invokeError } = await supabase.functions.invoke("crewai-sync-config", {
        body: {
          deploymentId: deploy.id,
          agentId: deploy.source_agent_id,
          clientId: deploy.client_id,
          target: deploy.deployment_target,
          resync: true,
        },
      });

      if (invokeError) throw new Error(invokeError.message);

      await supabase.from("agent_deployments").update({ 
        status: "deployed",
        sync_status: "success",
        deployed_at: new Date().toISOString(),
        sync_error: null
      }).eq("id", deploy.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-agent-deployments"] });
      toast.success("Re-synchronisation réussie");
    },
    onError: async (error: Error, deploy) => {
      await supabase.from("agent_deployments").update({ 
        status: "error",
        sync_status: "error",
        sync_error: error.message
      }).eq("id", deploy.id);
      queryClient.invalidateQueries({ queryKey: ["dashboard-agent-deployments"] });
      toast.error(error.message);
    },
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["dashboard-agent-deployments"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard-crew-deployments"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard-operation-stats"] }),
    ]);
    setIsRefreshing(false);
  };

  // Calculate stats
  const totalAgentDeployments = agentDeployments.length;
  const activeAgentDeployments = agentDeployments.filter(d => d.actif && d.status === "deployed").length;
  const totalCrewDeployments = crewDeployments.length;
  const activeCrewDeployments = crewDeployments.filter(d => d.actif).length;
  const errorDeployments = agentDeployments.filter(d => d.status === "error" || d.sync_error).length;

  const getStatusBadge = (status: string | null, syncError: string | null, killswitch: boolean | null) => {
    if (killswitch) {
      return (
        <Badge variant="destructive" className="gap-1">
          <PowerOff className="w-3 h-3" />
          Arrêté
        </Badge>
      );
    }
    if (syncError || status === "error") {
      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              <Badge variant="destructive" className="gap-1">
                <XCircle className="w-3 h-3" />
                Erreur
              </Badge>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <p className="text-xs">{syncError || "Erreur de synchronisation"}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }
    switch (status) {
      case "deployed":
        return (
          <Badge className="gap-1 bg-green-500 hover:bg-green-600">
            <CheckCircle2 className="w-3 h-3" />
            Actif
          </Badge>
        );
      case "internal":
        return (
          <Badge className="gap-1 bg-primary hover:bg-primary/90">
            <Building2 className="w-3 h-3" />
            Interne
          </Badge>
        );
      case "syncing":
        return (
          <Badge variant="secondary" className="gap-1">
            <Loader2 className="w-3 h-3 animate-spin" />
            Sync...
          </Badge>
        );
      case "pending":
        return (
          <Badge variant="outline" className="gap-1">
            <Clock className="w-3 h-3" />
            En attente
          </Badge>
        );
      case "active":
        return (
          <Badge className="gap-1 bg-green-500 hover:bg-green-600">
            <CheckCircle2 className="w-3 h-3" />
            Actif
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="gap-1 text-muted-foreground">
            <Clock className="w-3 h-3" />
            Non déployé
          </Badge>
        );
    }
  };

  const isLoading = loadingAgents || loadingCrews;

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Agents déployés</CardTitle>
            <Bot className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeAgentDeployments}</div>
            <p className="text-xs text-muted-foreground">
              sur {totalAgentDeployments} total
            </p>
            <Progress 
              value={totalAgentDeployments > 0 ? (activeAgentDeployments / totalAgentDeployments) * 100 : 0} 
              className="mt-2 h-1"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Équipes déployées</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeCrewDeployments}</div>
            <p className="text-xs text-muted-foreground">
              sur {totalCrewDeployments} total
            </p>
            <Progress 
              value={totalCrewDeployments > 0 ? (activeCrewDeployments / totalCrewDeployments) * 100 : 0} 
              className="mt-2 h-1"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Opérations en cours</CardTitle>
            <Activity className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold flex items-center gap-2">
              {operationStats?.running || 0}
              {(operationStats?.running || 0) > 0 && (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              +{operationStats?.pending || 0} en attente
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Complétées (24h)</CardTitle>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{operationStats?.completed_today || 0}</div>
            <p className="text-xs text-muted-foreground">
              opérations réussies
            </p>
          </CardContent>
        </Card>

        <Card className={cn(errorDeployments > 0 && "border-destructive")}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Alertes</CardTitle>
            <AlertTriangle className={cn("w-4 h-4", errorDeployments > 0 ? "text-destructive" : "text-muted-foreground")} />
          </CardHeader>
          <CardContent>
            <div className={cn("text-2xl font-bold", errorDeployments > 0 && "text-destructive")}>
              {errorDeployments + (operationStats?.error_today || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              {errorDeployments} déploiements, {operationStats?.error_today || 0} opérations
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Deployments Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-primary" />
                Déploiements actifs
              </CardTitle>
              <CardDescription>
                Gérez vos agents et équipes déployés en temps réel
              </CardDescription>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleRefresh}
              disabled={isRefreshing}
            >
              <RefreshCw className={cn("w-4 h-4 mr-2", isRefreshing && "animate-spin")} />
              Actualiser
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
            <TabsList className="mb-4">
              <TabsTrigger value="all" className="gap-2">
                Tout
                <Badge variant="secondary" className="ml-1">
                  {totalAgentDeployments + totalCrewDeployments}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="agents" className="gap-2">
                <Bot className="w-4 h-4" />
                Agents
                <Badge variant="secondary" className="ml-1">{totalAgentDeployments}</Badge>
              </TabsTrigger>
              <TabsTrigger value="crews" className="gap-2">
                <Users className="w-4 h-4" />
                Équipes
                <Badge variant="secondary" className="ml-1">{totalCrewDeployments}</Badge>
              </TabsTrigger>
            </TabsList>

            {isLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <TabsContent value="all" className="space-y-4">
                  {/* Agents Section */}
                  {agentDeployments.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                        <Bot className="w-4 h-4" />
                        Agents ({agentDeployments.length})
                      </h4>
                      <ScrollArea className="h-[250px]">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Agent</TableHead>
                              <TableHead>Capacités</TableHead>
                              <TableHead>Client</TableHead>
                              <TableHead>Cible</TableHead>
                              <TableHead>Statut</TableHead>
                              <TableHead>Dernière sync</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {agentDeployments.map((deploy) => (
                              <TableRow key={deploy.id} className={cn(!deploy.actif && "opacity-60")}>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <Bot className="w-4 h-4 text-primary" />
                                    <span className="font-medium">{deploy.nom || deploy.agents?.nom || "-"}</span>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <MultimodalCapabilitiesBadge
                                    capabilities={{
                                      vision_enabled: deploy.vision_enabled ?? deploy.agents?.vision_enabled,
                                      vision_model: deploy.vision_model,
                                      image_generation_enabled: deploy.image_generation_enabled ?? deploy.agents?.image_generation_enabled,
                                      comfyui_workflows: deploy.comfyui_workflows,
                                      modalities: deploy.modalities,
                                      use_memory: deploy.use_memory ?? deploy.agents?.use_memory,
                                      memory_type: deploy.memory_type,
                                      learning_enabled: deploy.learning_enabled ?? deploy.agents?.learning_enabled,
                                    }}
                                    size="sm"
                                  />
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <Building2 className="w-3 h-3 text-muted-foreground" />
                                    {deploy.clients?.nom_entreprise || "-"}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline" className="text-xs">
                                    {deploy.deployment_target === "serveur_client" ? (
                                      <><Server className="w-3 h-3 mr-1" />Client</>
                                    ) : (
                                      <><Cloud className="w-3 h-3 mr-1" />Central</>
                                    )}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  {getStatusBadge(deploy.status, deploy.sync_error, deploy.killswitch_activated)}
                                </TableCell>
                                <TableCell>
                                  <span className="text-xs text-muted-foreground">
                                    {deploy.last_sync_at 
                                      ? formatDistanceToNow(new Date(deploy.last_sync_at), { addSuffix: true, locale: fr })
                                      : "-"
                                    }
                                  </span>
                                </TableCell>
                                <TableCell className="text-right">
                                  <div className="flex justify-end gap-1">
                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={() => toggleAgentMutation.mutate({ id: deploy.id, actif: !deploy.actif })}
                                          >
                                            {deploy.actif ? (
                                              <PowerOff className="w-4 h-4 text-destructive" />
                                            ) : (
                                              <Power className="w-4 h-4 text-green-600" />
                                            )}
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                          {deploy.actif ? "Désactiver" : "Activer"}
                                        </TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>

                                    {deploy.status === "deployed" && (
                                      <TooltipProvider>
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              className="h-8 w-8"
                                              onClick={() => resyncAgentMutation.mutate(deploy)}
                                              disabled={resyncAgentMutation.isPending}
                                            >
                                              <RotateCcw className={cn("w-4 h-4", resyncAgentMutation.isPending && "animate-spin")} />
                                            </Button>
                                          </TooltipTrigger>
                                          <TooltipContent>Re-synchroniser</TooltipContent>
                                        </Tooltip>
                                      </TooltipProvider>
                                    )}

                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-destructive hover:text-destructive"
                                            onClick={() => {
                                              if (confirm("Supprimer ce déploiement ?")) {
                                                deleteAgentMutation.mutate(deploy.id);
                                              }
                                            }}
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>Supprimer</TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </ScrollArea>
                    </div>
                  )}

                  {/* Crews Section */}
                  {crewDeployments.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        Équipes ({crewDeployments.length})
                      </h4>
                      <ScrollArea className="h-[250px]">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Équipe</TableHead>
                              <TableHead>Client</TableHead>
                              <TableHead>Process</TableHead>
                              <TableHead>Statut</TableHead>
                              <TableHead>Déployée le</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {crewDeployments.map((deploy) => (
                              <TableRow key={deploy.id} className={cn(!deploy.actif && "opacity-60")}>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <Users className="w-4 h-4 text-primary" />
                                    <span className="font-medium">{deploy.nom || "-"}</span>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <Building2 className="w-3 h-3 text-muted-foreground" />
                                    {deploy.clients?.nom_entreprise || "-"}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline" className="text-xs">
                                    {deploy.process === "sequential" ? "Séquentiel" : "Hiérarchique"}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  {deploy.actif ? (
                                    <Badge className="gap-1 bg-green-500 hover:bg-green-600">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Actif
                                    </Badge>
                                  ) : (
                                    <Badge variant="secondary" className="gap-1">
                                      <PowerOff className="w-3 h-3" />
                                      Inactif
                                    </Badge>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <span className="text-xs text-muted-foreground">
                                    {deploy.deployed_at 
                                      ? format(new Date(deploy.deployed_at), "dd/MM/yyyy HH:mm", { locale: fr })
                                      : deploy.created_at
                                        ? format(new Date(deploy.created_at), "dd/MM/yyyy", { locale: fr })
                                        : "-"
                                    }
                                  </span>
                                </TableCell>
                                <TableCell className="text-right">
                                  <div className="flex justify-end gap-1">
                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={() => toggleCrewMutation.mutate({ id: deploy.id, actif: !deploy.actif })}
                                          >
                                            {deploy.actif ? (
                                              <PowerOff className="w-4 h-4 text-destructive" />
                                            ) : (
                                              <Power className="w-4 h-4 text-green-600" />
                                            )}
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                          {deploy.actif ? "Désactiver" : "Activer"}
                                        </TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>

                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-destructive hover:text-destructive"
                                            onClick={() => {
                                              if (confirm("Supprimer ce déploiement ?")) {
                                                deleteCrewMutation.mutate(deploy.id);
                                              }
                                            }}
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>Supprimer</TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </ScrollArea>
                    </div>
                  )}

                  {agentDeployments.length === 0 && crewDeployments.length === 0 && (
                    <div className="text-center py-12 text-muted-foreground">
                      <Zap className="w-12 h-12 mx-auto mb-4 opacity-20" />
                      <p>Aucun déploiement actif</p>
                      <p className="text-sm mt-1">Utilisez le wizard de déploiement pour commencer</p>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="agents">
                  <ScrollArea className="h-[500px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Agent</TableHead>
                          <TableHead>Capacités</TableHead>
                          <TableHead>Client</TableHead>
                          <TableHead>Cible</TableHead>
                          <TableHead>Statut</TableHead>
                          <TableHead>Dernière sync</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {agentDeployments.map((deploy) => (
                          <TableRow key={deploy.id} className={cn(!deploy.actif && "opacity-60")}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Bot className="w-4 h-4 text-primary" />
                                <span className="font-medium">{deploy.nom || deploy.agents?.nom || "-"}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <MultimodalCapabilitiesBadge
                                capabilities={{
                                  vision_enabled: deploy.vision_enabled ?? deploy.agents?.vision_enabled,
                                  vision_model: deploy.vision_model,
                                  image_generation_enabled: deploy.image_generation_enabled ?? deploy.agents?.image_generation_enabled,
                                  comfyui_workflows: deploy.comfyui_workflows,
                                  modalities: deploy.modalities,
                                  use_memory: deploy.use_memory ?? deploy.agents?.use_memory,
                                  memory_type: deploy.memory_type,
                                  learning_enabled: deploy.learning_enabled ?? deploy.agents?.learning_enabled,
                                }}
                                size="sm"
                              />
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Building2 className="w-3 h-3 text-muted-foreground" />
                                {deploy.clients?.nom_entreprise || "-"}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">
                                {deploy.deployment_target === "serveur_client" ? (
                                  <><Server className="w-3 h-3 mr-1" />Client</>
                                ) : (
                                  <><Cloud className="w-3 h-3 mr-1" />Central</>
                                )}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {getStatusBadge(deploy.status, deploy.sync_error, deploy.killswitch_activated)}
                            </TableCell>
                            <TableCell>
                              <span className="text-xs text-muted-foreground">
                                {deploy.last_sync_at 
                                  ? formatDistanceToNow(new Date(deploy.last_sync_at), { addSuffix: true, locale: fr })
                                  : "-"
                                }
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={() => toggleAgentMutation.mutate({ id: deploy.id, actif: !deploy.actif })}
                                      >
                                        {deploy.actif ? (
                                          <PowerOff className="w-4 h-4 text-destructive" />
                                        ) : (
                                          <Power className="w-4 h-4 text-green-600" />
                                        )}
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      {deploy.actif ? "Désactiver" : "Activer"}
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>

                                {deploy.status === "deployed" && (
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-8 w-8"
                                          onClick={() => resyncAgentMutation.mutate(deploy)}
                                          disabled={resyncAgentMutation.isPending}
                                        >
                                          <RotateCcw className={cn("w-4 h-4", resyncAgentMutation.isPending && "animate-spin")} />
                                        </Button>
                                      </TooltipTrigger>
                                      <TooltipContent>Re-synchroniser</TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                )}

                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-destructive hover:text-destructive"
                                        onClick={() => {
                                          if (confirm("Supprimer ce déploiement ?")) {
                                            deleteAgentMutation.mutate(deploy.id);
                                          }
                                        }}
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>Supprimer</TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                        {agentDeployments.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                              Aucun agent déployé
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </TabsContent>

                <TabsContent value="crews">
                  <ScrollArea className="h-[500px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Équipe</TableHead>
                          <TableHead>Client</TableHead>
                          <TableHead>Process</TableHead>
                          <TableHead>Statut</TableHead>
                          <TableHead>Déployée le</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {crewDeployments.map((deploy) => (
                          <TableRow key={deploy.id} className={cn(!deploy.actif && "opacity-60")}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Users className="w-4 h-4 text-primary" />
                                <span className="font-medium">{deploy.nom || "-"}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Building2 className="w-3 h-3 text-muted-foreground" />
                                {deploy.clients?.nom_entreprise || "-"}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">
                                {deploy.process === "sequential" ? "Séquentiel" : "Hiérarchique"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {deploy.actif ? (
                                <Badge className="gap-1 bg-green-500 hover:bg-green-600">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Actif
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="gap-1">
                                  <PowerOff className="w-3 h-3" />
                                  Inactif
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <span className="text-xs text-muted-foreground">
                                {deploy.deployed_at 
                                  ? format(new Date(deploy.deployed_at), "dd/MM/yyyy HH:mm", { locale: fr })
                                  : deploy.created_at
                                    ? format(new Date(deploy.created_at), "dd/MM/yyyy", { locale: fr })
                                    : "-"
                                }
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={() => toggleCrewMutation.mutate({ id: deploy.id, actif: !deploy.actif })}
                                      >
                                        {deploy.actif ? (
                                          <PowerOff className="w-4 h-4 text-destructive" />
                                        ) : (
                                          <Power className="w-4 h-4 text-green-600" />
                                        )}
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      {deploy.actif ? "Désactiver" : "Activer"}
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>

                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-destructive hover:text-destructive"
                                        onClick={() => {
                                          if (confirm("Supprimer ce déploiement ?")) {
                                            deleteCrewMutation.mutate(deploy.id);
                                          }
                                        }}
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>Supprimer</TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                        {crewDeployments.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                              Aucune équipe déployée
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </TabsContent>
              </>
            )}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
