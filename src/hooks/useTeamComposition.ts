import { useMemo } from "react";

export type AgentType = "orchestrator" | "specialist";

export interface TeamCompositionAgent {
  id?: string;
  nom_agent?: string;
  nom?: string;
  agent_type: AgentType;
}

export interface TeamCompositionResult {
  isValid: boolean;
  orchestratorCount: number;
  specialistCount: number;
  errors: string[];
  warnings: string[];
  orchestrator: TeamCompositionAgent | null;
  specialists: TeamCompositionAgent[];
}

/**
 * Hook pour valider la composition d'une équipe IA
 * Règles: exactement 1 orchestrateur + au moins 1 spécialiste
 */
export function useTeamComposition(agents: TeamCompositionAgent[]): TeamCompositionResult {
  return useMemo(() => {
    const orchestrators = agents.filter(a => a.agent_type === "orchestrator");
    const specialists = agents.filter(a => a.agent_type === "specialist");
    
    const errors: string[] = [];
    const warnings: string[] = [];
    
    if (orchestrators.length === 0) {
      errors.push("L'équipe doit avoir exactement 1 orchestrateur");
    } else if (orchestrators.length > 1) {
      errors.push("L'équipe ne peut avoir qu'un seul orchestrateur");
    }
    
    if (specialists.length === 0) {
      errors.push("L'équipe doit avoir au moins 1 spécialiste");
    }
    
    if (specialists.length > 10) {
      warnings.push("Attention: plus de 10 spécialistes peut ralentir l'exécution");
    }
    
    return {
      isValid: orchestrators.length === 1 && specialists.length >= 1,
      orchestratorCount: orchestrators.length,
      specialistCount: specialists.length,
      errors,
      warnings,
      orchestrator: orchestrators[0] || null,
      specialists,
    };
  }, [agents]);
}

/**
 * Valide si un agent peut être retiré d'une équipe
 */
export function canRemoveAgent(
  agents: TeamCompositionAgent[],
  agentToRemove: TeamCompositionAgent
): { canRemove: boolean; reason?: string } {
  const remaining = agents.filter(a => a !== agentToRemove);
  const orchestrators = remaining.filter(a => a.agent_type === "orchestrator");
  const specialists = remaining.filter(a => a.agent_type === "specialist");
  
  if (agentToRemove.agent_type === "orchestrator" && orchestrators.length === 0) {
    return { canRemove: false, reason: "Impossible de retirer l'unique orchestrateur" };
  }
  
  if (agentToRemove.agent_type === "specialist" && specialists.length === 0) {
    return { canRemove: false, reason: "Impossible de retirer le dernier spécialiste" };
  }
  
  return { canRemove: true };
}

/**
 * Badge couleur selon le type d'agent
 */
export function getAgentTypeBadgeColor(agentType: AgentType): string {
  return agentType === "orchestrator" 
    ? "bg-purple-500 text-white" 
    : "bg-blue-500 text-white";
}

/**
 * Libellé du type d'agent
 */
export function getAgentTypeLabel(agentType: AgentType): string {
  return agentType === "orchestrator" ? "Orchestrateur" : "Spécialiste";
}
