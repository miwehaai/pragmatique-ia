/**
 * ExecutionTimeline - Chronological view of agent operations
 * Reuses existing UI patterns from LiveOperationsPanel
 */
import { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Brain, Search, Sparkles, Wrench, CheckCircle2, XCircle, Clock,
  Loader2, MessageSquare, Image, Globe, Zap, AlertTriangle
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { fr } from "date-fns/locale";
import type { ExecutionStep } from "./types";

interface ExecutionTimelineProps {
  steps: ExecutionStep[];
  activeStepId?: string;
  highlightedAgentId?: string;
  onStepClick?: (step: ExecutionStep) => void;
  className?: string;
}

const OPERATION_ICONS: Record<string, React.ReactNode> = {
  chat: <MessageSquare className="w-3.5 h-3.5" />,
  thinking: <Brain className="w-3.5 h-3.5" />,
  generation: <Sparkles className="w-3.5 h-3.5" />,
  image_generation: <Image className="w-3.5 h-3.5" />,
  search: <Search className="w-3.5 h-3.5" />,
  tool_call: <Wrench className="w-3.5 h-3.5" />,
  file_analysis: <Globe className="w-3.5 h-3.5" />,
  delegation: <Zap className="w-3.5 h-3.5" />,
  reasoning: <Brain className="w-3.5 h-3.5" />,
  critique: <AlertTriangle className="w-3.5 h-3.5" />,
};

const STATUS_CONFIG: Record<string, { color: string; bgColor: string; icon: React.ReactNode }> = {
  pending: { color: "text-amber-500", bgColor: "bg-amber-500/10 border-amber-500/20", icon: <Clock className="w-3 h-3" /> },
  running: { color: "text-blue-500", bgColor: "bg-blue-500/10 border-blue-500/20", icon: <Loader2 className="w-3 h-3 animate-spin" /> },
  completed: { color: "text-green-500", bgColor: "bg-green-500/10 border-green-500/20", icon: <CheckCircle2 className="w-3 h-3" /> },
  failed: { color: "text-red-500", bgColor: "bg-red-500/10 border-red-500/20", icon: <XCircle className="w-3 h-3" /> },
  error: { color: "text-red-500", bgColor: "bg-red-500/10 border-red-500/20", icon: <XCircle className="w-3 h-3" /> },
  cancelled: { color: "text-muted-foreground", bgColor: "bg-muted border-muted", icon: <XCircle className="w-3 h-3" /> },
};

const OPERATION_LABELS: Record<string, string> = {
  chat: "Conversation",
  generation: "Génération",
  image_generation: "Image",
  search: "Recherche",
  tool_call: "Outil",
  file_analysis: "Analyse",
  delegation: "Délégation",
  reasoning: "Raisonnement",
  critique: "Auto-critique",
};

export function ExecutionTimeline({
  steps,
  activeStepId,
  highlightedAgentId,
  onStepClick,
  className,
}: ExecutionTimelineProps) {
  // Group steps by time blocks (5-minute intervals)
  const groupedSteps = useMemo(() => {
    const groups: { label: string; steps: ExecutionStep[] }[] = [];
    let currentGroup: { label: string; steps: ExecutionStep[] } | null = null;

    for (const step of steps) {
      const stepTime = new Date(step.started_at);
      const groupLabel = format(stepTime, "HH:mm", { locale: fr });

      if (!currentGroup || currentGroup.label !== groupLabel) {
        currentGroup = { label: groupLabel, steps: [] };
        groups.push(currentGroup);
      }
      currentGroup.steps.push(step);
    }

    return groups;
  }, [steps]);

  if (steps.length === 0) {
    return (
      <div className={cn("flex flex-col items-center justify-center py-12 text-muted-foreground", className)}>
        <Clock className="w-10 h-10 mb-2 opacity-50" />
        <p className="text-sm">Aucune opération à afficher</p>
      </div>
    );
  }

  return (
    <ScrollArea className={cn("h-[500px]", className)}>
      <div className="relative pl-6 pr-4 py-4">
        {/* Timeline line */}
        <div className="absolute left-[11px] top-0 bottom-0 w-0.5 bg-border" />

        <AnimatePresence mode="popLayout">
          {groupedSteps.map((group, groupIndex) => (
            <div key={group.label} className="mb-6">
              {/* Time label */}
              <div className="flex items-center gap-2 mb-3 -ml-6">
                <div className="w-5 h-5 rounded-full bg-muted border-2 border-background flex items-center justify-center">
                  <Clock className="w-2.5 h-2.5 text-muted-foreground" />
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {group.label}
                </span>
              </div>

              {/* Steps in group */}
              <div className="space-y-2">
                {group.steps.map((step, stepIndex) => {
                  const statusConfig = STATUS_CONFIG[step.status] || STATUS_CONFIG.pending;
                  const isActive = step.id === activeStepId;
                  const isHighlighted = highlightedAgentId && step.agent_id === highlightedAgentId;
                  const icon = OPERATION_ICONS[step.operation_type] || <Zap className="w-3.5 h-3.5" />;

                  return (
                    <motion.div
                      key={step.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      transition={{ delay: stepIndex * 0.02 }}
                      className={cn(
                        "relative pl-4 cursor-pointer group",
                        isActive && "z-10"
                      )}
                      onClick={() => onStepClick?.(step)}
                    >
                      {/* Step indicator */}
                      <div
                        className={cn(
                          "absolute -left-[14px] top-2 w-3 h-3 rounded-full border-2 border-background transition-all",
                          statusConfig.bgColor,
                          isActive && "ring-2 ring-primary ring-offset-2 ring-offset-background"
                        )}
                      />

                      {/* Step card */}
                      <div
                        className={cn(
                          "p-3 rounded-lg border transition-all",
                          statusConfig.bgColor,
                          isActive && "ring-2 ring-primary/30",
                          isHighlighted && "ring-2 ring-amber-500/30",
                          "hover:shadow-md"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          {/* Left: Icon + Info */}
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className={cn("mt-0.5 shrink-0", statusConfig.color)}>
                              {step.status === "running" ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                icon
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-medium">
                                  {OPERATION_LABELS[step.operation_type] || step.operation_type}
                                </span>
                                {step.tool_name && (
                                  <Badge variant="outline" className="text-xs h-5">
                                    {step.tool_name}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                                <span className="font-medium">{step.agent_name}</span>
                                {step.duration_ms && (
                                  <>
                                    <span>•</span>
                                    <span>{step.duration_ms}ms</span>
                                  </>
                                )}
                                {step.tokens_used && (
                                  <>
                                    <span>•</span>
                                    <span>{step.tokens_used} tokens</span>
                                  </>
                                )}
                              </div>
                              {step.error_message && (
                                <p className="text-xs text-red-500 mt-1 line-clamp-2">
                                  {step.error_message}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Right: Status + Time */}
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div className={cn("flex items-center gap-1", statusConfig.color)}>
                                    {statusConfig.icon}
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent>
                                  {step.status === "running" ? "En cours" : 
                                   step.status === "completed" ? "Terminé" :
                                   step.status === "failed" ? "Échec" :
                                   step.status === "pending" ? "En attente" : step.status}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(step.started_at), "HH:mm:ss")}
                            </span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          ))}
        </AnimatePresence>
      </div>
    </ScrollArea>
  );
}
