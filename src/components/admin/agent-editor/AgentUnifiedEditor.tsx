import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Json } from "@/integrations/supabase/types";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot, Brain, Cpu, Rocket,
  Save, X, Loader2, AlertTriangle
} from "lucide-react";

// Import tab components - Nouvelle structure simplifiée
import { IdentityRoleTab } from "./tabs/IdentityRoleTab";
import { ModelsCapabilitiesTab } from "./tabs/ModelsCapabilitiesTab";
import { MemoryKnowledgeTab } from "./tabs/MemoryKnowledgeTab";
import { AdvancedReasoningTab } from "./tabs/AdvancedReasoningTab";
import { RuntimeDeploymentTab } from "./tabs/RuntimeDeploymentTab";
import { LiveActivityMonitor } from "./tabs/LiveActivityMonitor";
import { Activity, Sparkles } from "lucide-react";

// Types
export interface GpuModel {
  id: string;
  code: string;
  nom: string;
  modality: "text" | "vision" | "image" | "video" | "audio";
  model_name: string;
  default_params: Record<string, unknown>;
  is_active: boolean;
}

export interface AgentModelConfig {
  model_id: string;
  is_primary: boolean;
  custom_params: Record<string, unknown> & {
    temperature?: number;
    max_tokens?: number;  // maps to num_predict in Ollama
    num_ctx?: number;     // Ollama context window size
    capability?: string;
  };
  timeout_seconds: number;
  gpu_priority: number;
}

export interface AgentFormData {
  // Identity
  id?: string;
  nom: string;
  prenom: string | null;
  description: string | null;
  agent_type: "orchestrator" | "specialist";
  parent_agent_id: string | null;
  domaine_fonctionnel: string | null;
  actif: boolean;
  
  // CrewAI
  role_crewai: string | null;
  goal_crewai: string | null;
  backstory_crewai: string | null;
  instructions: string | null;
  mission: string | null;
  tools_crewai: string[];
  allow_delegation: boolean;
  max_iter: number;
  max_rpm: number;
  
  // Multimodal / Capacités
  vision_enabled: boolean;
  vision_model: string | null;
  image_generation_enabled: boolean;
  video_generation_enabled: boolean;
  modalities: string[];
  model_configs: AgentModelConfig[];
  
  // Memory
  use_memory: boolean;
  memory_type: "short_term" | "long_term" | "hybrid";
  memory_config: Record<string, unknown>;
  memory_sharing: "private" | "team" | "global";
  learning_enabled: boolean;
  learning_config: Record<string, unknown>;
  knowledge_sources: string[];
  
  // Workflow / Raisonnement
  workflow_config: {
    process_type: "sequential" | "hierarchical" | "parallel";
    steps: string[];
    allow_loops: boolean;
    max_iterations: number;
    human_in_the_loop: boolean;
    delegation_enabled: boolean;
    // Advanced reasoning
    reasoning_mode?: "direct" | "chain_of_thought" | "self_reflection" | "deep_reasoning";
    thinking_budget?: number;
    enable_self_critique?: boolean;
    critique_iterations?: number;
    chain_of_thought_prompt?: string;
    show_reasoning?: boolean;
  };
  
  // Deployment (runtime only, read from deployments)
  deployment_config: {
    environment: "sovereign" | "cloud" | "hybrid";
    concurrency_limit: number;
    auto_scaling: boolean;
    versioning_enabled: boolean;
    rollback_enabled: boolean;
  };
  
  // Security / Guardrails
  guardrails_config: {
    forbidden_actions: string[];
    confidence_threshold: number;
    require_human_validation: boolean;
    mandatory_logs: boolean;
    max_autonomous_actions: number;
  };
}

// Onglets pour TEMPLATES (design-time)
const TEMPLATE_TABS = [
  { id: "identity", label: "Identité & Rôle", icon: Bot },
  { id: "models", label: "Modèles & Capacités", icon: Cpu },
  { id: "memory", label: "Mémoire & Connaissances", icon: Brain },
  { id: "reasoning", label: "Raisonnement avancé", icon: Sparkles },
];

// Onglets additionnels pour DÉPLOYÉS (runtime)
const DEPLOYED_TABS = [
  { id: "deployment", label: "🚀 Déploiement", icon: Rocket },
  { id: "activity", label: "📊 Activité live", icon: Activity },
];

