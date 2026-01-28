/**
 * LiveExecutionViewer - Main unified component for live agent execution visualization
 * 
 * DESIGN PRINCIPLES:
 * - Reuses existing hooks (useAgentOperationsStream)
 * - Reuses existing components (LiveOperationsPanel patterns)
 * - Extends agent_operations table via JSONB (no new tables)
 * - Modular, optional, non-blocking
 */
import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Activity, Clock, List, GitBranch, Play, History, Filter,
  Loader2, CheckCircle2, XCircle, AlertTriangle, RefreshCw,
  Eye, EyeOff, Maximize2, Minimize2, Bot, Users
} from "lucide-react";
import { useLiveExecution } from "./useLiveExecution";
import { ExecutionTimeline } from "./ExecutionTimeline";
import { ExecutionTreeView } from "./ExecutionTreeView";
import { ReplayControls } from "./ReplayControls";
import { LiveOperationsPanel } from "@/components/chat/LiveOperationsPanel";
import type { ExecutionStep, ViewMode, LiveExecutionFilters } from "./types";

interface LiveExecutionViewerProps {
  // Context filters
  agentId?: string;
  crewId?: string;
  clientId?: string;
  // UI options
  defaultExpanded?: boolean;
  showHeader?: boolean;
  showFilters?: boolean;
  className?: string;
  // Callbacks
  onStepSelect?: (step: ExecutionStep) => void;
}

