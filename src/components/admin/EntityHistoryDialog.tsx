import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import {
  History,
  Loader2,
  RotateCcw,
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronRight,
  Eye,
  Clock,
  User,
  ArrowRight,
  AlertTriangle,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Json } from "@/integrations/supabase/types";

interface AuditLog {
  id: string;
  entity_type: "agent" | "crew";
  entity_id: string;
  action: "create" | "update" | "delete" | "restore";
  changed_fields: Json;
  previous_values: Json;
  new_values: Json;
  full_snapshot: Json;
  performed_by: string | null;
  created_at: string;
  notes: string | null;
}

interface EntityHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entityType: "agent" | "crew";
  entityId: string;
  entityName: string;
}

const ACTION_CONFIGS = {
  create: {
    label: "Création",
    icon: Plus,
    color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  },
  update: {
    label: "Modification",
    icon: Pencil,
    color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  },
  delete: {
    label: "Suppression",
    icon: Trash2,
    color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  },
  restore: {
    label: "Restauration",
    icon: RotateCcw,
    color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  },
};

const FIELD_LABELS: Record<string, string> = {
  nom: "Nom",
  prenom: "Prénom",
  description: "Description",
  categorie: "Catégorie",
  role_crewai: "Rôle CrewAI",
  goal_crewai: "Objectif CrewAI",
  backstory_crewai: "Backstory CrewAI",
  instructions: "Instructions",
  actif: "Statut",
  usage_type: "Type d'usage",
  mission: "Mission",
  process: "Processus",
  is_verbose: "Mode verbose",
  use_memory: "Mémoire",
  objectif: "Objectif",
};