interface AgentUnifiedEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agentId?: string | null;
  deploymentId?: string | null; // Si fourni, c'est un agent déployé
  onSave?: (agent: AgentFormData) => void;
}

const defaultFormData: AgentFormData = {
  nom: "",
  prenom: null,
  description: null,
  agent_type: "specialist",
  parent_agent_id: null,
  domaine_fonctionnel: null,
  actif: true,
  role_crewai: null,
  goal_crewai: null,
  backstory_crewai: null,
  instructions: null,
  mission: null,
  tools_crewai: [],
  allow_delegation: true,
  max_iter: 10,
  max_rpm: 60,
  vision_enabled: false,
  vision_model: "blackllava:latest",
  image_generation_enabled: false,
  video_generation_enabled: false,
  modalities: ["text"],
  model_configs: [],
  use_memory: true,
  memory_type: "long_term",
  memory_config: { max_context_tokens: 8000, retention_days: 90 },
  memory_sharing: "private",
  learning_enabled: true,
  learning_config: { auto_improve: true, track_success_patterns: true },
  knowledge_sources: [],
  workflow_config: {
    process_type: "sequential",
    steps: ["reasoning", "output"],
    allow_loops: false,
    max_iterations: 3,
    human_in_the_loop: false,
    delegation_enabled: true,
    // Advanced reasoning defaults - Chain-of-Thought par défaut
    reasoning_mode: "chain_of_thought",
    thinking_budget: 5,
    enable_self_critique: false,
    critique_iterations: 2,
    chain_of_thought_prompt: "",
    show_reasoning: false,
  },
  deployment_config: {
    environment: "sovereign",
    concurrency_limit: 2,
    auto_scaling: false,
    versioning_enabled: true,
    rollback_enabled: true,
  },
  guardrails_config: {
    forbidden_actions: [],
    confidence_threshold: 0.8,
    require_human_validation: false,
    mandatory_logs: true,
    max_autonomous_actions: 5,
  },
};

