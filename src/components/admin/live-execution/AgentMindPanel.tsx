/**
 * AgentMindPanel - Real-time visualization of agent cognitive processes
 * Shows: thinking, tool calls, delegations, model usage, token consumption
 */
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Brain,
  Zap,
  Wrench,
  Search,
  Sparkles,
  MessageSquare,
  Image as ImageIcon,
  Globe,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  Cpu,
  Database,
  ArrowRight,
  ChevronRight,
  Lightbulb,
  Target,
  RotateCcw,
  AlertTriangle,
  Eye,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { ExecutionStep } from "./types";

interface AgentMindPanelProps {
  currentStep?: ExecutionStep | null;
  liveSteps: Array<{
    id: string;
    type: string;
    label: string;
    detail?: string;
    startedAt: Date;
    completedAt?: Date;
    isActive: boolean;
  }>;
  isStreaming: boolean;
  elapsedTime: number;
  tokensUsed?: number;
  modelUsed?: string;
  className?: string;
}

interface ThinkingStage {
  id: string;
  icon: React.ReactNode;
  label: string;
  status: "pending" | "active" | "completed" | "error";
  detail?: string;
  duration?: number;
}

const OPERATION_ICONS: Record<string, React.ReactNode> = {
  thinking: <Brain className="w-4 h-4" />,
  planning: <Target className="w-4 h-4" />,
  searching: <Search className="w-4 h-4" />,
  generating: <Sparkles className="w-4 h-4" />,
  processing: <Wrench className="w-4 h-4" />,
  delegation: <ArrowRight className="w-4 h-4" />,
  critique: <RotateCcw className="w-4 h-4" />,
  complete: <CheckCircle2 className="w-4 h-4" />,
  error: <XCircle className="w-4 h-4" />,
  chat: <MessageSquare className="w-4 h-4" />,
  image_generation: <ImageIcon className="w-4 h-4" />,
  tool_call: <Wrench className="w-4 h-4" />,
  web_search: <Globe className="w-4 h-4" />,
  reasoning: <Lightbulb className="w-4 h-4" />,
};

const STATUS_COLORS: Record<string, string> = {
  pending: "text-muted-foreground",
  active: "text-primary",
  completed: "text-green-500",
  error: "text-red-500",
};

const STATUS_BG_COLORS: Record<string, string> = {
  pending: "bg-muted/50",
  active: "bg-primary/10 border-primary/20",
  completed: "bg-green-500/10 border-green-500/20",
  error: "bg-red-500/10 border-red-500/20",
};

