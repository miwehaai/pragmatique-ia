import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Activity, History, RotateCcw, Pause, Play, AlertTriangle,
  CheckCircle2, XCircle, Clock, Loader2, Eye, Trash2, Filter
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

interface Operation {
  id: string;
  operation_type: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  tool_name: string | null;
  model_used: string | null;
  tokens_used: number | null;
  error_message: string | null;
  input_data: Record<string, any> | null;
  output_data: Record<string, any> | null;
}

interface LiveActivityMonitorProps {
  agentId?: string;
  deploymentId?: string;
  clientId?: string;
  showHeader?: boolean;
}

const STATUS_CONFIG: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  pending: { icon: <Clock className="w-3 h-3" />, color: "text-amber-500 bg-amber-500/10", label: "En attente" },
  running: { icon: <Loader2 className="w-3 h-3 animate-spin" />, color: "text-blue-500 bg-blue-500/10", label: "En cours" },
  completed: { icon: <CheckCircle2 className="w-3 h-3" />, color: "text-green-500 bg-green-500/10", label: "Terminé" },
  failed: { icon: <XCircle className="w-3 h-3" />, color: "text-red-500 bg-red-500/10", label: "Échoué" },
  cancelled: { icon: <XCircle className="w-3 h-3" />, color: "text-muted-foreground bg-muted", label: "Annulé" },
  rolled_back: { icon: <RotateCcw className="w-3 h-3" />, color: "text-purple-500 bg-purple-500/10", label: "Annulé" },
};

const OPERATION_LABELS: Record<string, string> = {
  chat: "💬 Conversation",
  generation: "✨ Génération",
  image_generation: "🎨 Image",
  search: "🔍 Recherche",
  tool_call: "🔧 Outil",
  file_analysis: "📄 Analyse fichier",
  delegation: "👥 Délégation",
  reasoning: "🧠 Raisonnement",
  critique: "🔍 Auto-critique",
};

