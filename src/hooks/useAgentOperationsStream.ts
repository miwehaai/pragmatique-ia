import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface LiveOperation {
  id: string;
  operation_type: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  tool_name: string | null;
  endpoint_called: string | null;
  model_used: string | null;
  tokens_used: number | null;
  error_message: string | null;
  input_data: Record<string, any> | null;
  output_data: Record<string, any> | null;
  agent_id: string | null;
  crew_id: string | null;
  client_id: string | null;
}

export interface LiveStep {
  id: string;
  type: "thinking" | "searching" | "generating" | "processing" | "complete" | "error";
  label: string;
  detail?: string;
  startedAt: Date;
  completedAt?: Date;
  isActive: boolean;
}

interface UseAgentOperationsStreamOptions {
  agentId?: string;
  crewId?: string;
  clientId?: string;
  enabled?: boolean;
}

const OPERATION_TYPE_LABELS: Record<string, { type: LiveStep["type"]; label: string }> = {
  chat: { type: "thinking", label: "Réflexion en cours" },
  generation: { type: "generating", label: "Génération de contenu" },
  image_generation: { type: "generating", label: "Génération d'image" },
  search: { type: "searching", label: "Recherche en cours" },
  tool_call: { type: "processing", label: "Exécution d'outil" },
  file_analysis: { type: "processing", label: "Analyse de fichier" },
  delegation: { type: "processing", label: "Délégation à un agent" },
};

export function useAgentOperationsStream(options: UseAgentOperationsStreamOptions = {}) {
  const { agentId, crewId, clientId, enabled = true } = options;
  
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentOperation, setCurrentOperation] = useState<LiveOperation | null>(null);
  const [liveSteps, setLiveSteps] = useState<LiveStep[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const stepIdCounter = useRef(0);

  const generateStepId = useCallback(() => {
    stepIdCounter.current += 1;
    return `step-${Date.now()}-${stepIdCounter.current}`;
  }, []);

  // Add a new step to the live view
  const addStep = useCallback((
    type: LiveStep["type"],
    label: string,
    detail?: string
  ) => {
    const step: LiveStep = {
      id: generateStepId(),
      type,
      label,
      detail,
      startedAt: new Date(),
      isActive: type !== "complete" && type !== "error",
    };
    
    setLiveSteps(prev => {
      // Mark previous steps as inactive
      const updated = prev.map(s => ({ ...s, isActive: false }));
      return [...updated, step];
    });
    
    return step.id;
  }, [generateStepId]);

  // Complete a step
  const completeStep = useCallback((stepId: string) => {
    setLiveSteps(prev => 
      prev.map(s => 
        s.id === stepId 
          ? { ...s, isActive: false, completedAt: new Date() } 
          : s
      )
    );
  }, []);

  // Clear all steps
  const clearSteps = useCallback(() => {
    setLiveSteps([]);
    setCurrentOperation(null);
    setIsStreaming(false);
  }, []);

  // Start streaming (called when operation begins)
  const startStreaming = useCallback((operationType?: string) => {
    setIsStreaming(true);
    setIsExpanded(true);
    setLiveSteps([]);
    
    const config = operationType 
      ? OPERATION_TYPE_LABELS[operationType] || { type: "thinking" as const, label: "Traitement en cours" }
      : { type: "thinking" as const, label: "Initialisation" };
    
    addStep(config.type, config.label);
  }, [addStep]);

  // Stop streaming
  const stopStreaming = useCallback((success: boolean = true) => {
    setIsStreaming(false);
    if (success) {
      addStep("complete", "Terminé");
    } else {
      addStep("error", "Erreur");
    }
  }, [addStep]);

  // Subscribe to realtime updates
  useEffect(() => {
    if (!enabled) return;

    // Build filter conditions
    const filters: string[] = [];
    if (agentId) filters.push(`agent_id=eq.${agentId}`);
    if (crewId) filters.push(`crew_id=eq.${crewId}`);
    if (clientId) filters.push(`client_id=eq.${clientId}`);

    // Only subscribe if we have at least one filter
    if (filters.length === 0) return;

    const channel = supabase
      .channel("agent-operations-live")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "agent_operations",
          filter: filters.join(","),
        },
        (payload) => {
          const operation = payload.new as LiveOperation;
          setCurrentOperation(operation);
          
          // Auto-start streaming for new operations
          if (operation.status === "pending" || operation.status === "running") {
            startStreaming(operation.operation_type);
            
            // Add detail about the operation
            const config = OPERATION_TYPE_LABELS[operation.operation_type];
            if (operation.tool_name) {
              addStep("processing", `Outil: ${operation.tool_name}`);
            }
            if (operation.endpoint_called) {
              addStep("searching", `Appel: ${operation.endpoint_called}`);
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "agent_operations",
          filter: filters.join(","),
        },
        (payload) => {
          const operation = payload.new as LiveOperation;
          setCurrentOperation(operation);
          
          // Check for completion
          if (operation.status === "completed") {
            stopStreaming(true);
          } else if (operation.status === "failed" || operation.status === "error") {
            stopStreaming(false);
            if (operation.error_message) {
              addStep("error", "Erreur", operation.error_message);
            }
          } else if (operation.status === "running") {
            // Add intermediate steps based on output_data
            const output = operation.output_data as Record<string, any> | null;
            if (output?.step) {
              addStep("processing", output.step, output.detail);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, agentId, crewId, clientId, startStreaming, stopStreaming, addStep]);

  return {
    isStreaming,
    isExpanded,
    setIsExpanded,
    currentOperation,
    liveSteps,
    startStreaming,
    stopStreaming,
    addStep,
    completeStep,
    clearSteps,
  };
}