export function AgentUnifiedEditor({
  open,
  onOpenChange,
  agentId,
  deploymentId,
  onSave,
}: AgentUnifiedEditorProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("identity");
  const [formData, setFormData] = useState<AgentFormData>(defaultFormData);
  const [hasChanges, setHasChanges] = useState(false);

  const isEditing = !!agentId;
  const isDeployed = !!deploymentId;

  // Déterminer les onglets à afficher selon le contexte
  const availableTabs = isDeployed 
    ? [...TEMPLATE_TABS, ...DEPLOYED_TABS] 
    : TEMPLATE_TABS;

  // Fetch GPU models
  const { data: gpuModels = [] } = useQuery({
    queryKey: ["gpu-models"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("gpu_models")
        .select("*")
        .eq("is_active", true);
      if (error) throw error;
      return data as GpuModel[];
    },
    enabled: open,
  });

  // Fetch existing agent if editing (from agents table for templates)
  const { data: existingAgent, isLoading: loadingAgent } = useQuery({
    queryKey: ["agent-editor", agentId],
    queryFn: async () => {
      if (!agentId) return null;
      const { data, error } = await supabase
        .from("agents")
        .select("*")
        .eq("id", agentId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: open && !!agentId && !deploymentId,
  });

  // Fetch deployed agent data if editing a deployment
  const { data: deployedAgent, isLoading: loadingDeployedAgent } = useQuery({
    queryKey: ["deployed-agent-editor", deploymentId],
    queryFn: async () => {
      if (!deploymentId) return null;
      const { data, error } = await supabase
        .from("agent_deployments")
        .select("*")
        .eq("id", deploymentId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: open && !!deploymentId,
  });

  // Fetch deployment info if deployed
  const { data: deploymentInfo } = useQuery({
    queryKey: ["agent-deployment-info", deploymentId],
    queryFn: async () => {
      if (!deploymentId) return null;
      const { data, error } = await supabase
        .from("agent_deployments")
        .select("*")
        .eq("id", deploymentId)
        .single();
      if (error) throw error;
      
      // Mapper les données du déploiement avec types explicites
      const status: "running" | "paused" | "stopped" = 
        (data.status === "deployed" || data.status === "internal") ? "running" : "paused";
      
      return {
        id: data.id,
        status,
        environment: "sovereign" as const,
        mode: "sovereign" as const,
        concurrency_limit: 2,
        gpu_priority: 1,
        models_used: ["Mistral 7B"],
        agent_version: data.source_version || "1.0.0",
        models_version: "latest",
        deployed_at: data.deployed_at || data.created_at || new Date().toISOString(),
        endpoint_url: data.endpoint_url,
      };
    },
    enabled: open && !!deploymentId,
  });

  // Fetch model configs for agent
  const { data: modelConfigs = [] } = useQuery({
    queryKey: ["agent-model-configs", agentId],
    queryFn: async () => {
      if (!agentId) return [];
      const { data, error } = await supabase
        .from("agent_model_configs")
        .select("*")
        .eq("agent_id", agentId);
      if (error) throw error;
      return data;
    },
    enabled: open && !!agentId,
  });

  // Fetch parent agents for hierarchy
  const { data: parentAgents = [] } = useQuery({
    queryKey: ["parent-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select("id, nom, prenom, agent_type")
        .eq("actif", true)
        .order("nom");
      if (error) throw error;
      return data;
    },
    enabled: open,
  });

  // Populate form when editing a template
  useEffect(() => {
    if (existingAgent && !deploymentId) {
      setFormData({
        id: existingAgent.id,
        nom: existingAgent.nom,
        prenom: existingAgent.prenom,
        description: existingAgent.description,
        agent_type: existingAgent.agent_type as "orchestrator" | "specialist",
        parent_agent_id: existingAgent.parent_agent_id,
        domaine_fonctionnel: existingAgent.domaine_fonctionnel,
        actif: existingAgent.actif ?? true,
        role_crewai: existingAgent.role_crewai,
        goal_crewai: existingAgent.goal_crewai,
        backstory_crewai: existingAgent.backstory_crewai,
        instructions: existingAgent.instructions,
        mission: existingAgent.mission,
        tools_crewai: Array.isArray(existingAgent.tools_crewai) ? (existingAgent.tools_crewai as string[]) : [],
        allow_delegation: existingAgent.allow_delegation ?? true,
        max_iter: existingAgent.max_iter ?? 10,
        max_rpm: existingAgent.max_rpm ?? 60,
        vision_enabled: existingAgent.vision_enabled ?? false,
        vision_model: existingAgent.vision_model,
        image_generation_enabled: existingAgent.image_generation_enabled ?? false,
        video_generation_enabled: existingAgent.video_generation_enabled ?? false,
        modalities: Array.isArray(existingAgent.modalities) ? (existingAgent.modalities as string[]) : ["text"],
        model_configs: modelConfigs.map(mc => ({
          model_id: mc.model_id,
          is_primary: mc.is_primary ?? false,
          custom_params: (mc.custom_params as Record<string, unknown>) || {},
          timeout_seconds: mc.timeout_seconds ?? 120,
          gpu_priority: mc.gpu_priority ?? 1,
        })),
        use_memory: existingAgent.use_memory ?? true,
        memory_type: (existingAgent.memory_type as "short_term" | "long_term" | "hybrid") ?? "long_term",
        memory_config: (existingAgent.memory_config as Record<string, unknown>) || {},
        memory_sharing: (existingAgent.memory_sharing as "private" | "team" | "global") ?? "private",
        learning_enabled: existingAgent.learning_enabled ?? true,
        learning_config: (existingAgent.learning_config as Record<string, unknown>) || {},
        knowledge_sources: Array.isArray(existingAgent.knowledge_sources) ? (existingAgent.knowledge_sources as string[]) : [],
        workflow_config: (existingAgent.workflow_config as AgentFormData["workflow_config"]) || defaultFormData.workflow_config,
        deployment_config: (existingAgent.deployment_config as AgentFormData["deployment_config"]) || defaultFormData.deployment_config,
        guardrails_config: (existingAgent.guardrails_config as AgentFormData["guardrails_config"]) || defaultFormData.guardrails_config,
      });
      setHasChanges(false);
    } else if (!agentId && !deploymentId) {
      setFormData(defaultFormData);
      setHasChanges(false);
    }
  }, [existingAgent, modelConfigs, agentId, deploymentId]);

  // Populate form when editing a deployed agent
  useEffect(() => {
    if (deployedAgent && deploymentId) {
      setFormData({
        id: deployedAgent.id,
        nom: deployedAgent.nom,
        prenom: deployedAgent.prenom,
        description: deployedAgent.description,
        agent_type: deployedAgent.agent_type as "orchestrator" | "specialist",
        parent_agent_id: deployedAgent.parent_deployment_id,
        domaine_fonctionnel: deployedAgent.domaine_fonctionnel,
        actif: deployedAgent.actif ?? true,
        role_crewai: deployedAgent.role_crewai,
        goal_crewai: deployedAgent.goal_crewai,
        backstory_crewai: deployedAgent.backstory_crewai,
        instructions: deployedAgent.instructions,
        mission: deployedAgent.mission,
        tools_crewai: Array.isArray(deployedAgent.tools_crewai) ? (deployedAgent.tools_crewai as string[]) : [],
        allow_delegation: deployedAgent.allow_delegation ?? true,
        max_iter: deployedAgent.max_iter ?? 10,
        max_rpm: deployedAgent.max_rpm ?? 60,
        vision_enabled: deployedAgent.vision_enabled ?? false,
        vision_model: deployedAgent.vision_model,
        image_generation_enabled: deployedAgent.image_generation_enabled ?? false,
        video_generation_enabled: false,
        modalities: Array.isArray(deployedAgent.modalities) ? (deployedAgent.modalities as string[]) : ["text"],
        model_configs: [],
        use_memory: deployedAgent.use_memory ?? true,
        memory_type: (deployedAgent.memory_type as "short_term" | "long_term" | "hybrid") ?? "long_term",
        memory_config: (deployedAgent.memory_config as Record<string, unknown>) || {},
        memory_sharing: "private",
        learning_enabled: deployedAgent.learning_enabled ?? true,
        learning_config: (deployedAgent.learning_config as Record<string, unknown>) || {},
        knowledge_sources: [],
        workflow_config: defaultFormData.workflow_config,
        deployment_config: defaultFormData.deployment_config,
        guardrails_config: defaultFormData.guardrails_config,
      });
      setHasChanges(false);
    }
  }, [deployedAgent, deploymentId]);

  // Update form data
  const updateForm = <K extends keyof AgentFormData>(key: K, value: AgentFormData[K]) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (data: AgentFormData) => {
      const agentPayload = {
        nom: data.nom,
        prenom: data.prenom,
        description: data.description,
        agent_type: data.agent_type,
        parent_agent_id: data.parent_agent_id,
        domaine_fonctionnel: data.domaine_fonctionnel,
        actif: data.actif,
        role_crewai: data.role_crewai,
        goal_crewai: data.goal_crewai,
        backstory_crewai: data.backstory_crewai,
        instructions: data.instructions,
        mission: data.mission,
        tools_crewai: data.tools_crewai,
        allow_delegation: data.allow_delegation,
        max_iter: data.max_iter,
        max_rpm: data.max_rpm,
        vision_enabled: data.vision_enabled,
        vision_model: data.vision_model,
        image_generation_enabled: data.image_generation_enabled,
        video_generation_enabled: data.video_generation_enabled,
        modalities: data.modalities,
        use_memory: data.use_memory,
        memory_type: data.memory_type,
        memory_config: data.memory_config as Json,
        memory_sharing: data.memory_sharing,
        learning_enabled: data.learning_enabled,
        learning_config: data.learning_config as Json,
        knowledge_sources: data.knowledge_sources as Json,
        workflow_config: data.workflow_config as Json,
        deployment_config: data.deployment_config as Json,
        guardrails_config: data.guardrails_config as Json,
      };

      let savedAgentId = data.id;

      if (data.id) {
        // Update existing
        const { error } = await supabase
          .from("agents")
          .update(agentPayload)
          .eq("id", data.id);
        if (error) throw error;
      } else {
        // Create new
        const { data: newAgent, error } = await supabase
          .from("agents")
          .insert([{ ...agentPayload, usage_type: "interne", est_template: true }])
          .select("id")
          .single();
        if (error) throw error;
        savedAgentId = newAgent.id;
      }

      // Sync model configs
      if (savedAgentId) {
        // Delete existing configs
        await supabase.from("agent_model_configs").delete().eq("agent_id", savedAgentId);
        
        // Insert new configs
        if (data.model_configs.length > 0) {
          const configs = data.model_configs.map(mc => ({
            agent_id: savedAgentId as string,
            model_id: mc.model_id,
            is_primary: mc.is_primary,
            custom_params: mc.custom_params as Json,
            timeout_seconds: mc.timeout_seconds,
            gpu_priority: mc.gpu_priority,
          }));
          const { error: configError } = await supabase
            .from("agent_model_configs")
            .insert(configs);
          if (configError) throw configError;
        }
      }

      return { ...data, id: savedAgentId };
    },
    onSuccess: (savedData) => {
      toast.success(isEditing ? "Agent mis à jour" : "Agent créé");
      setHasChanges(false);
      queryClient.invalidateQueries({ queryKey: ["agents"] });
      queryClient.invalidateQueries({ queryKey: ["agent-editor"] });
      onSave?.(savedData);
      onOpenChange(false);
    },
    onError: (error) => {
      console.error("Save error:", error);
      toast.error("Erreur lors de la sauvegarde");
    },
  });

  const handleSave = () => {
    if (!formData.nom.trim()) {
      toast.error("Le nom de l'agent est obligatoire");
      setActiveTab("identity");
      return;
    }
    saveMutation.mutate(formData);
  };

  const handleClose = () => {
    if (hasChanges) {
      if (confirm("Vous avez des modifications non sauvegardées. Fermer quand même ?")) {
        onOpenChange(false);
      }
    } else {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl h-[85vh] p-0 flex flex-col">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Bot className="w-5 h-5 text-primary" />
              </div>
              <div>
                <DialogTitle className="text-xl">
                  {isEditing ? `Modifier: ${formData.prenom || ""} ${formData.nom}` : "Nouvel Agent IA"}
                </DialogTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  {isDeployed ? "Agent déployé - Configuration runtime disponible" : "Template d'agent - Configuration design-time"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {hasChanges && (
                <Badge variant="outline" className="text-amber-500 border-amber-500">
                  <AlertTriangle className="w-3 h-3 mr-1" />
                  Non sauvegardé
                </Badge>
              )}
              {isDeployed && (
                <Badge className="bg-green-500">🚀 Déployé</Badge>
              )}
              <Badge variant={formData.actif ? "default" : "secondary"}>
                {formData.actif ? "Actif" : "Inactif"}
              </Badge>
              <Badge variant="outline">{formData.agent_type}</Badge>
            </div>
          </div>
        </DialogHeader>

        {(loadingAgent || loadingDeployedAgent) ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="flex-1 flex overflow-hidden">
            {/* Vertical Tab Navigation */}
            <div className="w-56 border-r bg-muted/30 p-2 shrink-0">
              <ScrollArea className="h-full">
                <nav className="space-y-1">
                  {availableTabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    const isDeploymentTab = tab.id === "deployment";
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          "w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-all text-left",
                          isActive
                            ? isDeploymentTab 
                              ? "bg-green-500 text-white font-medium"
                              : "bg-primary text-primary-foreground font-medium"
                            : "hover:bg-muted text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </ScrollArea>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                <div className="p-6">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeTab}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.15 }}
                    >
                      {activeTab === "identity" && (
                        <IdentityRoleTab
                          formData={formData}
                          updateForm={updateForm}
                          parentAgents={parentAgents}
                        />
                      )}
                      {activeTab === "models" && (
                        <ModelsCapabilitiesTab
                          formData={formData}
                          updateForm={updateForm}
                        />
                      )}
                      {activeTab === "memory" && (
                        <MemoryKnowledgeTab
                          formData={formData}
                          updateForm={updateForm}
                        />
                      )}
                      {activeTab === "reasoning" && (
                        <AdvancedReasoningTab
                          formData={formData}
                          updateForm={updateForm}
                        />
                      )}
                      {activeTab === "deployment" && (
                        <RuntimeDeploymentTab
                          deployment={deploymentInfo}
                          isTemplate={!isDeployed}
                        />
                      )}
                      {activeTab === "activity" && (
                        <LiveActivityMonitor
                          agentId={agentId || undefined}
                          deploymentId={deploymentId || undefined}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </ScrollArea>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t bg-muted/30 flex items-center justify-between shrink-0">
          <Button variant="ghost" onClick={handleClose}>
            <X className="w-4 h-4 mr-2" />
            Annuler
          </Button>
          <div className="flex items-center gap-2">
            <Button
              onClick={handleSave}
              disabled={saveMutation.isPending || !formData.nom.trim()}
            >
              {saveMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              {isEditing ? "Mettre à jour" : "Créer l'agent"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
