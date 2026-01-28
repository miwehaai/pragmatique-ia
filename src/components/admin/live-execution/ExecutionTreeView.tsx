/**
 * ExecutionTree - Hierarchical view of agent execution
 * Collapsible tree showing agents and their operations
 */
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Bot, ChevronDown, ChevronRight, CheckCircle2, XCircle, Loader2,
  Clock, Wrench, Sparkles, Brain, Search, MessageSquare, Zap
} from "lucide-react";
import type { ExecutionStep, AgentNode } from "./types";

interface ExecutionTreeViewProps {
  steps: ExecutionStep[];
  highlightedStepId?: string;
  onStepClick?: (step: ExecutionStep) => void;
  className?: string;
}

const STATUS_CONFIG: Record<string, { color: string; bgColor: string; icon: React.ReactNode }> = {
  idle: { color: "text-gray-400", bgColor: "bg-gray-500/10", icon: <Clock className="w-4 h-4" /> },
  active: { color: "text-blue-500", bgColor: "bg-blue-500/10", icon: <Loader2 className="w-4 h-4 animate-spin" /> },
  completed: { color: "text-green-500", bgColor: "bg-green-500/10", icon: <CheckCircle2 className="w-4 h-4" /> },
  error: { color: "text-red-500", bgColor: "bg-red-500/10", icon: <XCircle className="w-4 h-4" /> },
};

const OPERATION_ICONS: Record<string, React.ReactNode> = {
  chat: <MessageSquare className="w-3 h-3" />,
  thinking: <Brain className="w-3 h-3" />,
  generation: <Sparkles className="w-3 h-3" />,
  search: <Search className="w-3 h-3" />,
  tool_call: <Wrench className="w-3 h-3" />,
  delegation: <Zap className="w-3 h-3" />,
};

interface AgentTreeNodeProps {
  agentId: string;
  agentName: string;
  operations: ExecutionStep[];
  highlightedStepId?: string;
  onStepClick?: (step: ExecutionStep) => void;
  defaultExpanded?: boolean;
}

function AgentTreeNode({
  agentId,
  agentName,
  operations,
  highlightedStepId,
  onStepClick,
  defaultExpanded = true,
}: AgentTreeNodeProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  // Determine agent status based on operations
  const agentStatus = useMemo(() => {
    const hasRunning = operations.some(o => o.status === "running" || o.status === "pending");
    const hasError = operations.some(o => o.status === "failed" || o.status === "error");
    const allCompleted = operations.every(o => o.status === "completed");
    
    if (hasRunning) return "active";
    if (hasError) return "error";
    if (allCompleted && operations.length > 0) return "completed";
    return "idle";
  }, [operations]);

  const statusConfig = STATUS_CONFIG[agentStatus];
  const completedCount = operations.filter(o => o.status === "completed").length;

  return (
    <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
      <div className="border rounded-lg overflow-hidden">
        {/* Agent header */}
        <CollapsibleTrigger asChild>
          <button
            className={cn(
              "w-full flex items-center gap-3 p-3 hover:bg-muted/50 transition-colors",
              agentStatus === "active" && "bg-blue-500/5"
            )}
          >
            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", statusConfig.bgColor)}>
              {agentStatus === "active" ? (
                <Loader2 className={cn("w-4 h-4 animate-spin", statusConfig.color)} />
              ) : (
                <Bot className={cn("w-4 h-4", statusConfig.color)} />
              )}
            </div>
            
            <div className="flex-1 text-left min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm truncate">{agentName}</span>
                <Badge variant="outline" className="text-xs h-5">
                  {completedCount}/{operations.length}
                </Badge>
              </div>
            </div>

            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
            )}
          </button>
        </CollapsibleTrigger>

        {/* Operations list */}
        <CollapsibleContent>
          <div className="border-t bg-muted/20">
            {operations.length === 0 ? (
              <p className="text-xs text-muted-foreground p-3 text-center">
                Aucune opération
              </p>
            ) : (
              <div className="divide-y">
                {operations.map((op) => {
                  const isHighlighted = op.id === highlightedStepId;
                  const opStatus = STATUS_CONFIG[op.status === "failed" ? "error" : op.status] || STATUS_CONFIG.idle;
                  const icon = OPERATION_ICONS[op.operation_type] || <Zap className="w-3 h-3" />;

                  return (
                    <motion.div
                      key={op.id}
                      className={cn(
                        "flex items-center gap-2 p-2 pl-12 text-xs cursor-pointer hover:bg-muted/50 transition-colors",
                        isHighlighted && "bg-primary/5 ring-1 ring-primary/30"
                      )}
                      onClick={() => onStepClick?.(op)}
                      whileHover={{ x: 2 }}
                    >
                      <div className={cn("shrink-0", opStatus.color)}>
                        {op.status === "running" ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          icon
                        )}
                      </div>
                      <span className="flex-1 truncate">
                        {op.operation_type}
                        {op.tool_name && `: ${op.tool_name}`}
                      </span>
                      <span className="text-muted-foreground shrink-0">
                        {op.duration_ms ? `${op.duration_ms}ms` : "..."}
                      </span>
                      <div className={opStatus.color}>
                        {opStatus.icon}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

export function ExecutionTreeView({
  steps,
  highlightedStepId,
  onStepClick,
  className,
}: ExecutionTreeViewProps) {
  // Group steps by agent
  const agentGroups = useMemo(() => {
    const groups = new Map<string, { name: string; operations: ExecutionStep[] }>();

    for (const step of steps) {
      const agentId = step.agent_id || "unknown";
      if (!groups.has(agentId)) {
        groups.set(agentId, {
          name: step.agent_name || "Agent inconnu",
          operations: [],
        });
      }
      groups.get(agentId)!.operations.push(step);
    }

    // Sort operations within each group by started_at
    for (const group of groups.values()) {
      group.operations.sort((a, b) => 
        new Date(a.started_at).getTime() - new Date(b.started_at).getTime()
      );
    }

    return Array.from(groups.entries());
  }, [steps]);

  if (agentGroups.length === 0) {
    return (
      <div className={cn("flex flex-col items-center justify-center py-12 text-muted-foreground", className)}>
        <Bot className="w-10 h-10 mb-2 opacity-50" />
        <p className="text-sm">Aucun agent en activité</p>
      </div>
    );
  }

  return (
    <ScrollArea className={cn("h-[500px]", className)}>
      <div className="space-y-3 p-4">
        {agentGroups.map(([agentId, group]) => (
          <AgentTreeNode
            key={agentId}
            agentId={agentId}
            agentName={group.name}
            operations={group.operations}
            highlightedStepId={highlightedStepId}
            onStepClick={onStepClick}
          />
        ))}
      </div>
    </ScrollArea>
  );
}
