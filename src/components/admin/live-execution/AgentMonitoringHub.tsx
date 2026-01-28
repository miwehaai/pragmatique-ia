/**
 * AgentMonitoringHub - Mission Control style unified monitoring panel
 * Combines: cognitive process, tool calls, delegations, metrics
 */
import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Activity,
  Brain,
  Wrench,
  Users,
  BarChart3,
  Maximize2,
  Minimize2,
  RefreshCw,
  Eye,
  EyeOff,
  Zap,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  TrendingUp,
  Database,
  Cpu,
} from "lucide-react";
import { useLiveExecution } from "./useLiveExecution";
import { AgentMindPanel } from "./AgentMindPanel";
import { ToolCallsPanel } from "./ToolCallsPanel";
import { DelegationsPanel } from "./DelegationsPanel";
import type { LiveExecutionFilters } from "./types";

interface AgentMonitoringHubProps {
  // Context filters
  agentId?: string;
  crewId?: string;
  clientId?: string;
  agentName?: string;
  // UI options
  defaultExpanded?: boolean;
  defaultTab?: "mind" | "tools" | "delegations" | "metrics";
  showHeader?: boolean;
  compact?: boolean;
  className?: string;
}

interface MetricCard {
  label: string;
  value: string | number;
  change?: number;
  icon: React.ReactNode;
  color: string;
}