export function LiveActivityMonitor({
  agentId,
  deploymentId,
  clientId,
  showHeader = true,
}: LiveActivityMonitorProps) {
  const queryClient = useQueryClient();
  const [selectedOperation, setSelectedOperation] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string | null>(null);

  // Fetch recent operations
  const { data: operations = [], isLoading } = useQuery({
    queryKey: ["agent-operations", agentId, deploymentId, clientId],
    queryFn: async () => {
      let query = supabase
        .from("agent_operations")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(50);

      if (agentId) query = query.eq("agent_id", agentId);
      if (deploymentId) query = query.eq("deployment_id", deploymentId);
      if (clientId) query = query.eq("client_id", clientId);

      const { data, error } = await query;
      if (error) throw error;
      return data as Operation[];
    },
    refetchInterval: 5000, // Refresh every 5 seconds for live updates
  });

  // Cancel operation mutation
  const cancelMutation = useMutation({
    mutationFn: async (operationId: string) => {
      const { error } = await supabase
        .from("agent_operations")
        .update({ 
          status: "cancelled",
          completed_at: new Date().toISOString(),
          error_message: "Annulé par l'utilisateur",
        })
        .eq("id", operationId)
        .eq("status", "running");
      
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Opération annulée");
      queryClient.invalidateQueries({ queryKey: ["agent-operations"] });
    },
    onError: () => {
      toast.error("Impossible d'annuler l'opération");
    },
  });

  // Rollback mutation (mark operation as rolled back and log)
  const rollbackMutation = useMutation({
    mutationFn: async (operationId: string) => {
      // Update the operation status
      const { error } = await supabase
        .from("agent_operations")
        .update({ 
          status: "rolled_back",
          output_data: {
            ...(operations.find(o => o.id === operationId)?.output_data || {}),
            rollback_at: new Date().toISOString(),
            rollback_reason: "Annulation manuelle",
          },
        })
        .eq("id", operationId);
      
      if (error) throw error;

      // Log the rollback action
      await supabase.from("agent_operations").insert({
        agent_id: agentId,
        deployment_id: deploymentId,
        client_id: clientId,
        operation_type: "rollback",
        status: "completed",
        started_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
        input_data: { original_operation_id: operationId },
        output_data: { message: "Opération annulée avec succès" },
      });
    },
    onSuccess: () => {
      toast.success("Action annulée (rollback effectué)");
      queryClient.invalidateQueries({ queryKey: ["agent-operations"] });
    },
    onError: () => {
      toast.error("Impossible d'annuler l'action");
    },
  });

  const filteredOperations = filterStatus
    ? operations.filter(o => o.status === filterStatus)
    : operations;

  const runningOperations = operations.filter(o => o.status === "running");

  const selectedOp = selectedOperation 
    ? operations.find(o => o.id === selectedOperation) 
    : null;

  return (
    <div className="space-y-4">
      {showHeader && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-primary" />
                  Activité en direct
                </CardTitle>
                <CardDescription>
                  Historique des opérations avec possibilité d'annulation
                </CardDescription>
              </div>
              {runningOperations.length > 0 && (
                <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 animate-pulse">
                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                  {runningOperations.length} en cours
                </Badge>
              )}
            </div>
          </CardHeader>
        </Card>
      )}

      {/* Live running operations alert */}
      {runningOperations.length > 0 && (
        <Alert className="border-blue-500/30 bg-blue-500/5">
          <Activity className="w-4 h-4 text-blue-500" />
          <AlertDescription className="flex items-center justify-between">
            <span>{runningOperations.length} opération(s) en cours d'exécution</span>
            <Button
              size="sm"
              variant="outline"
              className="text-red-600 border-red-500/30 hover:bg-red-500/10"
              onClick={() => {
                runningOperations.forEach(op => cancelMutation.mutate(op.id));
              }}
            >
              <Pause className="w-3 h-3 mr-1" />
              Tout arrêter
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Filters */}
      <div className="flex items-center gap-2">
        <Filter className="w-4 h-4 text-muted-foreground" />
        <div className="flex gap-1.5 flex-wrap">
          <Button
            size="sm"
            variant={filterStatus === null ? "secondary" : "outline"}
            onClick={() => setFilterStatus(null)}
            className="h-7 text-xs"
          >
            Tous
          </Button>
          {Object.entries(STATUS_CONFIG).map(([status, config]) => (
            <Button
              key={status}
              size="sm"
              variant={filterStatus === status ? "secondary" : "outline"}
              onClick={() => setFilterStatus(status)}
              className="h-7 text-xs"
            >
              {config.icon}
              <span className="ml-1">{config.label}</span>
            </Button>
          ))}
        </div>
      </div>

      {/* Operations list */}
      <Card>
        <CardContent className="p-0">
          <ScrollArea className="h-[400px]">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredOperations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <History className="w-10 h-10 mb-2 opacity-50" />
                <p className="text-sm">Aucune opération récente</p>
              </div>
            ) : (
              <div className="divide-y">
                {filteredOperations.map((operation) => {
                  const statusConfig = STATUS_CONFIG[operation.status] || STATUS_CONFIG.pending;
                  const isSelected = selectedOperation === operation.id;
                  const isRunning = operation.status === "running";
                  const canRollback = operation.status === "completed" && 
                    ["tool_call", "generation", "delegation"].includes(operation.operation_type);

                  return (
                    <div
                      key={operation.id}
                      className={cn(
                        "p-3 hover:bg-muted/30 transition-colors cursor-pointer",
                        isSelected && "bg-muted/50",
                        isRunning && "bg-blue-500/5"
                      )}
                      onClick={() => setSelectedOperation(isSelected ? null : operation.id)}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Status icon */}
                          <div className={cn(
                            "w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
                            statusConfig.color
                          )}>
                            {statusConfig.icon}
                          </div>

                          {/* Operation info */}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium">
                                {OPERATION_LABELS[operation.operation_type] || operation.operation_type}
                              </span>
                              {operation.tool_name && (
                                <Badge variant="outline" className="text-xs">
                                  {operation.tool_name}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>
                                {formatDistanceToNow(new Date(operation.started_at), { 
                                  addSuffix: true, 
                                  locale: fr 
                                })}
                              </span>
                              {operation.duration_ms && (
                                <>
                                  <span>•</span>
                                  <span>{operation.duration_ms}ms</span>
                                </>
                              )}
                              {operation.tokens_used && (
                                <>
                                  <span>•</span>
                                  <span>{operation.tokens_used} tokens</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1 shrink-0">
                          {isRunning && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 text-red-500 hover:bg-red-500/10"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      cancelMutation.mutate(operation.id);
                                    }}
                                  >
                                    <Pause className="w-3.5 h-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Arrêter</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}

                          {canRollback && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 text-amber-500 hover:bg-amber-500/10"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      rollbackMutation.mutate(operation.id);
                                    }}
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Annuler cette action</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}

                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedOperation(isSelected ? null : operation.id);
                                  }}
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Détails</TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </div>
                      </div>

                      {/* Expanded details */}
                      {isSelected && selectedOp && (
                        <div className="mt-3 p-3 bg-muted/30 rounded-lg text-xs space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="text-muted-foreground">Démarré:</span>
                              <span className="ml-2 font-mono">
                                {format(new Date(selectedOp.started_at), "HH:mm:ss", { locale: fr })}
                              </span>
                            </div>
                            {selectedOp.completed_at && (
                              <div>
                                <span className="text-muted-foreground">Terminé:</span>
                                <span className="ml-2 font-mono">
                                  {format(new Date(selectedOp.completed_at), "HH:mm:ss", { locale: fr })}
                                </span>
                              </div>
                            )}
                            {selectedOp.model_used && (
                              <div>
                                <span className="text-muted-foreground">Modèle:</span>
                                <span className="ml-2">{selectedOp.model_used}</span>
                              </div>
                            )}
                          </div>

                          {selectedOp.error_message && (
                            <div className="p-2 bg-red-500/10 text-red-600 rounded">
                              <strong>Erreur:</strong> {selectedOp.error_message}
                            </div>
                          )}

                          {selectedOp.input_data && (
                            <details className="group">
                              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                                Entrée (input)
                              </summary>
                              <pre className="mt-2 p-2 bg-background rounded overflow-x-auto text-xs">
                                {JSON.stringify(selectedOp.input_data, null, 2)}
                              </pre>
                            </details>
                          )}

                          {selectedOp.output_data && (
                            <details className="group">
                              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                                Sortie (output)
                              </summary>
                              <pre className="mt-2 p-2 bg-background rounded overflow-x-auto text-xs">
                                {JSON.stringify(selectedOp.output_data, null, 2)}
                              </pre>
                            </details>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