export function LiveExecutionViewer({
  agentId,
  crewId,
  clientId,
  defaultExpanded = true,
  showHeader = true,
  showFilters = true,
  className,
  onStepSelect,
}: LiveExecutionViewerProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("live");
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [selectedStep, setSelectedStep] = useState<ExecutionStep | null>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [operationTypeFilter, setOperationTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Build filters
  const filters: LiveExecutionFilters = useMemo(() => ({
    agentId,
    crewId,
    clientId,
    operationType: operationTypeFilter !== "all" ? operationTypeFilter : undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
  }), [agentId, crewId, clientId, operationTypeFilter, statusFilter]);

  // Use the live execution hook
  const {
    isStreaming,
    liveSteps,
    currentOperation,
    history,
    historyLoading,
    refetchHistory,
    executionTree,
    timeline,
    replayMode,
    replayIndex,
    replaySpeed,
    setReplaySpeed,
    startReplay,
    stopReplay,
    nextStep,
    prevStep,
    canGoNext,
    canGoPrev,
  } = useLiveExecution({ filters, enabled: isExpanded });

  // Handle step selection
  const handleStepClick = (step: ExecutionStep) => {
    setSelectedStep(step);
    onStepSelect?.(step);
  };

  // Get unique operation types for filter
  const operationTypes = useMemo(() => {
    const types = new Set(history.map(h => h.operation_type));
    return Array.from(types);
  }, [history]);

  // Stats
  const stats = {
    total: executionTree.totalOperations,
    completed: executionTree.completedOperations,
    active: executionTree.activeOperations,
    errors: executionTree.errorOperations,
  };

  if (!isExpanded) {
    // Collapsed mini-view
    return (
      <Button
        variant="outline"
        className={cn("gap-2", className)}
        onClick={() => setIsExpanded(true)}
      >
        <Eye className="w-4 h-4" />
        <span>Ouvrir le moniteur live</span>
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
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={cn(
                "w-10 h-10 rounded-lg flex items-center justify-center",
                isStreaming ? "bg-green-500/10" : "bg-muted"
              )}>
                {isStreaming ? (
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  >
                    <Activity className="w-5 h-5 text-green-500" />
                  </motion.div>
                ) : (
                  <Activity className="w-5 h-5 text-muted-foreground" />
                )}
              </div>
              <div>
                <CardTitle className="flex items-center gap-2">
                  Exécution Live
                  {isStreaming && (
                    <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20">
                      <motion.span
                        className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5"
                        animate={{ opacity: [1, 0.3, 1] }}
                        transition={{ duration: 1, repeat: Infinity }}
                      />
                      LIVE
                    </Badge>
                  )}
                  {replayMode && (
                    <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20">
                      <History className="w-3 h-3 mr-1" />
                      REPLAY
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  Visualisation temps réel des opérations agents
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => refetchHistory()}>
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

          {/* Stats bar */}
          <div className="flex items-center gap-4 mt-3 pt-3 border-t">
            <div className="flex items-center gap-1.5 text-sm">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <span className="font-medium">{stats.completed}</span>
              <span className="text-muted-foreground">terminés</span>
            </div>
            {stats.active > 0 && (
              <div className="flex items-center gap-1.5 text-sm">
                <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                <span className="font-medium">{stats.active}</span>
                <span className="text-muted-foreground">en cours</span>
              </div>
            )}
            {stats.errors > 0 && (
              <div className="flex items-center gap-1.5 text-sm">
                <XCircle className="w-4 h-4 text-red-500" />
                <span className="font-medium">{stats.errors}</span>
                <span className="text-muted-foreground">erreurs</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-sm ml-auto text-muted-foreground">
              <Clock className="w-4 h-4" />
              <span>{stats.total} opérations</span>
            </div>
          </div>
        </CardHeader>
      )}

      <CardContent className="p-0">
        {/* View mode tabs */}
        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
          <div className="px-4 pt-2 border-b">
            <div className="flex items-center justify-between">
              <TabsList className="h-9">
                <TabsTrigger value="live" className="text-xs gap-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  Live
                </TabsTrigger>
                <TabsTrigger value="timeline" className="text-xs gap-1.5">
                  <List className="w-3.5 h-3.5" />
                  Timeline
                </TabsTrigger>
                <TabsTrigger value="tree" className="text-xs gap-1.5">
                  <GitBranch className="w-3.5 h-3.5" />
                  Arbre
                </TabsTrigger>
              </TabsList>

              {showFilters && (
                <div className="flex items-center gap-2">
                  <Select value={operationTypeFilter} onValueChange={setOperationTypeFilter}>
                    <SelectTrigger className="h-8 w-[140px] text-xs">
                      <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tous les types</SelectItem>
                      {operationTypes.map(type => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="h-8 w-[120px] text-xs">
                      <SelectValue placeholder="Statut" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tous</SelectItem>
                      <SelectItem value="completed">Terminés</SelectItem>
                      <SelectItem value="running">En cours</SelectItem>
                      <SelectItem value="failed">Échecs</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>

          {/* Live view - reuses LiveOperationsPanel */}
          <TabsContent value="live" className="mt-0 p-4">
            <LiveOperationsPanel
              isStreaming={isStreaming}
              isExpanded={true}
              onToggleExpand={() => {}}
              liveSteps={liveSteps}
              currentLabel={currentOperation?.operation_type || "En attente..."}
            />

            {/* Quick history preview */}
            {!isStreaming && history.length > 0 && (
              <div className="mt-4 pt-4 border-t">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-muted-foreground">
                    Dernières opérations
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7"
                    onClick={startReplay}
                  >
                    <Play className="w-3 h-3 mr-1" />
                    Rejouer
                  </Button>
                </div>
                <ExecutionTimeline
                  steps={history.slice(0, 5)}
                  onStepClick={handleStepClick}
                  className="max-h-[200px]"
                />
              </div>
            )}
          </TabsContent>

          {/* Timeline view */}
          <TabsContent value="timeline" className="mt-0">
            {replayMode && (
              <ReplayControls
                isReplaying={replayMode}
                currentIndex={replayIndex}
                totalSteps={history.length}
                speed={replaySpeed}
                canGoNext={canGoNext}
                canGoPrev={canGoPrev}
                onStart={startReplay}
                onStop={stopReplay}
                onNext={nextStep}
                onPrev={prevStep}
                onSpeedChange={setReplaySpeed}
                className="mx-4 mt-4"
              />
            )}
            <ExecutionTimeline
              steps={replayMode ? timeline : history}
              activeStepId={replayMode ? history[replayIndex]?.id : undefined}
              highlightedAgentId={selectedStep?.agent_id || undefined}
              onStepClick={handleStepClick}
            />
            {!replayMode && history.length > 0 && (
              <div className="p-4 pt-0">
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={startReplay}
                >
                  <Play className="w-3.5 h-3.5 mr-2" />
                  Rejouer l'exécution
                </Button>
              </div>
            )}
          </TabsContent>

          {/* Tree view */}
          <TabsContent value="tree" className="mt-0">
            {replayMode && (
              <ReplayControls
                isReplaying={replayMode}
                currentIndex={replayIndex}
                totalSteps={history.length}
                speed={replaySpeed}
                canGoNext={canGoNext}
                canGoPrev={canGoPrev}
                onStart={startReplay}
                onStop={stopReplay}
                onNext={nextStep}
                onPrev={prevStep}
                onSpeedChange={setReplaySpeed}
                className="mx-4 mt-4"
              />
            )}
            <ExecutionTreeView
              steps={replayMode ? timeline : history}
              highlightedStepId={selectedStep?.id}
              onStepClick={handleStepClick}
            />
          </TabsContent>
        </Tabs>

        {/* Step detail panel */}
        <AnimatePresence>
          {selectedStep && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t bg-muted/20"
            >
              <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-sm">Détails de l'opération</h4>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7"
                    onClick={() => setSelectedStep(null)}
                  >
                    <EyeOff className="w-3 h-3" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-muted-foreground">Type:</span>
                    <span className="ml-2 font-medium">{selectedStep.operation_type}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Agent:</span>
                    <span className="ml-2 font-medium">{selectedStep.agent_name}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Durée:</span>
                    <span className="ml-2 font-medium">{selectedStep.duration_ms || "N/A"}ms</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Tokens:</span>
                    <span className="ml-2 font-medium">{selectedStep.tokens_used || "N/A"}</span>
                  </div>
                </div>
                {selectedStep.error_message && (
                  <div className="mt-3 p-2 bg-red-500/10 text-red-600 rounded text-xs">
                    <strong>Erreur:</strong> {selectedStep.error_message}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