export function AgentMonitoringHub({
  agentId,
  crewId,
  clientId,
  agentName = "Agent",
  defaultExpanded = true,
  defaultTab = "mind",
  showHeader = true,
  compact = false,
  className,
}: AgentMonitoringHubProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [elapsedTime, setElapsedTime] = useState(0);

  // Build filters
  const filters: LiveExecutionFilters = useMemo(() => ({
    agentId,
    crewId,
    clientId,
  }), [agentId, crewId, clientId]);

  // Use the live execution hook
  const {
    isStreaming,
    liveSteps,
    currentOperation,
    history,
    historyLoading,
    refetchHistory,
    executionTree,
  } = useLiveExecution({ filters, enabled: isExpanded });

  // Timer for elapsed time
  useEffect(() => {
    if (!isStreaming) {
      setElapsedTime(0);
      return;
    }

    const startTime = Date.now();
    const interval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [isStreaming]);

  // Calculate metrics
  const metrics = useMemo((): MetricCard[] => {
    const totalTokens = history.reduce((sum, op) => sum + (op.tokens_used || 0), 0);
    const avgDuration = history.length > 0
      ? Math.round(history.reduce((sum, op) => sum + (op.duration_ms || 0), 0) / history.length)
      : 0;
    const successRate = history.length > 0
      ? Math.round((history.filter(op => op.status === "completed").length / history.length) * 100)
      : 0;
    const toolCalls = history.filter(op => op.operation_type === "tool_call").length;

    return [
      {
        label: "Opérations",
        value: executionTree.totalOperations,
        icon: <Activity className="w-4 h-4" />,
        color: "text-primary",
      },
      {
        label: "Tokens",
        value: totalTokens.toLocaleString(),
        icon: <Database className="w-4 h-4" />,
        color: "text-violet-500",
      },
      {
        label: "Durée moy.",
        value: `${avgDuration}ms`,
        icon: <Clock className="w-4 h-4" />,
        color: "text-amber-500",
      },
      {
        label: "Taux succès",
        value: `${successRate}%`,
        icon: <TrendingUp className="w-4 h-4" />,
        color: successRate >= 80 ? "text-green-500" : successRate >= 50 ? "text-amber-500" : "text-red-500",
      },
    ];
  }, [history, executionTree]);

  const currentModel = currentOperation?.model_used || history[0]?.model_used;
  const currentTokens = currentOperation?.tokens_used || 0;

  // Collapsed view
  if (!isExpanded) {
    return (
      <Button
        variant="outline"
        className={cn("gap-2", className)}
        onClick={() => setIsExpanded(true)}
      >
        <Eye className="w-4 h-4" />
        <span>Ouvrir le monitoring</span>
        {isStreaming && (
          <motion.span
            className="w-2 h-2 rounded-full bg-green-500"
            animate={{ opacity: [1, 0.4, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
          />
        )}
      </Button>
    );
  }

  return (
    <Card className={cn("overflow-hidden", className)}>
      {showHeader && (
        <CardHeader className={cn("pb-3", compact && "py-3")}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* Live indicator */}
              <div className="relative">
                <motion.div
                  className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center",
                    isStreaming
                      ? "bg-gradient-to-br from-green-500/20 to-emerald-500/20"
                      : "bg-muted"
                  )}
                  animate={isStreaming ? {
                    boxShadow: [
                      "0 0 0 0 rgba(34, 197, 94, 0.3)",
                      "0 0 0 10px rgba(34, 197, 94, 0)",
                    ]
                  } : {}}
                  transition={{ duration: 1.5, repeat: Infinity }}
                >
                  {isStreaming ? (
                    <motion.div
                      animate={{ scale: [1, 1.1, 1] }}
                      transition={{ duration: 1, repeat: Infinity }}
                    >
                      <Activity className="w-5 h-5 text-green-500" />
                    </motion.div>
                  ) : (
                    <Activity className="w-5 h-5 text-muted-foreground" />
                  )}
                </motion.div>
                
                {isStreaming && (
                  <motion.div
                    className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-green-500 border-2 border-background"
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 1, repeat: Infinity }}
                  />
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base">Mission Control</CardTitle>
                  {isStreaming && (
                    <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                      <motion.span
                        className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5"
                        animate={{ opacity: [1, 0.3, 1] }}
                        transition={{ duration: 1, repeat: Infinity }}
                      />
                      LIVE
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{agentName}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => refetchHistory()}
                    >
                      <RefreshCw className={cn("w-4 h-4", historyLoading && "animate-spin")} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Actualiser</TooltipContent>
                </Tooltip>
              </TooltipProvider>

              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setIsExpanded(false)}
              >
                <Minimize2 className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Quick metrics */}
          {!compact && (
            <div className="grid grid-cols-4 gap-3 mt-4">
              {metrics.map((metric, index) => (
                <motion.div
                  key={metric.label}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="flex items-center gap-2 p-2 rounded-lg bg-muted/50"
                >
                  <div className={cn("shrink-0", metric.color)}>
                    {metric.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground truncate">{metric.label}</p>
                    <p className="text-sm font-semibold">{metric.value}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </CardHeader>
      )}

      <CardContent className={cn("p-0", !showHeader && "pt-4")}>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
          <div className="px-4 border-b">
            <TabsList className="h-10 w-full justify-start bg-transparent p-0 gap-0">
              <TabsTrigger
                value="mind"
                className="relative h-10 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4"
              >
                <Brain className="w-4 h-4 mr-2" />
                Pensée
                {isStreaming && (
                  <motion.div
                    className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-green-500"
                    animate={{ opacity: [1, 0.3, 1] }}
                    transition={{ duration: 1, repeat: Infinity }}
                  />
                )}
              </TabsTrigger>
              <TabsTrigger
                value="tools"
                className="relative h-10 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4"
              >
                <Wrench className="w-4 h-4 mr-2" />
                Outils
                {history.filter(op => op.operation_type === "tool_call" && op.status === "running").length > 0 && (
                  <motion.div
                    className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-blue-500"
                    animate={{ opacity: [1, 0.3, 1] }}
                    transition={{ duration: 1, repeat: Infinity }}
                  />
                )}
              </TabsTrigger>
              <TabsTrigger
                value="delegations"
                className="relative h-10 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4"
              >
                <Users className="w-4 h-4 mr-2" />
                Délégations
              </TabsTrigger>
              <TabsTrigger
                value="metrics"
                className="h-10 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4"
              >
                <BarChart3 className="w-4 h-4 mr-2" />
                Métriques
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="mind" className="m-0">
            <AgentMindPanel
              currentStep={history[0]}
              liveSteps={liveSteps}
              isStreaming={isStreaming}
              elapsedTime={elapsedTime}
              tokensUsed={currentTokens}
              modelUsed={currentModel}
              className="border-0 rounded-none"
            />
          </TabsContent>

          <TabsContent value="tools" className="m-0 p-4">
            <ToolCallsPanel operations={history} />
          </TabsContent>

          <TabsContent value="delegations" className="m-0 p-4">
            <DelegationsPanel
              operations={history}
              orchestratorName={agentName}
            />
          </TabsContent>

          <TabsContent value="metrics" className="m-0 p-4">
            <div className="space-y-4">
              {/* Summary stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20">
                  <div className="flex items-center gap-2 text-green-600 mb-2">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="text-sm font-medium">Succès</span>
                  </div>
                  <p className="text-2xl font-bold">{executionTree.completedOperations}</p>
                </div>
                
                <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20">
                  <div className="flex items-center gap-2 text-blue-600 mb-2">
                    <Loader2 className="w-5 h-5" />
                    <span className="text-sm font-medium">En cours</span>
                  </div>
                  <p className="text-2xl font-bold">{executionTree.activeOperations}</p>
                </div>
                
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20">
                  <div className="flex items-center gap-2 text-red-600 mb-2">
                    <XCircle className="w-5 h-5" />
                    <span className="text-sm font-medium">Erreurs</span>
                  </div>
                  <p className="text-2xl font-bold">{executionTree.errorOperations}</p>
                </div>
                
                <div className="p-4 rounded-xl bg-violet-500/10 border border-violet-500/20">
                  <div className="flex items-center gap-2 text-violet-600 mb-2">
                    <Zap className="w-5 h-5" />
                    <span className="text-sm font-medium">Total</span>
                  </div>
                  <p className="text-2xl font-bold">{executionTree.totalOperations}</p>
                </div>
              </div>

              {/* Model usage */}
              {currentModel && (
                <div className="p-4 rounded-xl border bg-muted/30">
                  <div className="flex items-center gap-2 mb-3">
                    <Cpu className="w-5 h-5 text-primary" />
                    <span className="font-medium">Modèle utilisé</span>
                  </div>
                  <Badge variant="outline" className="text-sm font-mono">
                    {currentModel}
                  </Badge>
                </div>
              )}

              {/* Operations by type */}
              <div className="p-4 rounded-xl border bg-muted/30">
                <h4 className="font-medium mb-3">Répartition par type</h4>
                <div className="space-y-2">
                  {Object.entries(
                    history.reduce((acc, op) => {
                      acc[op.operation_type] = (acc[op.operation_type] || 0) + 1;
                      return acc;
                    }, {} as Record<string, number>)
                  ).map(([type, count]) => (
                    <div key={type} className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground capitalize">{type}</span>
                      <Badge variant="secondary">{count}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
