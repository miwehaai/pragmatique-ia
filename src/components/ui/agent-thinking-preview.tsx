/**
 * AgentThinkingPreview - Live visualization of agent cognitive processes
 * Shows: thinking steps, tool calls, delegations, and progress in real-time
 */
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "./badge";
import { motion, AnimatePresence } from "framer-motion";
import {
  Brain,
  Sparkles,
  Search,
  Wrench,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Loader2,
  Target,
  Lightbulb,
  RotateCcw,
  MessageSquare,
  Image as ImageIcon,
  Globe,
  ChevronDown,
  Eye,
  Cpu,
  Zap,
  ShieldCheck,
} from "lucide-react";

export type ThinkingStepType = 
  | "thinking" 
  | "planning" 
  | "searching" 
  | "generating" 
  | "processing"
  | "delegation"
  | "critique"
  | "tool_call"
  | "web_search"
  | "image_generation"
  | "human_validation"
  | "completed"
  | "error";

export interface ThinkingStep {
  id: string;
  type: ThinkingStepType;
  label: string;
  detail?: string;
  agentName?: string;
  agentRole?: string;
  toolName?: string;
  delegatedTo?: string;
  startedAt: Date;
  completedAt?: Date;
  isActive: boolean;
}

interface AgentThinkingPreviewProps {
  /** Agent name for the header */
  agentName: string;
  /** Current thinking steps */
  steps: ThinkingStep[];
  /** Whether the agent is actively processing */
  isStreaming: boolean;
  /** Elapsed time in seconds */
  elapsedTime?: number;
  /** Model being used */
  modelUsed?: string;
  /** Whether the panel is expanded */
  isExpanded?: boolean;
  /** Callback to toggle expansion */
  onToggleExpand?: () => void;
  /** Custom className */
  className?: string;
}

const STEP_ICONS: Record<ThinkingStepType, React.ReactNode> = {
  thinking: <Brain className="w-3.5 h-3.5" />,
  planning: <Target className="w-3.5 h-3.5" />,
  searching: <Search className="w-3.5 h-3.5" />,
  generating: <Sparkles className="w-3.5 h-3.5" />,
  processing: <Wrench className="w-3.5 h-3.5" />,
  delegation: <ArrowRight className="w-3.5 h-3.5" />,
  critique: <RotateCcw className="w-3.5 h-3.5" />,
  tool_call: <Wrench className="w-3.5 h-3.5" />,
  web_search: <Globe className="w-3.5 h-3.5" />,
  image_generation: <ImageIcon className="w-3.5 h-3.5" />,
  human_validation: <ShieldCheck className="w-3.5 h-3.5" />,
  completed: <CheckCircle2 className="w-3.5 h-3.5" />,
  error: <XCircle className="w-3.5 h-3.5" />,
};

const STATUS_COLORS: Record<string, string> = {
  active: "text-primary",
  completed: "text-green-500",
  error: "text-red-500",
  pending: "text-muted-foreground",
};

const formatTime = (seconds: number) => {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
};

