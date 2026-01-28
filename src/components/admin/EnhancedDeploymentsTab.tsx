import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DeployedEntityEditor } from "./DeployedEntityEditor";
import { DeploymentSubAgentsPanel } from "./DeploymentSubAgentsPanel";
import { AgentUnifiedEditor } from "./agent-editor/AgentUnifiedEditor";
import { TeamMonitoringDialog } from "./team-monitoring/TeamMonitoringDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import {
  Bot,
  Users,
  ChevronDown,
  Sparkles,
  Building2,
  Wrench,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
  Pause,
  Play,
  Trash2,
  Settings,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function EnhancedDeploymentsTab() {
  const queryClient = useQueryClient();
  const [expandedDeployment, setExpandedDeployment] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(["internal"])); // Internal open by default
  const [editingEntity, setEditingEntity] = useState<{
    type: "agent" | "crew";
    id: string;
    name: string;
  } | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{
    type: "agent" | "crew";
    id: string;
    name: string;
  } | null>(null);
  const [unifiedEditorDeploymentId, setUnifiedEditorDeploymentId] = useState<string | null>(null);
  const [monitoringCrew, setMonitoringCrew] = useState<{
    id: string;
    name: string;
    sourceCrewId: string;
  } | null>(null);

  const toggleGroupExpanded = (groupKey: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) {
        next.delete(groupKey);
      } else {
        next.add(groupKey);
      }
      return next;
    });
  };

  // Toggle pause mutation for agents
  const toggleAgentPauseMutation = useMutation({
    mutationFn: async ({ id, currentStatus }: { id: string; currentStatus: string }) => {
      const newStatus = currentStatus === "paused" ? "active" : "paused";
      const { error } = await supabase
        .from("agent_deployments")
        .update({ status: newStatus })
        .eq("id", id);
      if (error) throw error;
      return newStatus;
    },
    onSuccess: (newStatus) => {
      queryClient.invalidateQueries({ queryKey: ["enhanced-agent-deployments"] });
      toast.success(newStatus === "paused" ? "Agent mis en pause" : "Agent réactivé");
    },
    onError: () => {
      toast.error("Erreur lors de la mise à jour du statut");
    },
  });

  // Toggle pause mutation for crews
  const toggleCrewPauseMutation = useMutation({
    mutationFn: async ({ id, currentStatus }: { id: string; currentStatus: string }) => {
      const newStatus = currentStatus === "paused" ? "active" : "paused";
      const { error } = await supabase
        .from("crew_deployments")
        .update({ status: newStatus })
        .eq("id", id);
      if (error) throw error;
      return newStatus;
    },
    onSuccess: (newStatus) => {
      queryClient.invalidateQueries({ queryKey: ["enhanced-crew-deployments"] });
      toast.success(newStatus === "paused" ? "Équipe mise en pause" : "Équipe réactivée");
    },
    onError: () => {
      toast.error("Erreur lors de la mise à jour du statut");
    },
  });

  // Delete agent deployment mutation
  const deleteAgentMutation = useMutation({
    mutationFn: async (id: string) => {
      // Get the agent deployment to check for crew association
      const { data: agentDeployment } = await supabase
        .from("agent_deployments")
        .select("crew_deployment_id")
        .eq("id", id)
        .single();
      
      const crewDeploymentId = agentDeployment?.crew_deployment_id;
      
      // First delete sub-agents
      await supabase.from("deployment_sub_agents").delete().eq("deployment_id", id);
      // Then delete the agent deployment
      const { error } = await supabase.from("agent_deployments").delete().eq("id", id);
      if (error) throw error;
      
      // Check if the crew has no more agents and should be deleted
      if (crewDeploymentId) {
        const { data: remainingAgents } = await supabase
          .from("agent_deployments")
          .select("id")
          .eq("crew_deployment_id", crewDeploymentId);
        
        if (!remainingAgents || remainingAgents.length === 0) {
          // Delete orphan crew deployment
          await supabase.from("crew_deployments").delete().eq("id", crewDeploymentId);
          return { deletedCrew: true };
        }
      }
      return { deletedCrew: false };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["enhanced-agent-deployments"] });
      if (result?.deletedCrew) {
        queryClient.invalidateQueries({ queryKey: ["enhanced-crew-deployments"] });
        toast.success("Déploiement et équipe orpheline supprimés");
      } else {
        toast.success("Déploiement supprimé");
      }
      setDeleteDialog(null);
    },
    onError: () => {
      toast.error("Erreur lors de la suppression");
    },
  });

  // Delete crew deployment mutation
  const deleteCrewMutation = useMutation({
    mutationFn: async (id: string) => {
      // First delete associated agent deployments
      const { data: agentDeps } = await supabase
        .from("agent_deployments")
        .select("id")
        .eq("crew_deployment_id", id);
      
      if (agentDeps && agentDeps.length > 0) {
        const agentIds = agentDeps.map(a => a.id);
        await supabase.from("deployment_sub_agents").delete().in("deployment_id", agentIds);
        await supabase.from("agent_deployments").delete().eq("crew_deployment_id", id);
      }
      
      // Then delete the crew deployment
      const { error } = await supabase.from("crew_deployments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enhanced-crew-deployments"] });
      queryClient.invalidateQueries({ queryKey: ["enhanced-agent-deployments"] });
      toast.success("Équipe et agents associés supprimés");
      setDeleteDialog(null);
    },
    onError: () => {
      toast.error("Erreur lors de la suppression");
    },
  });

  // Fetch agent deployments with sub-agent count
  const { data: agentDeployments = [], isLoading: loadingAgents } = useQuery({
    queryKey: ["enhanced-agent-deployments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_deployments")
        .select(`
          *,
          clients(nom_entreprise),
          agents:source_agent_id(nom, agent_type)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Get sub-agent counts
      const deploymentIds = data?.map((d) => d.id) || [];
      if (deploymentIds.length > 0) {
        const { data: counts } = await supabase
          .from("deployment_sub_agents")
          .select("deployment_id")
          .in("deployment_id", deploymentIds)
          .eq("is_active", true);

        const countMap: Record<string, number> = {};
        counts?.forEach((c) => {
          countMap[c.deployment_id] = (countMap[c.deployment_id] || 0) + 1;
        });

        return (data || []).map((d) => ({
          ...d,
          sub_agent_count: countMap[d.id] || 0,
        }));
      }

      return data || [];
    },
  });

  // Fetch crew deployments
  const { data: crewDeployments = [], isLoading: loadingCrews } = useQuery({
    queryKey: ["enhanced-crew-deployments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crew_deployments")
        .select(`
          *,
          clients(nom_entreprise),
          crews:source_crew_id(nom)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
  });

  const getStatusBadge = (status: string | null, killswitch: boolean | null) => {
    if (killswitch) {
      return <Badge variant="destructive" className="gap-1"><AlertTriangle className="w-3 h-3" />Killswitch</Badge>;
    }
    switch (status) {
      case "active":
      case "deployed":
        return <Badge variant="default" className="gap-1 bg-green-600"><CheckCircle className="w-3 h-3" />Actif</Badge>;
      case "paused":
        return <Badge variant="secondary" className="gap-1 bg-amber-500 text-white"><Pause className="w-3 h-3" />Pause</Badge>;
      case "pending":
        return <Badge variant="secondary" className="gap-1"><Loader2 className="w-3 h-3 animate-spin" />En attente</Badge>;
      case "error":
        return <Badge variant="destructive" className="gap-1"><XCircle className="w-3 h-3" />Erreur</Badge>;
      default:
        return <Badge variant="outline">{status || "Inconnu"}</Badge>;
    }
  };

  const isLoading = loadingAgents || loadingCrews;

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Bot className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{agentDeployments.length}</p>
                <p className="text-sm text-muted-foreground">Agents déployés</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <Users className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{crewDeployments.length}</p>
                <p className="text-sm text-muted-foreground">Équipes déployées</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Wrench className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {agentDeployments.reduce((sum: number, d: any) => sum + (d.sub_agent_count || 0), 0)}
                </p>
                <p className="text-sm text-muted-foreground">Sous-agents actifs</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Deployments Tabs */}
      <Tabs defaultValue="agents">
        <TabsList>
          <TabsTrigger value="agents" className="gap-2">
            <Bot className="w-4 h-4" />
            Agents ({agentDeployments.length})
          </TabsTrigger>
          <TabsTrigger value="crews" className="gap-2">
            <Users className="w-4 h-4" />
            Équipes ({crewDeployments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="agents" className="mt-4">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : agentDeployments.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Bot className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Aucun agent déployé</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Group agents by client */}
              {(() => {
                // Build groups by client
                const groupedByClient: Record<string, { clientName: string; clientId: string | null; deployments: any[] }> = {};
                
                agentDeployments.forEach((deployment: any) => {
                  const client = Array.isArray(deployment.clients) ? deployment.clients[0] : deployment.clients;
                  const clientId = deployment.client_id || "internal";
                  const clientName = client?.nom_entreprise || "IA Partners (Interne)";
                  
                  if (!groupedByClient[clientId]) {
                    groupedByClient[clientId] = {
                      clientName,
                      clientId: deployment.client_id,
                      deployments: [],
                    };
                  }
                  groupedByClient[clientId].deployments.push(deployment);
                });
                
                // Sort: Internal first, then alphabetically
                const sortedGroups = Object.entries(groupedByClient).sort(([keyA], [keyB]) => {
                  if (keyA === "internal") return -1;
                  if (keyB === "internal") return 1;
                  return groupedByClient[keyA].clientName.localeCompare(groupedByClient[keyB].clientName);
                });
                
                return sortedGroups.map(([groupKey, group]) => {
                  const isGroupExpanded = expandedGroups.has(groupKey);
                  
                  return (
                    <Collapsible
                      key={groupKey}
                      open={isGroupExpanded}
                      onOpenChange={() => toggleGroupExpanded(groupKey)}
                    >
                      {/* Client Header - Collapsible Trigger */}
                      <CollapsibleTrigger asChild>
                        <div className={cn(
                          "flex items-center gap-3 px-4 py-3 rounded-lg cursor-pointer transition-colors",
                          "hover:bg-muted/50 border",
                          isGroupExpanded ? "bg-muted/30 border-primary/30" : "bg-card border-border"
                        )}>
                          <div className={cn(
                            "p-2 rounded-lg",
                            groupKey === "internal" ? "bg-primary/10" : "bg-blue-500/10"
                          )}>
                            <Building2 className={cn(
                              "w-5 h-5",
                              groupKey === "internal" ? "text-primary" : "text-blue-600"
                            )} />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-lg">{group.clientName}</h3>
                            <p className="text-sm text-muted-foreground">
                              {group.deployments.length} agent{group.deployments.length > 1 ? "s" : ""} déployé{group.deployments.length > 1 ? "s" : ""}
                            </p>
                          </div>
                          <Badge variant={groupKey === "internal" ? "default" : "secondary"}>
                            {groupKey === "internal" ? "Usage interne" : "Client"}
                          </Badge>
                          <ChevronDown className={cn(
                            "w-5 h-5 text-muted-foreground transition-transform duration-200",
                            isGroupExpanded && "rotate-180"
                          )} />
                        </div>
                      </CollapsibleTrigger>
                      
                      {/* Agents in this group */}
                      <CollapsibleContent>
                        <div className="space-y-2 pl-4 border-l-2 border-muted ml-5 mt-3">
                          {group.deployments.map((deployment: any) => {
                            const agent = Array.isArray(deployment.agents) ? deployment.agents[0] : deployment.agents;
                            const isExpanded = expandedDeployment === deployment.id;

                            return (
                              <Collapsible
                                key={deployment.id}
                                open={isExpanded}
                                onOpenChange={() => setExpandedDeployment(isExpanded ? null : deployment.id)}
                              >
                                <Card className="overflow-hidden">
                                  <CollapsibleTrigger asChild>
                                    <CardHeader className="cursor-pointer hover:bg-muted/30 transition-colors py-3">
                                      <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                          <div className="p-2 rounded-lg bg-primary/10">
                                            <Bot className="w-4 h-4 text-primary" />
                                          </div>
                                          <div>
                                            <CardTitle className="text-base flex items-center gap-2">
                                              {deployment.prenom && <span>{deployment.prenom}</span>}
                                              {deployment.nom}
                                              {agent?.agent_type === "orchestrator" && (
                                                <Badge variant="outline" className="text-xs">Orchestrateur</Badge>
                                              )}
                                            </CardTitle>
                                            <div className="flex items-center gap-2 mt-1">
                                              <Badge variant="outline" className="text-xs gap-1">
                                                <Wrench className="w-3 h-3" />
                                                {deployment.sub_agent_count || 0} sous-agents
                                              </Badge>
                                              {deployment.vision_enabled && (
                                                <Badge variant="secondary" className="text-xs">👁️ Vision</Badge>
                                              )}
                                              {deployment.image_generation_enabled && (
                                                <Badge variant="secondary" className="text-xs">🎨 Image</Badge>
                                              )}
                                            </div>
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          {getStatusBadge(deployment.status, deployment.killswitch_activated)}
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              toggleAgentPauseMutation.mutate({
                                                id: deployment.id,
                                                currentStatus: deployment.status || "active",
                                              });
                                            }}
                                            disabled={toggleAgentPauseMutation.isPending}
                                            title={deployment.status === "paused" ? "Réactiver" : "Mettre en pause"}
                                          >
                                            {deployment.status === "paused" ? (
                                              <Play className="w-4 h-4 text-green-600" />
                                            ) : (
                                              <Pause className="w-4 h-4 text-amber-500" />
                                            )}
                                          </Button>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setUnifiedEditorDeploymentId(deployment.id);
                                            }}
                                            title="Éditeur unifié"
                                          >
                                            <Settings className="w-4 h-4 text-blue-500" />
                                          </Button>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setEditingEntity({
                                                type: "agent",
                                                id: deployment.id,
                                                name: deployment.nom,
                                              });
                                            }}
                                            title="Modifier avec l'IA"
                                          >
                                            <Sparkles className="w-4 h-4 text-amber-500" />
                                          </Button>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-destructive hover:text-destructive"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setDeleteDialog({
                                                type: "agent",
                                                id: deployment.id,
                                                name: deployment.nom,
                                              });
                                            }}
                                            title="Supprimer"
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </Button>
                                          <ChevronDown className={cn(
                                            "w-5 h-5 transition-transform",
                                            isExpanded && "rotate-180"
                                          )} />
                                        </div>
                                      </div>
                                    </CardHeader>
                                  </CollapsibleTrigger>
                                  <CollapsibleContent>
                                    <CardContent className="pt-0 border-t">
                                      <DeploymentSubAgentsPanel
                                        deploymentId={deployment.id}
                                        deploymentName={deployment.nom}
                                      />
                                    </CardContent>
                                  </CollapsibleContent>
                                </Card>
                              </Collapsible>
                            );
                          })}
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  );
                });
              })()}
            </div>
          )}
        </TabsContent>

        <TabsContent value="crews" className="mt-4">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : crewDeployments.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Aucune équipe déployée</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Équipe</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Déployé le</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {crewDeployments.map((deployment: any) => {
                  const client = Array.isArray(deployment.clients) ? deployment.clients[0] : deployment.clients;
                  const crew = Array.isArray(deployment.crews) ? deployment.crews[0] : deployment.crews;

                  return (
                    <TableRow key={deployment.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-purple-600" />
                          <span className="font-medium">{deployment.nom}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {client?.nom_entreprise || <span className="text-muted-foreground">Interne</span>}
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(deployment.status, deployment.killswitch_activated)}
                      </TableCell>
                      <TableCell>
                        {deployment.deployed_at && format(new Date(deployment.deployed_at), "Pp", { locale: fr })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => toggleCrewPauseMutation.mutate({
                              id: deployment.id,
                              currentStatus: deployment.status || "active",
                            })}
                            disabled={toggleCrewPauseMutation.isPending}
                            title={deployment.status === "paused" ? "Réactiver" : "Mettre en pause"}
                          >
                            {deployment.status === "paused" ? (
                              <Play className="w-4 h-4 text-green-600" />
                            ) : (
                              <Pause className="w-4 h-4 text-amber-500" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setMonitoringCrew({
                              id: deployment.id,
                              name: deployment.nom,
                              sourceCrewId: deployment.source_crew_id,
                            })}
                            title="Monitoring en direct"
                          >
                            <Activity className="w-4 h-4 text-green-500" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setEditingEntity({
                              type: "crew",
                              id: deployment.id,
                              name: deployment.nom,
                            })}
                            title="Modifier avec l'IA"
                          >
                            <Sparkles className="w-4 h-4 text-amber-500" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => setDeleteDialog({
                              type: "crew",
                              id: deployment.id,
                              name: deployment.nom,
                            })}
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </TabsContent>
      </Tabs>

      {/* AI Editor Dialog */}
      {editingEntity && (
        <DeployedEntityEditor
          open={!!editingEntity}
          onOpenChange={() => setEditingEntity(null)}
          entityType={editingEntity.type}
          entityId={editingEntity.id}
          entityName={editingEntity.name}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["enhanced-agent-deployments"] });
            queryClient.invalidateQueries({ queryKey: ["enhanced-crew-deployments"] });
            setEditingEntity(null);
          }}
        />
      )}

      {/* Agent Unified Editor Dialog for deployments */}
      <AgentUnifiedEditor
        open={!!unifiedEditorDeploymentId}
        onOpenChange={() => setUnifiedEditorDeploymentId(null)}
        deploymentId={unifiedEditorDeploymentId}
        onSave={() => {
          queryClient.invalidateQueries({ queryKey: ["enhanced-agent-deployments"] });
          setUnifiedEditorDeploymentId(null);
        }}
      />

      {/* Team Live Monitoring Dialog */}
      {monitoringCrew && (
        <TeamMonitoringDialog
          crewId={monitoringCrew.sourceCrewId}
          crewName={monitoringCrew.name}
          open={!!monitoringCrew}
          onOpenChange={(open) => !open && setMonitoringCrew(null)}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteDialog} onOpenChange={() => setDeleteDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer le déploiement ?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteDialog?.type === "crew" ? (
                <>
                  Cette action supprimera l'équipe <strong>{deleteDialog?.name}</strong> ainsi que tous les agents déployés associés.
                  Cette action est irréversible.
                </>
              ) : (
                <>
                  Cette action supprimera l'agent <strong>{deleteDialog?.name}</strong> et ses sous-agents associés.
                  Cette action est irréversible.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteDialog?.type === "agent") {
                  deleteAgentMutation.mutate(deleteDialog.id);
                } else if (deleteDialog?.type === "crew") {
                  deleteCrewMutation.mutate(deleteDialog.id);
                }
              }}
              disabled={deleteAgentMutation.isPending || deleteCrewMutation.isPending}
            >
              {(deleteAgentMutation.isPending || deleteCrewMutation.isPending) && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