export function EntityHistoryDialog({
  open,
  onOpenChange,
  entityType,
  entityId,
  entityName,
}: EntityHistoryDialogProps) {
  const queryClient = useQueryClient();
  const [expandedLogs, setExpandedLogs] = useState<string[]>([]);
  const [selectedRestore, setSelectedRestore] = useState<AuditLog | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["entity-history", entityType, entityId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entity_audit_logs")
        .select("*")
        .eq("entity_type", entityType)
        .eq("entity_id", entityId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as AuditLog[];
    },
    enabled: open,
  });

  const restoreMutation = useMutation({
    mutationFn: async (log: AuditLog) => {
      const snapshot = log.full_snapshot as Record<string, unknown>;
      if (!snapshot) throw new Error("Aucun snapshot disponible pour cette version");

      const table = entityType === "agent" ? "agents" : "crews";
      
      // Remove system fields that shouldn't be updated
      const { id, created_at, updated_at, ...dataToRestore } = snapshot;

      const { error: updateError } = await supabase
        .from(table)
        .update(dataToRestore as any)
        .eq("id", entityId);

      if (updateError) throw updateError;

      // Log the restore action
      await supabase.from("entity_audit_logs").insert([{
        entity_type: entityType,
        entity_id: entityId,
        action: "restore",
        full_snapshot: snapshot as Json,
        notes: `Restauration vers la version du ${format(new Date(log.created_at), "dd/MM/yyyy HH:mm", { locale: fr })}`,
      }]);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["entity-history", entityType, entityId] });
      queryClient.invalidateQueries({ queryKey: [`unified-${entityType}s`] });
      toast.success("Version restaurée avec succès");
      setConfirmRestore(false);
      setSelectedRestore(null);
    },
    onError: (error: Error) => {
      toast.error(`Erreur: ${error.message}`);
    },
  });

  const toggleExpand = (logId: string) => {
    setExpandedLogs((prev) =>
      prev.includes(logId) ? prev.filter((id) => id !== logId) : [...prev, logId]
    );
  };

  const renderFieldChange = (field: string, oldValue: unknown, newValue: unknown) => {
    const label = FIELD_LABELS[field] || field;
    const formatValue = (val: unknown): string => {
      if (val === null || val === undefined) return "—";
      if (typeof val === "boolean") return val ? "Oui" : "Non";
      if (typeof val === "object") return JSON.stringify(val);
      return String(val);
    };

    return (
      <div key={field} className="flex items-start gap-2 py-1.5 text-sm">
        <span className="font-medium text-muted-foreground min-w-[120px]">{label}:</span>
        <span className="text-red-600 dark:text-red-400 line-through">{formatValue(oldValue)}</span>
        <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        <span className="text-green-600 dark:text-green-400">{formatValue(newValue)}</span>
      </div>
    );
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="w-5 h-5" />
              Historique des modifications
            </DialogTitle>
            <DialogDescription>
              {entityType === "agent" ? "Agent" : "Équipe"}: <strong>{entityName}</strong>
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="h-[500px] pr-4">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : logs.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <History className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>Aucun historique disponible</p>
                <p className="text-sm mt-1">Les modifications futures seront enregistrées ici</p>
              </div>
            ) : (
              <div className="space-y-3">
                {logs.map((log, index) => {
                  const config = ACTION_CONFIGS[log.action];
                  const Icon = config.icon;
                  const isExpanded = expandedLogs.includes(log.id);
                  const changedFields = log.changed_fields as Record<string, boolean> | null;
                  const previousValues = log.previous_values as Record<string, unknown> | null;
                  const newValues = log.new_values as Record<string, unknown> | null;

                  return (
                    <Card
                      key={log.id}
                      className={cn("transition-all", isExpanded && "ring-1 ring-primary/20")}
                    >
                      <Collapsible open={isExpanded} onOpenChange={() => toggleExpand(log.id)}>
                        <CollapsibleTrigger asChild>
                          <CardHeader className="py-3 px-4 cursor-pointer hover:bg-muted/50 transition-colors">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className={cn("p-1.5 rounded-md", config.color)}>
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium">{config.label}</span>
                                    {log.action === "update" && changedFields && (
                                      <Badge variant="secondary" className="text-xs">
                                        {Object.keys(changedFields).length} champ(s)
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                                    <Clock className="w-3 h-3" />
                                    <span>
                                      {format(new Date(log.created_at), "dd/MM/yyyy HH:mm", { locale: fr })}
                                    </span>
                                    <span className="text-muted-foreground/50">
                                      ({formatDistanceToNow(new Date(log.created_at), { locale: fr, addSuffix: true })})
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {log.full_snapshot && log.action !== "create" && index > 0 && (
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setSelectedRestore(log);
                                            setConfirmRestore(true);
                                          }}
                                        >
                                          <RotateCcw className="w-4 h-4" />
                                        </Button>
                                      </TooltipTrigger>
                                      <TooltipContent>Restaurer cette version</TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                )}
                                {isExpanded ? (
                                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                                ) : (
                                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                                )}
                              </div>
                            </div>
                          </CardHeader>
                        </CollapsibleTrigger>

                        <CollapsibleContent>
                          <CardContent className="pt-0 pb-4 px-4">
                            <Separator className="mb-3" />
                            
                            {log.action === "update" && changedFields && previousValues && newValues && (
                              <div className="space-y-1">
                                <p className="text-xs font-medium text-muted-foreground mb-2">
                                  Champs modifiés:
                                </p>
                                {Object.keys(changedFields).map((field) =>
                                  renderFieldChange(field, previousValues[field], newValues[field])
                                )}
                              </div>
                            )}

                            {log.action === "create" && (
                              <p className="text-sm text-muted-foreground">
                                {entityType === "agent" ? "L'agent" : "L'équipe"} a été créé(e)
                              </p>
                            )}

                            {log.action === "delete" && (
                              <p className="text-sm text-muted-foreground">
                                {entityType === "agent" ? "L'agent" : "L'équipe"} a été supprimé(e)
                              </p>
                            )}

                            {log.action === "restore" && (
                              <p className="text-sm text-muted-foreground">
                                {log.notes || "Version restaurée"}
                              </p>
                            )}

                            {log.performed_by && (
                              <div className="flex items-center gap-1 mt-3 text-xs text-muted-foreground">
                                <User className="w-3 h-3" />
                                <span>Par: {log.performed_by}</span>
                              </div>
                            )}
                          </CardContent>
                        </CollapsibleContent>
                      </Collapsible>
                    </Card>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Confirmation de restauration */}
      <Dialog open={confirmRestore} onOpenChange={setConfirmRestore}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Confirmer la restauration
            </DialogTitle>
            <DialogDescription>
              Voulez-vous vraiment restaurer {entityType === "agent" ? "l'agent" : "l'équipe"}{" "}
              <strong>{entityName}</strong> vers la version du{" "}
              {selectedRestore && format(new Date(selectedRestore.created_at), "dd/MM/yyyy à HH:mm", { locale: fr })} ?
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              Cette action remplacera les données actuelles par celles de la version sélectionnée.
              L'état actuel sera sauvegardé dans l'historique.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmRestore(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => selectedRestore && restoreMutation.mutate(selectedRestore)}
              disabled={restoreMutation.isPending}
            >
              {restoreMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Check className="w-4 h-4 mr-2" />
              )}
              Restaurer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
