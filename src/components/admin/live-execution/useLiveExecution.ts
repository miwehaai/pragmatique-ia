/**
 * Hook for Live Execution - EXTENDS useAgentOperationsStream
 * Adds: history fetching, tree building, replay capability
 */
import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAgentOperationsStream, type LiveOperation } from "@/hooks/useAgentOperationsStream";
import type { ExecutionStep, ExecutionTree, AgentNode, LiveExecutionFilters } from "./types";

interface UseLiveExecutionOptions {
  filters?: LiveExecutionFilters;
  enabled?: boolean;
  historyLimit?: number;
}

export function useLiveExecution(options: UseLiveExecutionOptions = {}) {
  const { filters, enabled = true, historyLimit = 100 } = options;
  const queryClient = useQueryClient();
  
  const [replayMode, setReplayMode] = useState(false);
  const [replayIndex, setReplayIndex] = useState(0);
  const [replaySpeed, setReplaySpeed] = useState(1);

  // Reuse existing streaming hook
  const stream = useAgentOperationsStream({
    agentId: filters?.agentId,
    crewId: filters?.crewId,
    clientId: filters?.clientId,
    enabled: enabled && !replayMode,
  });

  // Fetch historical operations
  const { data: history = [], isLoading: historyLoading, refetch: refetchHistory } = useQuery({
    queryKey: ["execution-history", filters],
    queryFn: async () => {
      let query = supabase
        .from("agent_operations")
        .select(`
          *,
          agents:agent_id(nom, prenom)
        `)
        .order("started_at", { ascending: false })
        .limit(historyLimit);

      if (filters?.agentId) query = query.eq("agent_id", filters.agentId);
      if (filters?.crewId) query = query.eq("crew_id", filters.crewId);
      if (filters?.clientId) query = query.eq("client_id", filters.clientId);
      if (filters?.operationType) query = query.eq("operation_type", filters.operationType);
      if (filters?.status) query = query.eq("status", filters.status);

      const { data, error } = await query;
      if (error) throw error;

      return (data || []).map((op): ExecutionStep => ({
        ...op,
        agent_name: op.agents?.prenom 
          ? `${op.agents.prenom} ${op.agents.nom}` 
          : op.agents?.nom || "Agent inconnu",
      }));
    },
    enabled,
    refetchInterval: replayMode ? false : 10000, // Refresh every 10s unless replaying
  });

  // Build execution tree from operations
  const executionTree = useMemo((): ExecutionTree => {
    const operations = replayMode 
      ? history.slice(0, replayIndex + 1) 
      : history;

    // Group by agent
    const agentGroups = new Map<string, ExecutionStep[]>();
    
    for (const op of operations) {
      const agentId = op.agent_id || "unknown";
      if (!agentGroups.has(agentId)) {
        agentGroups.set(agentId, []);
      }
      agentGroups.get(agentId)!.push(op);
    }

    // Build nodes
    const nodes: AgentNode[] = Array.from(agentGroups.entries()).map(([agentId, ops]) => {
      const latestOp = ops[0];
      const hasError = ops.some(o => o.status === "failed" || o.status === "error");
      const isActive = ops.some(o => o.status === "running" || o.status === "pending");
      const allCompleted = ops.every(o => o.status === "completed");

      return {
        id: agentId,
        name: latestOp?.agent_name || "Agent inconnu",
        role: latestOp?.operation_type || "unknown",
        status: hasError ? "error" : isActive ? "active" : allCompleted ? "completed" : "idle",
        operations: ops,
      };
    });

    // Calculate stats
    const totalOperations = operations.length;
    const completedOperations = operations.filter(o => o.status === "completed").length;
    const activeOperations = operations.filter(o => o.status === "running" || o.status === "pending").length;
    const errorOperations = operations.filter(o => o.status === "failed" || o.status === "error").length;

    return {
      root: nodes.length > 0 ? nodes[0] : null,
      totalOperations,
      completedOperations,
      activeOperations,
      errorOperations,
    };
  }, [history, replayMode, replayIndex]);

  // Timeline data (chronological)
  const timeline = useMemo(() => {
    const ops = [...history].sort((a, b) => 
      new Date(a.started_at).getTime() - new Date(b.started_at).getTime()
    );
    
    if (replayMode) {
      return ops.slice(0, replayIndex + 1);
    }
    return ops;
  }, [history, replayMode, replayIndex]);

  // Replay controls
  const startReplay = useCallback(() => {
    setReplayMode(true);
    setReplayIndex(0);
  }, []);

  const stopReplay = useCallback(() => {
    setReplayMode(false);
    setReplayIndex(0);
  }, []);

  const nextStep = useCallback(() => {
    if (replayIndex < history.length - 1) {
      setReplayIndex(prev => prev + 1);
    }
  }, [replayIndex, history.length]);

  const prevStep = useCallback(() => {
    if (replayIndex > 0) {
      setReplayIndex(prev => prev - 1);
    }
  }, [replayIndex]);

  // Auto-advance replay
  useEffect(() => {
    if (!replayMode || replayIndex >= history.length - 1) return;

    const timer = setTimeout(() => {
      nextStep();
    }, 1000 / replaySpeed);

    return () => clearTimeout(timer);
  }, [replayMode, replayIndex, replaySpeed, nextStep, history.length]);

  // Realtime subscription for live updates
  useEffect(() => {
    if (!enabled || replayMode) return;

    const channel = supabase
      .channel("live-execution-viewer")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "agent_operations",
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["execution-history"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, replayMode, queryClient]);

  return {
    // Streaming state (from useAgentOperationsStream)
    ...stream,
    
    // History
    history,
    historyLoading,
    refetchHistory,
    
    // Tree view
    executionTree,
    
    // Timeline view
    timeline,
    
    // Replay controls
    replayMode,
    replayIndex,
    replaySpeed,
    setReplaySpeed,
    startReplay,
    stopReplay,
    nextStep,
    prevStep,
    canGoNext: replayIndex < history.length - 1,
    canGoPrev: replayIndex > 0,
  };
}
