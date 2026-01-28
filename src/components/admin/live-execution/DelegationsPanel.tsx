/**
 * DelegationsPanel - Shows agent-to-agent delegations in real-time
 */
import { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ArrowRight,
  Bot,
  Users,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  Zap,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { ExecutionStep } from "./types";

interface DelegationsPanelProps {
  operations: ExecutionStep[];
  orchestratorName?: string;
  className?: string;
}

interface Delegation {
  id: string;
  fromAgent: string;
  toAgent: string;
  task?: string;
  status: string;
  startedAt: Date;
  completedAt?: Date;
  duration?: number;
}

const STATUS_CONFIG: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
  pending: { color: "text-amber-500", bg: "bg-amber-500/10", icon: <Clock className="w-3 h-3" /> },
  running: { color: "text-blue-500", bg: "bg-blue-500/10", icon: <Loader2 className="w-3 h-3 animate-spin" /> },
  completed: { color: "text-green-500", bg: "bg-green-500/10", icon: <CheckCircle2 className="w-3 h-3" /> },
  failed: { color: "text-red-500", bg: "bg-red-500/10", icon: <XCircle className="w-3 h-3" /> },
  error: { color: "text-red-500", bg: "bg-red-500/10", icon: <XCircle className="w-3 h-3" /> },
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function DelegationsPanel({
  operations,
  orchestratorName = "Orchestrateur",
  className,
}: DelegationsPanelProps) {
  // Extract delegations from operations
  const delegations = useMemo((): Delegation[] => {
    return operations
      .filter(op => op.operation_type === "delegation")
      .map(op => {
        const inputData = op.input_data as Record<string, any> | null;
        return {
          id: op.id,
          fromAgent: orchestratorName,
          toAgent: op.agent_name || inputData?.target_agent || "Agent inconnu",
          task: inputData?.task || inputData?.message || undefined,
          status: op.status,
          startedAt: new Date(op.started_at),
          completedAt: op.completed_at ? new Date(op.completed_at) : undefined,
          duration: op.duration_ms || undefined,
        };
      });
  }, [operations, orchestratorName]);

  const activeCount = delegations.filter(d => d.status === "running").length;

  if (delegations.length === 0) {
    return (
      <div className={cn("rounded-xl border bg-card p-6", className)}>
        <div className="flex flex-col items-center justify-center text-muted-foreground">
          <Users className="w-10 h-10 mb-3 opacity-30" />
          <p className="text-sm">Aucune délégation</p>
          <p className="text-xs mt-1">Les délégations inter-agents apparaîtront ici</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("rounded-xl border bg-card overflow-hidden", className)}>
      {/* Header */}
      <div className="p-4 border-b bg-muted/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            <h3 className="font-semibold">Délégations</h3>
            <Badge variant="secondary" className="text-xs">
              {delegations.length}
            </Badge>
          </div>
          
          {activeCount > 0 && (
            <div className="flex items-center gap-1.5 text-blue-500 text-xs">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>{activeCount} en cours</span>
            </div>
          )}
        </div>
      </div>

      {/* Delegations list */}
      <ScrollArea className="h-[280px]">
        <div className="p-3 space-y-3">
          <AnimatePresence mode="popLayout">
            {delegations.map((delegation, index) => {
              const config = STATUS_CONFIG[delegation.status] || STATUS_CONFIG.pending;
              
              return (
                <motion.div
                  key={delegation.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ delay: index * 0.05 }}
                  className={cn(
                    "p-3 rounded-lg border transition-all",
                    config.bg,
                    delegation.status === "running" && "ring-1 ring-blue-500/30"
                  )}
                >
                  {/* Delegation flow */}
                  <div className="flex items-center gap-3">
                    {/* From agent */}
                    <div className="flex items-center gap-2">
                      <Avatar className="w-8 h-8 border-2 border-primary/20">
                        <AvatarFallback className="bg-primary/10 text-primary text-xs">
                          {getInitials(delegation.fromAgent)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="hidden sm:block">
                        <p className="text-xs font-medium truncate max-w-[80px]">
                          {delegation.fromAgent}
                        </p>
                      </div>
                    </div>

                    {/* Arrow with animation */}
                    <div className="flex items-center flex-1 justify-center">
                      {delegation.status === "running" ? (
                        <motion.div
                          className="flex items-center gap-1"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                        >
                          {[0, 1, 2].map(i => (
                            <motion.div
                              key={i}
                              className="w-1.5 h-1.5 rounded-full bg-blue-500"
                              animate={{ 
                                x: [0, 4, 0],
                                opacity: [0.3, 1, 0.3],
                              }}
                              transition={{ 
                                duration: 0.8,
                                delay: i * 0.15,
                                repeat: Infinity,
                              }}
                            />
                          ))}
                          <ArrowRight className="w-4 h-4 text-blue-500" />
                        </motion.div>
                      ) : (
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <div className="w-8 h-0.5 bg-border rounded" />
                          <ArrowRight className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    {/* To agent */}
                    <div className="flex items-center gap-2">
                      <Avatar className="w-8 h-8 border-2 border-violet-500/20">
                        <AvatarFallback className="bg-violet-500/10 text-violet-500 text-xs">
                          {getInitials(delegation.toAgent)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="hidden sm:block">
                        <p className="text-xs font-medium truncate max-w-[80px]">
                          {delegation.toAgent}
                        </p>
                      </div>
                    </div>

                    {/* Status */}
                    <div className={cn("shrink-0", config.color)}>
                      {config.icon}
                    </div>
                  </div>

                  {/* Task description */}
                  {delegation.task && (
                    <p className="text-xs text-muted-foreground mt-2 line-clamp-2 pl-10">
                      {delegation.task}
                    </p>
                  )}

                  {/* Footer with timing */}
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/50 text-xs text-muted-foreground">
                    <span>{format(delegation.startedAt, "HH:mm:ss", { locale: fr })}</span>
                    {delegation.duration && (
                      <span className="font-mono">{delegation.duration}ms</span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </ScrollArea>
    </div>
  );
}
