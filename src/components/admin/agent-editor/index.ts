// Agent Unified Editor - Structure simplifiée
// Templates: 4 onglets (Identité, Modèles & Capacités, Mémoire, Raisonnement)
// Déployés: 5 onglets (+ Déploiement runtime)

export { AgentUnifiedEditor } from "./AgentUnifiedEditor";
export type { AgentFormData, GpuModel, AgentModelConfig } from "./AgentUnifiedEditor";

// Tab components
export { IdentityRoleTab } from "./tabs/IdentityRoleTab";
export { ModelsCapabilitiesTab } from "./tabs/ModelsCapabilitiesTab";
export { MemoryKnowledgeTab } from "./tabs/MemoryKnowledgeTab";
export { ReasoningOrchestrationTab } from "./tabs/ReasoningOrchestrationTab";
export { RuntimeDeploymentTab } from "./tabs/RuntimeDeploymentTab";
export type { DeploymentInfo } from "./tabs/RuntimeDeploymentTab";