export function AgentMindPanel({
  currentStep,
  liveSteps,
  isStreaming,
  elapsedTime,
  tokensUsed = 0,
  modelUsed,
  className,
}: AgentMindPanelProps) {
  // Convert live steps to thinking stages
  const thinkingStages = useMemo((): ThinkingStage[] => {
    return liveSteps.map(step => ({
      id: step.id,
      icon: OPERATION_ICONS[step.type] || <Zap className="w-4 h-4" />,
      label: step.label,
      status: step.isActive 
        ? "active" 
        : step.completedAt 
          ? (step.type === "error" ? "error" : "completed")
          : "pending",
      detail: step.detail,
      duration: step.completedAt 
        ? Math.round((step.completedAt.getTime() - step.startedAt.getTime()) / 1000)
        : undefined,
    }));
  }, [liveSteps]);

  const activeStage = thinkingStages.find(s => s.status === "active");
  const completedCount = thinkingStages.filter(s => s.status === "completed").length;
  const progressPercent = thinkingStages.length > 0 
    ? Math.round((completedCount / thinkingStages.length) * 100)
    : 0;

  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  return (
    <div className={cn("rounded-xl border bg-card overflow-hidden", className)}>
      {/* Header with live status */}
      <div className="p-4 bg-gradient-to-r from-primary/5 via-transparent to-transparent border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Brain animation */}
            <div className="relative">
              <motion.div
                className={cn(
                  "w-12 h-12 rounded-xl flex items-center justify-center",
                  isStreaming 
                    ? "bg-gradient-to-br from-primary/20 to-violet-500/20" 
                    : "bg-muted"
                )}
                animate={isStreaming ? {
                  boxShadow: [
                    "0 0 0 0 rgba(var(--primary), 0.2)",
                    "0 0 0 8px rgba(var(--primary), 0)",
                  ]
                } : {}}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                {isStreaming ? (
                  <motion.div
                    animate={{ 
                      scale: [1, 1.1, 1],
                      rotate: [0, 5, -5, 0],
                    }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    <Brain className="w-6 h-6 text-primary" />
                  </motion.div>
                ) : (
                  <Brain className="w-6 h-6 text-muted-foreground" />
                )}
              </motion.div>
              
              {/* Live indicator */}
              {isStreaming && (
                <motion.div
                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-green-500 border-2 border-background flex items-center justify-center"
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ duration: 1, repeat: Infinity }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                </motion.div>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold">Processus Cognitif</h3>
                {isStreaming && (
                  <Badge className="bg-green-500/10 text-green-600 border-green-500/20 animate-pulse">
                    <Eye className="w-3 h-3 mr-1" />
                    LIVE
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {activeStage?.label || (isStreaming ? "Initialisation..." : "En attente")}
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="flex items-center gap-4 text-sm">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="w-4 h-4" />
                    <span className="font-mono">{formatTime(elapsedTime)}</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>Temps écoulé</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            {tokensUsed > 0 && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Database className="w-4 h-4" />
                      <span className="font-mono">{tokensUsed.toLocaleString()}</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>Tokens utilisés</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}

            {modelUsed && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant="outline" className="font-mono text-xs">
                      <Cpu className="w-3 h-3 mr-1" />
                      {modelUsed.split("/").pop()}
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>{modelUsed}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
        </div>

        {/* Progress bar */}
        {thinkingStages.length > 0 && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
              <span>{completedCount}/{thinkingStages.length} étapes</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-primary to-violet-500"
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Thinking stages timeline */}
      <ScrollArea className="h-[320px]">
        <div className="p-4 space-y-2">
          <AnimatePresence mode="popLayout">
            {thinkingStages.length === 0 && !isStreaming && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center py-8 text-muted-foreground"
              >
                <Brain className="w-12 h-12 mb-3 opacity-30" />
                <p className="text-sm">Aucune activité en cours</p>
                <p className="text-xs mt-1">Démarrez une conversation pour voir l'agent réfléchir</p>
              </motion.div>
            )}

            {thinkingStages.map((stage, index) => (
              <motion.div
                key={stage.id}
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                transition={{ delay: index * 0.05 }}
                className={cn(
                  "relative flex items-start gap-3 p-3 rounded-lg border transition-all",
                  STATUS_BG_COLORS[stage.status],
                  stage.status === "active" && "ring-1 ring-primary/30"
                )}
              >
                {/* Connection line */}
                {index < thinkingStages.length - 1 && (
                  <div className="absolute left-[22px] top-[48px] w-0.5 h-[calc(100%-8px)] bg-border" />
                )}

                {/* Icon with animation */}
                <div className={cn(
                  "shrink-0 w-8 h-8 rounded-lg flex items-center justify-center",
                  stage.status === "active" ? "bg-primary/10" : "bg-muted/50"
                )}>
                  {stage.status === "active" ? (
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                      className={STATUS_COLORS[stage.status]}
                    >
                      <Loader2 className="w-4 h-4" />
                    </motion.div>
                  ) : (
                    <div className={STATUS_COLORS[stage.status]}>
                      {stage.icon}
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn(
                      "text-sm font-medium",
                      stage.status === "active" ? "text-foreground" : "text-muted-foreground"
                    )}>
                      {stage.label}
                    </span>
                    <div className="flex items-center gap-2">
                      {stage.duration !== undefined && (
                        <span className="text-xs text-muted-foreground font-mono">
                          {stage.duration}s
                        </span>
                      )}
                      {stage.status === "completed" && (
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                      )}
                      {stage.status === "error" && (
                        <XCircle className="w-4 h-4 text-red-500" />
                      )}
                    </div>
                  </div>

                  {stage.detail && (
                    <p className={cn(
                      "text-xs mt-1 line-clamp-2",
                      stage.status === "error" ? "text-red-500" : "text-muted-foreground"
                    )}>
                      {stage.detail}
                    </p>
                  )}

                  {/* Active stage animation */}
                  {stage.status === "active" && (
                    <motion.div
                      className="mt-2 flex items-center gap-1"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      {[0, 1, 2].map(i => (
                        <motion.div
                          key={i}
                          className="w-1.5 h-1.5 rounded-full bg-primary"
                          animate={{ 
                            scale: [1, 1.5, 1],
                            opacity: [0.5, 1, 0.5],
                          }}
                          transition={{ 
                            duration: 1,
                            delay: i * 0.2,
                            repeat: Infinity,
                          }}
                        />
                      ))}
                    </motion.div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </ScrollArea>

      {/* Footer with current operation details */}
      {currentStep && (
        <div className="p-3 bg-muted/30 border-t">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                {currentStep.operation_type}
              </Badge>
              {currentStep.tool_name && (
                <Badge variant="secondary" className="text-xs">
                  <Wrench className="w-3 h-3 mr-1" />
                  {currentStep.tool_name}
                </Badge>
              )}
            </div>
            <span className="text-muted-foreground">
              {format(new Date(currentStep.started_at), "HH:mm:ss", { locale: fr })}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