export function AgentThinkingPreview({
  agentName,
  steps,
  isStreaming,
  elapsedTime = 0,
  modelUsed,
  isExpanded: controlledExpanded,
  onToggleExpand,
  className,
}: AgentThinkingPreviewProps) {
  const [internalExpanded, setInternalExpanded] = useState(true);
  const isExpanded = controlledExpanded ?? internalExpanded;
  const toggleExpand = onToggleExpand ?? (() => setInternalExpanded(!internalExpanded));

  const activeStep = steps.find(s => s.isActive);
  const completedCount = steps.filter(s => s.completedAt).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "relative overflow-hidden rounded-lg border bg-card",
        isStreaming 
          ? "border-primary/30 bg-gradient-to-r from-primary/5 via-transparent to-transparent" 
          : "border-border",
        className
      )}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between p-3 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={toggleExpand}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Brain animation */}
          <div className="relative">
            <motion.div
              className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center",
                isStreaming 
                  ? "bg-gradient-to-br from-primary/20 to-violet-500/20" 
                  : "bg-muted"
              )}
              animate={isStreaming ? {
                boxShadow: [
                  "0 0 0 0 rgba(var(--primary), 0.2)",
                  "0 0 0 6px rgba(var(--primary), 0)",
                ]
              } : {}}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              {isStreaming ? (
                <motion.div
                  animate={{ scale: [1, 1.1, 1] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                >
                  <Brain className="w-4 h-4 text-primary" />
                </motion.div>
              ) : (
                <Brain className="w-4 h-4 text-muted-foreground" />
              )}
            </motion.div>
            
            {/* Live dot */}
            {isStreaming && (
              <motion.div
                className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-green-500 border border-background"
                animate={{ scale: [1, 1.3, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm truncate">{agentName}</span>
              {isStreaming && (
                <Badge className="bg-green-500/10 text-green-600 border-green-500/20 text-[10px] px-1.5 py-0 h-4">
                  <Eye className="w-2.5 h-2.5 mr-0.5" />
                  LIVE
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground truncate">
              {activeStep?.label || (isStreaming ? "Réflexion en cours..." : "En attente")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Time elapsed */}
          {elapsedTime > 0 && (
            <Badge variant="outline" className="text-xs font-mono">
              {formatTime(elapsedTime)}
            </Badge>
          )}
          
          {/* Model badge */}
          {modelUsed && (
            <Badge variant="secondary" className="text-[10px] font-mono">
              <Cpu className="w-2.5 h-2.5 mr-1" />
              {modelUsed.split("/").pop()?.slice(0, 12)}
            </Badge>
          )}

          <ChevronDown
            className={cn(
              "w-4 h-4 text-muted-foreground transition-transform",
              isExpanded && "rotate-180"
            )}
          />
        </div>
      </div>

      {/* Thinking steps */}
      <AnimatePresence>
        {isExpanded && steps.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-1.5">
              {steps.map((step, index) => (
                <motion.div
                  key={step.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={cn(
                    "flex items-start gap-2 p-2 rounded-md text-xs",
                    step.isActive && "bg-primary/10 border border-primary/20",
                    step.completedAt && step.type !== "error" && "bg-green-500/5",
                    step.type === "error" && "bg-red-500/10"
                  )}
                >
                  {/* Step icon */}
                  <div className={cn(
                    "shrink-0 mt-0.5",
                    step.isActive ? STATUS_COLORS.active : 
                    step.type === "error" ? STATUS_COLORS.error :
                    step.completedAt ? STATUS_COLORS.completed : 
                    STATUS_COLORS.pending
                  )}>
                    {step.isActive ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      STEP_ICONS[step.type] || <Zap className="w-3.5 h-3.5" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={cn(
                        "font-medium",
                        step.isActive ? "text-foreground" : "text-muted-foreground"
                      )}>
                        {step.label}
                      </span>
                      
                      {/* Agent badge for delegations */}
                      {step.delegatedTo && (
                        <Badge variant="outline" className="text-[10px] px-1 py-0 h-4">
                          → {step.delegatedTo}
                        </Badge>
                      )}
                      
                      {/* Tool badge */}
                      {step.toolName && (
                        <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4">
                          <Wrench className="w-2 h-2 mr-0.5" />
                          {step.toolName}
                        </Badge>
                      )}

                      {/* Duration */}
                      {step.completedAt && (
                        <span className="text-muted-foreground font-mono ml-auto">
                          {Math.round((step.completedAt.getTime() - step.startedAt.getTime()) / 1000)}s
                        </span>
                      )}
                    </div>
                    
                    {step.detail && (
                      <p className={cn(
                        "mt-0.5 line-clamp-2",
                        step.type === "error" ? "text-red-500" : "text-muted-foreground"
                      )}>
                        {step.detail}
                      </p>
                    )}

                    {/* Active step animation */}
                    {step.isActive && (
                      <motion.div
                        className="mt-1.5 flex items-center gap-0.5"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                      >
                        {[0, 1, 2].map(i => (
                          <motion.div
                            key={i}
                            className="w-1 h-1 rounded-full bg-primary"
                            animate={{ 
                              scale: [1, 1.5, 1],
                              opacity: [0.5, 1, 0.5],
                            }}
                            transition={{ 
                              duration: 0.8,
                              delay: i * 0.15,
                              repeat: Infinity,
                            }}
                          />
                        ))}
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty state */}
      {isExpanded && steps.length === 0 && !isStreaming && (
        <div className="px-3 pb-3">
          <div className="flex items-center justify-center py-4 text-muted-foreground text-xs">
            <Brain className="w-4 h-4 mr-2 opacity-50" />
            En attente d'une requête
          </div>
        </div>
      )}
    </motion.div>
  );
}

/**
 * Compact variant for inline usage
 */
interface CompactThinkingProps {
  step: ThinkingStep;
  agentName?: string;
  className?: string;
}

export function CompactThinkingStep({ step, agentName, className }: CompactThinkingProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-lg border bg-card text-xs",
        step.isActive && "border-primary/30 bg-primary/5",
        className
      )}
    >
      <div className={cn(
        "shrink-0",
        step.isActive ? "text-primary" : "text-muted-foreground"
      )}>
        {step.isActive ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          STEP_ICONS[step.type]
        )}
      </div>
      
      {agentName && (
        <Badge variant="secondary" className="text-[10px]">
          {agentName}
        </Badge>
      )}
      
      <span className="text-muted-foreground truncate">{step.label}</span>
      
      {step.isActive && (
        <div className="flex items-center gap-0.5 ml-auto">
          {[0, 1, 2].map(i => (
            <motion.div
              key={i}
              className="w-1 h-1 rounded-full bg-primary"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 0.6, delay: i * 0.1, repeat: Infinity }}
            />
          ))}
        </div>
      )}
    </motion.div>
  );
}
