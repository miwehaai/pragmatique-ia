import { useState, useEffect, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useServerStartupStore } from "@/hooks/useServerStartup";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Server,
  Cloud,
  Settings,
  Wrench,
  Zap,
  Shield,
  Play,
  FileCheck,
  Rocket,
  Target,
  Building,
  Users,
  Crown,
  Bot,
  Activity,
  Sparkles,
  ChevronRight,
  CircleDot,
  Radio,
  Search,
  Wifi,
  Eye,
  Brain,
} from "lucide-react";
import { useTeamComposition, type TeamCompositionAgent } from "@/hooks/useTeamComposition";
import { TeamCompositionValidator } from "./TeamCompositionValidator";
import { AgentStatusIndicator, type AgentHealthStatus } from "./AgentHealthBadge";
import { MultimodalCapabilitiesBadge } from "./MultimodalCapabilitiesBadge";
import { 
  PreDeploymentDiscovery, 
  type DiscoveryConfig, 
  type DiscoveryResult 
} from "./PreDeploymentDiscovery";

// ============ Types ============
interface ValidationResult {
  valid: boolean;
  message: string;
  severity: "success" | "warning" | "error";
}

interface ValidationCheck {
  label: string;
  result: ValidationResult;
}

interface Crew {
  id: string;
  nom: string;
  description?: string | null;
  process?: "sequential" | "hierarchical" | null;
  actif?: boolean;
  use_memory?: boolean | null;
  verbose?: boolean | null;
  max_rpm?: number | null;
}

interface AgentInfo {
  id: string;
  nom: string;
  prenom?: string | null;
  agent_type: string;
  role_crewai?: string | null;
  goal_crewai?: string | null;
  backstory_crewai?: string | null;
  tools_crewai?: any;
  mission?: string | null;
  instructions?: string | null;
  actif?: boolean | null;
  // Multimodal capabilities
  vision_enabled?: boolean | null;
  vision_model?: string | null;
  vision_instructions?: string | null;
  image_generation_enabled?: boolean | null;
  comfyui_workflows?: string[] | null;
  default_image_style?: string | null;
  image_quality_preset?: string | null;
  modalities?: string[] | null;
  // Memory and learning
  use_memory?: boolean | null;
  memory_type?: string | null;
  memory_config?: any;
  learning_enabled?: boolean | null;
  learning_config?: any;
}

interface CrewMemberRaw {
  id: string;
  agent_id: string;
  role_dans_equipe?: string | null;
  ordre?: number | null;
  est_coordinateur?: boolean | null;
  agents?: AgentInfo | AgentInfo[]; // Supabase peut renvoyer un objet OU un tableau
}

interface CrewMember {
  id: string;
  agent_id: string;
  role_dans_equipe?: string | null;
  ordre?: number | null;
  est_coordinateur?: boolean | null;
  agent: AgentInfo | null; // Normalisé en objet unique
}

interface Client {
  id: string;
  nom_entreprise: string;
  email_contact?: string;
  crewai_endpoint?: string | null;
}

// IA Partners internal client ID - auto-selected for internal deployments
const IA_PARTNERS_INTERNAL_CLIENT_ID = "c2ace102-ddbd-4910-9011-5ae98bba457e";
const IA_PARTNERS_WEBSITE = "https://pragmatique-ia.lovable.app";
const IA_PARTNERS_SUPABASE_PROJECT = "bsudcnkdclkcplojcvou";

interface AgentHealthResult {
  agentId: string;
  agentName: string;
  status: AgentHealthStatus;
  latencyMs?: number;
  message?: string;
}

interface UnifiedDeploymentWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crew?: Crew | null;
  mode?: "team" | "select"; // team = deploy specific team, select = choose from list
  onDeploymentComplete?: (deploymentId: string) => void;
}

type UsageType = "internal" | "client";
type ServerType = "central" | "external";

const STEPS = [
  { id: 1, title: "Équipe", icon: Users, description: "Validation composition" },
  { id: 2, title: "Agents", icon: Bot, description: "Configuration membres" },
  { id: 3, title: "Destination", icon: Target, description: "Cible & serveur" },
  { id: 4, title: "Découverte", icon: Brain, description: "Pré-déploiement" },
  { id: 5, title: "Déploiement", icon: Rocket, description: "Lancement & tests" },
];

export function UnifiedDeploymentWizard({
  open,
  onOpenChange,
  crew: propCrew,
  mode = "team",
  onDeploymentComplete,
}: UnifiedDeploymentWizardProps) {
  const queryClient = useQueryClient();
  
  // State
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedCrewId, setSelectedCrewId] = useState<string>(propCrew?.id || "");
  const [crewSearchQuery, setCrewSearchQuery] = useState("");
  
  // Deployment config
  const [usageType, setUsageType] = useState<UsageType>("internal");
  const [serverType, setServerType] = useState<ServerType>("central");
  const [externalEndpoint, setExternalEndpoint] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");
  const [autoActivate, setAutoActivate] = useState(true);
  
  // Discovery config
  const [discoveryConfig, setDiscoveryConfig] = useState<DiscoveryConfig>({
    websiteUrl: "",
    serverEndpoint: "",
    serverAuthType: "none",
    serverApiKey: "",
    serverUsername: "",
    serverPassword: "",
    serverBearerToken: "",
  });
  const [discoveryResult, setDiscoveryResult] = useState<DiscoveryResult | null>(null);
  
  // Deployment state
  const [isDeploying, setIsDeploying] = useState(false);
  const [isDeployed, setIsDeployed] = useState(false);
  const [deployedCrewId, setDeployedCrewId] = useState<string | null>(null);
  const [deployedAgentIds, setDeployedAgentIds] = useState<string[]>([]); // IDs of created agent_deployments
  const [isTesting, setIsTesting] = useState(false);
  const [agentTestResults, setAgentTestResults] = useState<AgentHealthResult[]>([]);
  
  // Connection test for external server
  const [connectionTest, setConnectionTest] = useState<{
    status: "idle" | "testing" | "success" | "error";
    message?: string;
    latency?: number;
  }>({ status: "idle" });

  // Fetch all crews for selection mode
  const { data: allCrews = [] } = useQuery({
    queryKey: ["all-crews-deployment"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crews")
        .select("id, nom, description, process, actif, use_memory")
        .eq("actif", true)
        .order("nom");
      if (error) throw error;
      return data as Crew[];
    },
    enabled: open && mode === "select",
  });

  // Current crew (from prop or selection)
  const crew = propCrew || allCrews.find(c => c.id === selectedCrewId) || null;

  // Fetch crew members with agents
  const { data: crewMembers = [], isLoading: loadingMembers } = useQuery({
    queryKey: ["crew-members-deployment", crew?.id],
    queryFn: async () => {
      if (!crew?.id) return [];
      const { data, error } = await (supabase
        .from("crew_members") as any)
        .select(`
          id,
          agent_id,
          role_dans_equipe,
          ordre,
          est_coordinateur,
          agents (
            id,
            nom,
            prenom,
            agent_type,
            role_crewai,
            goal_crewai,
            backstory_crewai,
            tools_crewai,
            mission,
            instructions,
            actif,
            vision_enabled,
            vision_model,
            vision_instructions,
            image_generation_enabled,
            comfyui_workflows,
            default_image_style,
            image_quality_preset,
            modalities,
            use_memory,
            memory_type,
            memory_config,
            learning_enabled,
            learning_config
          )
        `)
        .eq("crew_id", crew.id)
        .order("ordre");
      
      if (error) throw error;
      
      // Normaliser le format - Supabase peut renvoyer agents comme objet ou tableau
      const rawData = (data || []) as CrewMemberRaw[];
      return rawData.map((member): CrewMember => {
        let agent: AgentInfo | null = null;
        if (member.agents) {
          if (Array.isArray(member.agents)) {
            agent = member.agents[0] || null;
          } else {
            agent = member.agents;
          }
        }
        return {
          id: member.id,
          agent_id: member.agent_id,
          role_dans_equipe: member.role_dans_equipe,
          ordre: member.ordre,
          est_coordinateur: member.est_coordinateur,
          agent,
        };
      });
    },
    enabled: open && !!crew?.id,
  });

  // Fetch clients - note: clients table doesn't have 'actif' column
  const { data: clients = [] } = useQuery({
    queryKey: ["clients-for-deployment"],
    queryFn: async () => {
      const { data } = await (supabase.from("clients") as any)
        .select("id, nom_entreprise, email_contact, crewai_endpoint")
        .order("nom_entreprise");
      return (data || []) as Client[];
    },
    enabled: open,
  });

  // Team composition validation
  const teamAgents: TeamCompositionAgent[] = useMemo(() => {
    return crewMembers.map(m => ({
      id: m.agent?.id,
      nom_agent: m.agent?.nom,
      agent_type: (m.agent?.agent_type || "specialist") as "orchestrator" | "specialist",
    }));
  }, [crewMembers]);

  const composition = useTeamComposition(teamAgents);

  // Filtered crews
  const filteredCrews = allCrews.filter(c =>
    c.nom.toLowerCase().includes(crewSearchQuery.toLowerCase()) ||
    (c.description || "").toLowerCase().includes(crewSearchQuery.toLowerCase())
  );

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setCurrentStep(mode === "select" && !propCrew ? 1 : 1);
      setSelectedCrewId(propCrew?.id || "");
      setAgentTestResults([]);
      setServerType("central");
      setExternalEndpoint("");
      setSelectedClientId("");
      setAutoActivate(true);
      setIsDeployed(false);
      setDeployedCrewId(null);
      setConnectionTest({ status: "idle" });
      setDiscoveryResult(null);
      setDiscoveryConfig({
        websiteUrl: "",
        serverEndpoint: "",
        serverAuthType: "none",
        serverApiKey: "",
        serverUsername: "",
        serverPassword: "",
        serverBearerToken: "",
      });
    }
  }, [open, propCrew, mode]);

  // Sync discovery config with server endpoint
  useEffect(() => {
    if (serverType === "external" && externalEndpoint) {
      setDiscoveryConfig((prev) => ({
        ...prev,
        serverEndpoint: externalEndpoint,
      }));
    }
  }, [serverType, externalEndpoint]);

  // Auto-select IA Partners client for internal deployments
  useEffect(() => {
    if (usageType === "internal") {
      setSelectedClientId(IA_PARTNERS_INTERNAL_CLIENT_ID);
      // Pre-fill discovery config with IA Partners info
      setDiscoveryConfig((prev) => ({
        ...prev,
        websiteUrl: IA_PARTNERS_WEBSITE,
      }));
    } else if (selectedClientId === IA_PARTNERS_INTERNAL_CLIENT_ID) {
      // Clear if switching away from internal
      setSelectedClientId("");
    }
  }, [usageType]);

  // Enhanced validation logic with detailed checks
  const validateStep1 = useCallback((): { isComplete: boolean; errors: string[]; checks: ValidationCheck[] } => {
    const checks: ValidationCheck[] = [];
    
    // Crew selected check
    checks.push({
      label: "Équipe sélectionnée",
      result: crew
        ? { valid: true, message: crew.nom, severity: "success" }
        : { valid: false, message: "Aucune équipe sélectionnée", severity: "error" },
    });

    if (crew) {
      // Process type check
      checks.push({
        label: "Type de processus",
        result: {
          valid: true,
          message: crew.process === "hierarchical" ? "Hiérarchique" : "Séquentiel",
          severity: "success",
        },
      });

      // Member count check
      checks.push({
        label: "Nombre de membres",
        result: crewMembers.length > 0
          ? { valid: true, message: `${crewMembers.length} agent(s)`, severity: "success" }
          : { valid: false, message: "Aucun membre", severity: "error" },
      });

      // Orchestrator check
      const hasOrchestrator = composition.orchestratorCount >= 1;
      checks.push({
        label: "Orchestrateur présent",
        result: hasOrchestrator
          ? { valid: true, message: `${composition.orchestratorCount} orchestrateur(s)`, severity: "success" }
          : { valid: false, message: "Orchestrateur requis", severity: "error" },
      });

      // Specialists check
      checks.push({
        label: "Spécialistes",
        result: composition.specialistCount > 0
          ? { valid: true, message: `${composition.specialistCount} spécialiste(s)`, severity: "success" }
          : { valid: false, message: "Aucun spécialiste", severity: "warning" },
      });
    }

    const hasErrors = checks.some(c => !c.result.valid && c.result.severity === "error");
    return { 
      isComplete: !hasErrors, 
      errors: checks.filter(c => !c.result.valid && c.result.severity === "error").map(c => c.result.message),
      checks 
    };
  }, [crew, crewMembers, composition]);

  const validateStep2 = useCallback((): { isComplete: boolean; errors: string[]; checks: ValidationCheck[] } => {
    const checks: ValidationCheck[] = [];
    
    for (const member of crewMembers) {
      const agent = member.agent;
      if (!agent) continue;
      
      const hasRole = !!agent.role_crewai?.trim();
      const hasGoal = !!agent.goal_crewai?.trim();
      const hasBackstory = !!agent.backstory_crewai?.trim();
      const toolCount = Array.isArray(agent.tools_crewai) ? agent.tools_crewai.length : 0;
      const hasCrewAI = hasRole && hasGoal;

      checks.push({
        label: `${agent.prenom || agent.nom} - Rôle CrewAI`,
        result: hasRole
          ? { valid: true, message: agent.role_crewai?.substring(0, 40) + "...", severity: "success" }
          : { valid: false, message: "Rôle non défini", severity: "error" },
      });

      checks.push({
        label: `${agent.prenom || agent.nom} - Objectif`,
        result: hasGoal
          ? { valid: true, message: "Défini", severity: "success" }
          : { valid: false, message: "Objectif requis", severity: "error" },
      });

      checks.push({
        label: `${agent.prenom || agent.nom} - Backstory`,
        result: hasBackstory
          ? { valid: true, message: "Contexte défini", severity: "success" }
          : { valid: false, message: "Recommandé", severity: "warning" },
      });

      checks.push({
        label: `${agent.prenom || agent.nom} - Outils`,
        result: toolCount > 0
          ? { valid: true, message: `${toolCount} outil(s)`, severity: "success" }
          : { valid: false, message: "Aucun outil", severity: "warning" },
      });
    }

    const hasErrors = checks.some(c => !c.result.valid && c.result.severity === "error");
    return { 
      isComplete: !hasErrors, 
      errors: checks.filter(c => !c.result.valid && c.result.severity === "error").map(c => c.result.message),
      checks 
    };
  }, [crewMembers]);

  const validateStep3 = useCallback((): { isComplete: boolean; errors: string[]; checks: ValidationCheck[] } => {
    const checks: ValidationCheck[] = [];

    // Usage type check
    checks.push({
      label: "Type d'utilisation",
      result: {
        valid: true,
        message: usageType === "internal" ? "Usage interne IA Partners" : "Déploiement client",
        severity: "success",
      },
    });

    // Client selection check - For internal, auto-selected. For client, required.
    const selectedClient = clients.find(c => c.id === selectedClientId);
    const isInternalAutoSelected = usageType === "internal" && selectedClientId === IA_PARTNERS_INTERNAL_CLIENT_ID;
    
    checks.push({
      label: "Client de rattachement",
      result: isInternalAutoSelected
        ? { valid: true, message: "IA Partners (auto)", severity: "success" }
        : selectedClient
        ? { valid: true, message: selectedClient.nom_entreprise, severity: "success" }
        : { valid: false, message: "Client obligatoire (vérification API & facturation)", severity: "error" },
    });

    // Server type check
    checks.push({
      label: "Serveur de déploiement",
      result: {
        valid: true,
        message: serverType === "central" ? "Serveur central Ollama" : "Serveur externe",
        severity: "success",
      },
    });

    // External endpoint check (if external)
    if (serverType === "external") {
      const isValidUrl = externalEndpoint.startsWith("http://") || externalEndpoint.startsWith("https://");
      checks.push({
        label: "URL du serveur externe",
        result: isValidUrl
          ? { valid: true, message: externalEndpoint.substring(0, 40), severity: "success" }
          : { valid: false, message: "URL invalide (http:// ou https://)", severity: "error" },
      });

      checks.push({
        label: "Test de connexion",
        result: connectionTest.status === "success"
          ? { valid: true, message: `Connecté (${connectionTest.latency}ms)`, severity: "success" }
          : connectionTest.status === "testing"
          ? { valid: false, message: "Test en cours...", severity: "warning" }
          : connectionTest.status === "error"
          ? { valid: false, message: connectionTest.message || "Échec", severity: "error" }
          : { valid: false, message: "Test requis", severity: "error" },
      });
    }

    // Auto-activation check
    checks.push({
      label: "Activation automatique",
      result: {
        valid: true,
        message: autoActivate ? "Activé après déploiement" : "Activation manuelle requise",
        severity: "success",
      },
    });

    const hasErrors = checks.some(c => !c.result.valid && c.result.severity === "error");
    return { 
      isComplete: !hasErrors, 
      errors: checks.filter(c => !c.result.valid && c.result.severity === "error").map(c => c.result.message),
      checks 
    };
  }, [usageType, selectedClientId, clients, serverType, externalEndpoint, connectionTest, autoActivate]);

  // Step 4: Discovery validation
  const validateStep4 = useCallback((): { isComplete: boolean; errors: string[]; checks: ValidationCheck[] } => {
    const checks: ValidationCheck[] = [];

    // Website URL check - always optional but recommended
    const hasWebsite = !!discoveryConfig.websiteUrl?.trim();
    checks.push({
      label: "URL du site cible",
      result: hasWebsite
        ? { valid: true, message: discoveryConfig.websiteUrl.substring(0, 40), severity: "success" }
        : { valid: true, message: "Optionnel - recommandé pour la base de connaissances", severity: "warning" },
    });

    // Server config is ONLY required for external deployments
    if (serverType === "external") {
      const hasServerEndpoint = !!discoveryConfig.serverEndpoint?.trim();
      checks.push({
        label: "Endpoint serveur externe",
        result: hasServerEndpoint
          ? { valid: true, message: "Configuré", severity: "success" }
          : { valid: false, message: "Requis pour déploiement externe", severity: "error" },
      });

      if (discoveryConfig.serverAuthType !== "none") {
        const hasAuth =
          (discoveryConfig.serverAuthType === "api_key" && !!discoveryConfig.serverApiKey) ||
          (discoveryConfig.serverAuthType === "basic" && !!discoveryConfig.serverUsername && !!discoveryConfig.serverPassword) ||
          (discoveryConfig.serverAuthType === "bearer" && !!discoveryConfig.serverBearerToken);
        checks.push({
          label: "Authentification serveur",
          result: hasAuth
            ? { valid: true, message: `${discoveryConfig.serverAuthType} configuré`, severity: "success" }
            : { valid: false, message: "Secrets d'authentification requis", severity: "error" },
        });
      }

      // Server connection test result for external
      if (discoveryResult?.serverConnection) {
        checks.push({
          label: "Test connexion serveur",
          result: discoveryResult.serverConnection.status === "connected"
            ? { valid: true, message: `Connecté (${discoveryResult.serverConnection.latency}ms)`, severity: "success" }
            : { valid: false, message: discoveryResult.serverConnection.message || "Échec", severity: "error" },
        });
      } else if (discoveryConfig.serverEndpoint) {
        checks.push({
          label: "Test connexion serveur",
          result: { valid: false, message: "Lancez la découverte pour tester la connexion", severity: "warning" },
        });
      }
    } else {
      // For central server, just note that we'll use the internal server
      checks.push({
        label: "Serveur de déploiement",
        result: { valid: true, message: "Serveur central IA Partners", severity: "success" },
      });
    }

    // Discovery result check - optional for internal, recommended for client
    if (usageType === "client") {
      checks.push({
        label: "Découverte de contexte",
        result: discoveryResult
          ? { valid: true, message: "Contexte analysé", severity: "success" }
          : { valid: true, message: "Recommandé - lancez la découverte", severity: "warning" },
      });
    }

    // Website analysis success (if done)
    if (discoveryResult?.website) {
      checks.push({
        label: "Analyse du site",
        result: { valid: true, message: discoveryResult.website.business_type, severity: "success" },
      });
    }

    // Calculate completion
    const hasErrors = checks.some(c => !c.result.valid && c.result.severity === "error");
    
    // For external deployments: require server endpoint + successful connection
    // For internal/central: can always proceed
    const externalConnectionOk = serverType !== "external" || 
      (!!discoveryConfig.serverEndpoint && discoveryResult?.serverConnection?.status === "connected");
    
    const isComplete = serverType === "central" 
      ? !hasErrors  // Central: just no errors
      : (!hasErrors && externalConnectionOk); // External: need connection test

    return { 
      isComplete, 
      errors: checks.filter(c => !c.result.valid && c.result.severity === "error").map(c => c.result.message),
      checks 
    };
  }, [discoveryConfig, discoveryResult, serverType, usageType]);

  // Step 5: Deployment validation
  const validateStep5 = useCallback((): { isComplete: boolean; errors: string[]; checks: ValidationCheck[] } => {
    const checks: ValidationCheck[] = [];

    if (!isDeployed) {
      checks.push({
        label: "Déploiement",
        result: { valid: false, message: "En attente de déploiement", severity: "warning" },
      });
      return { isComplete: false, errors: [], checks };
    }

    checks.push({
      label: "Crew déployé",
      result: { valid: true, message: crew?.nom || "Équipe déployée", severity: "success" },
    });

    checks.push({
      label: "Agents déployés",
      result: { valid: true, message: `${deployedAgentIds.length} agent(s)`, severity: "success" },
    });

    // Add health test results if available
    for (const result of agentTestResults) {
      checks.push({
        label: `${result.agentName} - Santé`,
        result: result.status === "operational"
          ? { valid: true, message: `Opérationnel (${result.latencyMs || "-"}ms)`, severity: "success" }
          : result.status === "degraded"
          ? { valid: true, message: "Dégradé mais fonctionnel", severity: "warning" }
          : { valid: false, message: result.message || "Hors ligne", severity: "error" },
      });
    }

    return { isComplete: true, errors: [], checks };
  }, [isDeployed, crew, deployedAgentIds, agentTestResults]);

  const getStepValidation = (step: number): { isComplete: boolean; errors: string[]; checks: ValidationCheck[] } => {
    switch (step) {
      case 1: return validateStep1();
      case 2: return validateStep2();
      case 3: return validateStep3();
      case 4: return validateStep4();
      case 5: return validateStep5();
      default: return { isComplete: false, errors: [], checks: [] };
    }
  };

  const canProceed = getStepValidation(currentStep).isComplete;

  // Test external connection
  const testConnection = async () => {
    if (!externalEndpoint) return;
    
    setConnectionTest({ status: "testing" });
    const startTime = Date.now();

    try {
      const { data, error } = await supabase.functions.invoke("crewai-test-connection", {
        body: { endpoint: externalEndpoint },
      });

      const latency = Date.now() - startTime;

      if (error || data?.error) {
        setConnectionTest({
          status: "error",
          message: error?.message || data?.error || "Connexion échouée",
        });
      } else {
        setConnectionTest({
          status: "success",
          message: "Connexion réussie",
          latency,
        });
      }
    } catch (err) {
      setConnectionTest({
        status: "error",
        message: err instanceof Error ? err.message : "Erreur inconnue",
      });
    }
  };

  // Get server startup trigger
  const triggerServerStartup = useServerStartupStore((state) => state.triggerShow);

  // Run health tests on DEPLOYED agents (not templates)
  const runHealthTests = async () => {
    if (!isDeployed || deployedAgentIds.length === 0) {
      toast.error("Veuillez d'abord déployer l'équipe");
      return;
    }
    
    setIsTesting(true);
    setAgentTestResults([]);

    try {
      // Call health check with deployment IDs
      const { data, error } = await supabase.functions.invoke("agent-health-check", {
        body: { 
          deploymentIds: deployedAgentIds,
          deepTest: true 
        },
      });

      if (error) throw error;

      // Handle server starting case - show the startup dialog
      if (data?.serverStarting) {
        triggerServerStartup();
        setIsTesting(false);
        return;
      }

      const results: AgentHealthResult[] = data?.results || [];
      
      // If no individual results, check central server status
      if (results.length === 0 && data?.summary?.centralServerStatus) {
        const central = data.summary.centralServerStatus;
        
        // Handle server starting from summary - show the startup dialog
        if (central.status === "starting") {
          triggerServerStartup();
          setIsTesting(false);
          return;
        }
        
        // Create a summary result for all agents
        for (const member of crewMembers) {
          const agent = member.agent;
          if (!agent) continue;
          results.push({
            agentId: agent.id,
            agentName: agent.prenom || agent.nom,
            status: central.modelsLoaded && central.functionalTestPassed ? "operational" : 
                    central.modelsLoaded ? "degraded" : "offline",
            latencyMs: central.latencyMs,
            message: central.modelsLoaded ? "Prêt sur serveur central" : "Serveur central indisponible",
          });
        }
      }

      setAgentTestResults(results);

      const operational = results.filter(r => r.status === "operational" || r.status === "degraded").length;
      if (operational === results.length && results.length > 0) {
        toast.success(`✅ Tous les agents opérationnels (${operational}/${results.length})`);
      } else if (results.length > 0) {
        toast.warning(`⚠️ ${operational}/${results.length} agents opérationnels`);
      } else {
        toast.info("Aucun résultat de test disponible");
      }
    } catch (err) {
      console.error("Health tests failed:", err);
      toast.error("Erreur lors des tests de santé");
    } finally {
      setIsTesting(false);
    }
  };

  // Deploy team
  const deployTeam = async () => {
    if (!crew) return;
    
    // Client is ALWAYS required for API verification and billing control
    if (!selectedClientId) {
      toast.error("Client obligatoire pour la vérification API et facturation");
      return;
    }
    const clientId = selectedClientId;
    
    setIsDeploying(true);

    const internalContext = usageType === "internal" ? {
      company: "IA Partners",
      website: IA_PARTNERS_WEBSITE,
      supabase_project: IA_PARTNERS_SUPABASE_PROJECT,
      access: ["site_web", "admin", "clients_db", "ai_studio", "documents"],
      permissions: ["read_clients", "read_projects", "execute_workflows", "manage_agents"],
    } : null;

    try {
      // Create crew deployment - use null for internal deployments (no client)
      const { data: crewDeployment, error: crewError } = await (supabase
        .from("crew_deployments") as any)
        .insert({
          source_crew_id: crew.id,
          client_id: clientId || null,
          nom: crew.nom,
          description: usageType === "internal" 
            ? `${crew.description || ""} [INTERNE IA Partners - Accès complet site + admin]`.trim()
            : crew.description,
          process: crew.process || "sequential",
          actif: autoActivate,
          use_memory: crew.use_memory || false,
          status: usageType === "internal" ? "internal" : "deployed",
          deployed_at: new Date().toISOString(),
          config: usageType === "internal" ? { internal_context: internalContext } : {},
        })
        .select()
        .single();

      if (crewError) throw crewError;

      // Deploy each agent and collect deployed IDs
      const createdDeploymentIds: string[] = [];
      
      for (const member of crewMembers) {
        const agent = member.agent;
        if (!agent) continue;

        const enrichedBackstory = usageType === "internal" && agent.backstory_crewai
          ? `${agent.backstory_crewai}\n\n[CONTEXTE INTERNE] Tu travailles pour IA Partners. Tu as accès au site web (${IA_PARTNERS_WEBSITE}), à l'interface d'administration (/admin), à la base de données clients (Supabase: ${IA_PARTNERS_SUPABASE_PROJECT}), et à l'AI Studio pour consulter/modifier les agents et équipes.`
          : agent.backstory_crewai;

        const { data: agentDeployment, error: agentError } = await supabase
          .from("agent_deployments")
          .insert({
            source_agent_id: agent.id,
            client_id: clientId || null,
            crew_deployment_id: crewDeployment.id,
            nom: agent.nom,
            prenom: agent.prenom,
            agent_type: agent.agent_type,
            role_crewai: agent.role_crewai,
            goal_crewai: agent.goal_crewai,
            backstory_crewai: enrichedBackstory,
            tools_crewai: agent.tools_crewai,
            mission: agent.mission,
            instructions: agent.instructions,
            actif: autoActivate,
            status: usageType === "internal" ? "internal" : "deployed",
            deployed_at: new Date().toISOString(),
            ordre_dans_parent: member.ordre,
            deployment_target: serverType,
            endpoint_url: serverType === "external" ? externalEndpoint : null,
            notes: usageType === "internal" ? JSON.stringify(internalContext) : null,
            // Sync multimodal capabilities from source agent
            vision_enabled: agent.vision_enabled,
            vision_model: agent.vision_model,
            vision_instructions: agent.vision_instructions,
            image_generation_enabled: agent.image_generation_enabled,
            comfyui_workflows: agent.comfyui_workflows,
            default_image_style: agent.default_image_style,
            image_quality_preset: agent.image_quality_preset,
            modalities: agent.modalities,
            // Sync memory and learning capabilities
            use_memory: agent.use_memory ?? true,
            memory_type: agent.memory_type ?? 'long_term',
            memory_config: agent.memory_config ?? { max_context_tokens: 8000, retention_days: 90, persist_learnings: true },
            learning_enabled: agent.learning_enabled ?? true,
            learning_config: agent.learning_config ?? { auto_improve: true, track_success_patterns: true, adapt_to_client: true },
          })
          .select("id")
          .single();
        
        if (!agentError && agentDeployment) {
          createdDeploymentIds.push(agentDeployment.id);
        }
      }

      setDeployedCrewId(crewDeployment.id);
      setDeployedAgentIds(createdDeploymentIds);
      setIsDeployed(true);
      
      queryClient.invalidateQueries({ queryKey: ["crew-deployments"] });
      queryClient.invalidateQueries({ queryKey: ["agent-deployments"] });
      
      toast.success(`✅ Équipe "${crew.nom}" déployée avec succès !`);
    } catch (err) {
      console.error("Deployment failed:", err);
      toast.error("Erreur lors du déploiement");
    } finally {
      setIsDeploying(false);
    }
  };

  // Cancel deployment - delete the crew and agent deployments
  const [isCanceling, setIsCanceling] = useState(false);
  
  const cancelDeployment = async () => {
    if (!deployedCrewId) return;
    
    setIsCanceling(true);
    
    try {
      // Delete agent deployments first (foreign key constraint)
      if (deployedAgentIds.length > 0) {
        const { error: agentError } = await supabase
          .from("agent_deployments")
          .delete()
          .in("id", deployedAgentIds);
        
        if (agentError) throw agentError;
      }
      
      // Then delete the crew deployment
      const { error: crewError } = await supabase
        .from("crew_deployments")
        .delete()
        .eq("id", deployedCrewId);
      
      if (crewError) throw crewError;
      
      // Reset state
      setDeployedCrewId(null);
      setDeployedAgentIds([]);
      setIsDeployed(false);
      setAgentTestResults([]);
      
      queryClient.invalidateQueries({ queryKey: ["crew-deployments"] });
      queryClient.invalidateQueries({ queryKey: ["agent-deployments"] });
      
      toast.success("Déploiement annulé avec succès");
    } catch (err) {
      console.error("Cancel deployment failed:", err);
      toast.error("Erreur lors de l'annulation");
    } finally {
      setIsCanceling(false);
    }
  };

  const finishDeployment = () => {
    if (deployedCrewId) {
      onDeploymentComplete?.(deployedCrewId);
    }
    onOpenChange(false);
  };

  const overallProgress = (currentStep / STEPS.length) * 100;
  const selectedClient = clients.find(c => c.id === selectedClientId);

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col p-0">
        {/* Header */}
        <div className="relative px-6 pt-6 pb-4 bg-gradient-to-r from-primary to-accent">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxwYXRoIGQ9Ik0wIDBoNDBMNDAgNDBIMHoiLz48cGF0aCBkPSJNMjAgMjBjMC01LjUyMyA0LjQ3Ny0xMCAxMC0xMHMxMCA0LjQ3NyAxMCAxMC00LjQ3NyAxMC0xMCAxMC0xMC00LjQ3Ny0xMC0xMHoiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4wNSkiLz48L2c+PC9zdmc+')] opacity-30" />
          <div className="relative">
            <DialogHeader className="space-y-1">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary-foreground/20 backdrop-blur-sm">
                  <Rocket className="w-5 h-5 text-primary-foreground" />
                </div>
                <div>
                  <DialogTitle className="text-xl font-bold text-primary-foreground flex items-center gap-2">
                    {crew ? crew.nom : "Déploiement d'équipe IA"}
                    <Sparkles className="w-4 h-4 opacity-75" />
                  </DialogTitle>
                  <DialogDescription className="text-primary-foreground/80 text-sm">
                    Configuration et déploiement unifié
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="px-6 py-4 bg-muted/30 border-b">
          <div className="flex items-center justify-between">
            {STEPS.map((step, index) => {
              const validation = getStepValidation(step.id);
              const isCurrent = currentStep === step.id;
              const isPast = currentStep > step.id;
              const StepIcon = step.icon;

              return (
                <div key={step.id} className="flex items-center">
                  <motion.button
                    onClick={() => isPast && setCurrentStep(step.id)}
                    whileHover={isPast ? { scale: 1.05 } : {}}
                    whileTap={isPast ? { scale: 0.95 } : {}}
                    disabled={!isPast && !isCurrent}
                    className={cn(
                      "flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-300",
                      isCurrent && "bg-primary text-primary-foreground shadow-lg shadow-primary/25",
                      isPast && validation.isComplete && "bg-primary/20 text-primary cursor-pointer",
                      isPast && !validation.isComplete && "bg-destructive/20 text-destructive cursor-pointer",
                      !isCurrent && !isPast && "bg-secondary text-muted-foreground"
                    )}
                  >
                    <div className={cn(
                      "relative w-9 h-9 rounded-full flex items-center justify-center transition-all",
                      isCurrent && "bg-primary-foreground/20",
                      isPast && validation.isComplete && "bg-primary text-primary-foreground",
                      isPast && !validation.isComplete && "bg-destructive text-destructive-foreground",
                      !isCurrent && !isPast && "bg-muted"
                    )}>
                      {isPast && validation.isComplete ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : isPast && !validation.isComplete ? (
                        <AlertTriangle className="w-5 h-5" />
                      ) : (
                        <StepIcon className="w-5 h-5" />
                      )}
                    </div>
                    <div className="text-left hidden md:block">
                      <div className="font-semibold text-sm">{step.title}</div>
                      <div className={cn(
                        "text-xs",
                        isCurrent ? "text-primary-foreground/70" : "text-muted-foreground"
                      )}>
                        {step.description}
                      </div>
                    </div>
                  </motion.button>
                  
                  {index < STEPS.length - 1 && (
                    <div className="hidden sm:flex items-center mx-2">
                      <div className={cn(
                        "w-8 h-0.5 rounded-full transition-all",
                        currentStep > step.id ? "bg-primary" : "bg-muted"
                      )} />
                      <ChevronRight className={cn(
                        "w-4 h-4 -ml-1",
                        currentStep > step.id ? "text-primary" : "text-muted-foreground/50"
                      )} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-3">
            <Progress value={overallProgress} className="h-1.5" />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="space-y-4 py-6"
            >
              {/* Step 1: Team Selection & Composition */}
              {currentStep === 1 && (
                <div className="space-y-4">
                  {/* Team Selection (if mode = select) */}
                  {mode === "select" && !propCrew && (
                    <Card className="border-2">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Users className="w-4 h-4 text-primary" />
                          Sélectionner une équipe
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            placeholder="Rechercher..."
                            value={crewSearchQuery}
                            onChange={(e) => setCrewSearchQuery(e.target.value)}
                            className="pl-9"
                          />
                        </div>
                        <div className="border rounded-lg max-h-[200px] overflow-y-auto">
                          {filteredCrews.map((c) => (
                            <div
                              key={c.id}
                              onClick={() => setSelectedCrewId(c.id)}
                              className={cn(
                                "flex items-center justify-between p-3 cursor-pointer hover:bg-muted/50 border-b last:border-b-0",
                                selectedCrewId === c.id && "bg-primary/10 border-l-4 border-l-primary"
                              )}
                            >
                              <div>
                                <p className="font-medium">{c.nom}</p>
                                <p className="text-sm text-muted-foreground line-clamp-1">
                                  {c.description || "Aucune description"}
                                </p>
                              </div>
                              <Badge variant="secondary">
                                {c.process === "hierarchical" ? "Hiérarchique" : "Séquentiel"}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Team Composition */}
                  {crew && (
                    <Card className="overflow-hidden border-2">
                      <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Users className="w-4 h-4 text-primary" />
                          Composition de l'équipe
                          <Badge variant="secondary" className="ml-auto">
                            {crewMembers.length} membre{crewMembers.length > 1 ? "s" : ""}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-4">
                        {loadingMembers ? (
                          <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-8 h-8 animate-spin text-primary" />
                          </div>
                        ) : (
                          <>
                            <TeamCompositionValidator composition={composition} />
                            <Separator className="my-4" />
                            <div className="grid gap-3">
                              {crewMembers.map((member, index) => {
                                const agent = member.agent;
                                if (!agent) return null;
                                const isOrchestrator = agent.agent_type === "orchestrator";

                                return (
                                  <motion.div
                                    key={member.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.1 }}
                                    className={cn(
                                      "flex items-center gap-4 p-4 rounded-xl border-2 transition-all",
                                      isOrchestrator 
                                        ? "bg-gradient-to-r from-accent/10 to-primary/10 border-accent/30"
                                        : "bg-secondary/50 border-border"
                                    )}
                                  >
                                    <div className={cn(
                                      "p-3 rounded-xl",
                                      isOrchestrator ? "bg-accent/20 text-accent" : "bg-primary/10 text-primary"
                                    )}>
                                      {isOrchestrator ? <Crown className="w-6 h-6" /> : <Wrench className="w-6 h-6" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="font-semibold">{agent.prenom || agent.nom}</div>
                                      <div className="text-sm text-muted-foreground truncate">
                                        {agent.mission?.substring(0, 60) || "Pas de mission"}...
                                      </div>
                                    </div>
                                    <Badge variant="outline" className={cn(
                                      isOrchestrator ? "border-accent text-accent" : "border-primary text-primary"
                                    )}>
                                      {isOrchestrator ? "Orchestrateur" : "Spécialiste"}
                                    </Badge>
                                  </motion.div>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  )}
                  
                  {/* Validation Checklist for Step 1 */}
                  {crew && (
                    <ValidationChecklist checks={getStepValidation(1).checks || []} />
                  )}
                </div>
              )}

              {/* Step 2: Agent Configuration */}
              {currentStep === 2 && (
                <div className="space-y-4">
                  <Card className="border-2 overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Bot className="w-4 h-4 text-primary" />
                        Configuration CrewAI des agents
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-3">
                      {crewMembers.map((member, i) => {
                        const agent = member.agent;
                        if (!agent) return null;
                        const hasCrewAI = agent.role_crewai?.trim() && agent.goal_crewai?.trim();
                        const hasTools = Array.isArray(agent.tools_crewai) && agent.tools_crewai.length > 0;
                        const hasInstructions = !!agent.instructions?.trim();

                        return (
                          <motion.div
                            key={member.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.1 }}
                            className={cn(
                              "p-4 rounded-xl border-2 transition-all",
                              hasCrewAI ? "bg-primary/5 border-primary/30" : "bg-destructive/5 border-destructive/30"
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                {hasCrewAI ? (
                                  <CheckCircle2 className="w-5 h-5 text-primary" />
                                ) : (
                                  <XCircle className="w-5 h-5 text-destructive" />
                                )}
                                <div>
                                  <div className="font-semibold">{agent.prenom || agent.nom}</div>
                                  <div className="text-sm text-muted-foreground">
                                    {agent.agent_type === "orchestrator" ? "Orchestrateur" : "Spécialiste"}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 flex-wrap">
                                {/* Multimodal capabilities indicator */}
                                <MultimodalCapabilitiesBadge
                                  capabilities={{
                                    vision_enabled: agent.vision_enabled,
                                    vision_model: agent.vision_model,
                                    image_generation_enabled: agent.image_generation_enabled,
                                    comfyui_workflows: agent.comfyui_workflows,
                                    modalities: agent.modalities,
                                  }}
                                  size="sm"
                                />
                                {hasInstructions && <Badge variant="secondary">Instructions ✓</Badge>}
                                {hasTools && <Badge variant="secondary">{agent.tools_crewai.length} outils</Badge>}
                                <Badge variant={hasCrewAI ? "default" : "destructive"}>
                                  {hasCrewAI ? "CrewAI OK" : "Incomplet"}
                                </Badge>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </CardContent>
                  </Card>
                  
                  {/* Validation Checklist for Step 2 */}
                  <ValidationChecklist checks={getStepValidation(2).checks || []} />
                </div>
              )}

              {/* Step 3: Destination */}
              {currentStep === 3 && (
                <div className="space-y-4">
                  {/* Usage Type */}
                  <Card className="border-2">
                    <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Target className="w-4 h-4 text-primary" />
                        Type de déploiement
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                      <div className="grid grid-cols-2 gap-4">
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setUsageType("internal")}
                          className={cn(
                            "relative p-5 rounded-xl border-2 text-left transition-all",
                            usageType === "internal"
                              ? "border-primary bg-gradient-to-br from-primary/10 to-accent/10 shadow-lg"
                              : "border-muted hover:border-muted-foreground/50"
                          )}
                        >
                          {usageType === "internal" && (
                            <CheckCircle2 className="absolute top-2 right-2 w-5 h-5 text-primary" />
                          )}
                          <Shield className="w-7 h-7 text-primary mb-3" />
                          <div className="font-semibold text-lg">Usage Interne</div>
                          <div className="text-sm text-muted-foreground">
                            Équipe IA Partners / tests
                          </div>
                        </motion.button>

                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setUsageType("client")}
                          className={cn(
                            "relative p-5 rounded-xl border-2 text-left transition-all",
                            usageType === "client"
                              ? "border-accent bg-gradient-to-br from-accent/10 to-primary/10 shadow-lg"
                              : "border-muted hover:border-muted-foreground/50"
                          )}
                        >
                          {usageType === "client" && (
                            <CheckCircle2 className="absolute top-2 right-2 w-5 h-5 text-accent" />
                          )}
                          <Building className="w-7 h-7 text-accent mb-3" />
                          <div className="font-semibold text-lg">Pour un Client</div>
                          <div className="text-sm text-muted-foreground">
                            Déployer chez un client
                          </div>
                        </motion.button>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Client Selection - Show auto for internal, dropdown for client */}
                  <Card className={cn(
                    "border-2",
                    usageType === "internal" ? "border-primary/30" : "border-accent/30"
                  )}>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Building className="w-4 h-4 text-accent" />
                        Client de rattachement
                        {usageType === "internal" ? (
                          <Badge variant="secondary" className="ml-2 text-xs">Auto</Badge>
                        ) : (
                          <Badge variant="destructive" className="ml-2 text-xs">Obligatoire</Badge>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {usageType === "internal" ? (
                        // Internal deployment: show auto-selected IA Partners info
                        <div className="space-y-3">
                          <Alert className="border-primary/30 bg-primary/5">
                            <Shield className="w-4 h-4 text-primary" />
                            <AlertDescription className="text-sm">
                              Déploiement interne automatiquement rattaché à <strong>IA Partners</strong>
                            </AlertDescription>
                          </Alert>
                          <div className="p-4 bg-gradient-to-br from-primary/10 to-accent/10 rounded-lg border border-primary/20">
                            <div className="flex items-center gap-3">
                              <div className="p-2 rounded-full bg-primary/20">
                                <Shield className="w-5 h-5 text-primary" />
                              </div>
                              <div>
                                <p className="font-semibold">IA Partners (Interne)</p>
                                <p className="text-xs text-muted-foreground">Site: {IA_PARTNERS_WEBSITE}</p>
                                <p className="text-xs text-muted-foreground">Supabase: {IA_PARTNERS_SUPABASE_PROJECT}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        // Client deployment: show dropdown
                        <>
                          <Alert className="border-amber-500/30 bg-amber-500/5">
                            <AlertTriangle className="w-4 h-4 text-amber-500" />
                            <AlertDescription className="text-sm text-muted-foreground">
                              Le client est obligatoire pour la vérification API/Token et la désactivation automatique en cas de résiliation ou défaut de paiement.
                            </AlertDescription>
                          </Alert>
                          <Select value={selectedClientId} onValueChange={setSelectedClientId}>
                            <SelectTrigger className="h-11">
                              <SelectValue placeholder="Choisir un client..." />
                            </SelectTrigger>
                            <SelectContent>
                              {clients.filter(c => c.id !== IA_PARTNERS_INTERNAL_CLIENT_ID).map((client) => (
                                <SelectItem key={client.id} value={client.id}>
                                  {client.nom_entreprise}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {selectedClient && (
                            <div className="mt-3 p-3 bg-muted rounded-lg flex items-center gap-3">
                              <CheckCircle2 className="w-5 h-5 text-primary" />
                              <div>
                                <p className="font-medium">{selectedClient.nom_entreprise}</p>
                                <p className="text-xs text-muted-foreground">{selectedClient.email_contact}</p>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>

                  {/* Server Type */}
                  <Card className="border-2">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Server className="w-4 h-4 text-primary" />
                        Serveur de déploiement
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setServerType("central")}
                          className={cn(
                            "relative p-5 rounded-xl border-2 text-left transition-all",
                            serverType === "central"
                              ? "border-primary bg-primary/5 shadow-lg"
                              : "border-muted hover:border-muted-foreground/50"
                          )}
                        >
                          {serverType === "central" && (
                            <Radio className="absolute top-2 right-2 w-5 h-5 text-primary" />
                          )}
                          <Cloud className="w-7 h-7 text-primary mb-3" />
                          <div className="font-semibold">Serveur Central</div>
                          <div className="text-sm text-muted-foreground">
                            Infrastructure Ollama managée
                          </div>
                        </motion.button>

                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setServerType("external")}
                          className={cn(
                            "relative p-5 rounded-xl border-2 text-left transition-all",
                            serverType === "external"
                              ? "border-accent bg-accent/5 shadow-lg"
                              : "border-muted hover:border-muted-foreground/50"
                          )}
                        >
                          {serverType === "external" && (
                            <Radio className="absolute top-2 right-2 w-5 h-5 text-accent" />
                          )}
                          <Server className="w-7 h-7 text-accent mb-3" />
                          <div className="font-semibold">Serveur Externe</div>
                          <div className="text-sm text-muted-foreground">
                            Endpoint personnalisé
                          </div>
                        </motion.button>
                      </div>

                      {/* External Server Config */}
                      <AnimatePresence>
                        {serverType === "external" && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-4 overflow-hidden"
                          >
                            <div className="space-y-2">
                              <Label>URL du serveur</Label>
                              <Input
                                value={externalEndpoint}
                                onChange={(e) => setExternalEndpoint(e.target.value)}
                                placeholder="https://ollama.client.com"
                              />
                            </div>
                            
                            <Button
                              onClick={testConnection}
                              disabled={connectionTest.status === "testing" || !externalEndpoint}
                              variant="outline"
                              className="w-full"
                            >
                              {connectionTest.status === "testing" ? (
                                <>
                                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                  Test en cours...
                                </>
                              ) : (
                                <>
                                  <Wifi className="w-4 h-4 mr-2" />
                                  Tester la connexion
                                </>
                              )}
                            </Button>

                            {connectionTest.status === "success" && (
                              <Alert className="border-primary/30 bg-primary/5">
                                <CheckCircle2 className="w-4 h-4 text-primary" />
                                <AlertDescription className="text-primary">
                                  Connexion réussie ({connectionTest.latency}ms)
                                </AlertDescription>
                              </Alert>
                            )}

                            {connectionTest.status === "error" && (
                              <Alert className="border-destructive/30 bg-destructive/5">
                                <XCircle className="w-4 h-4 text-destructive" />
                                <AlertDescription className="text-destructive">
                                  {connectionTest.message}
                                </AlertDescription>
                              </Alert>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </CardContent>
                  </Card>

                  {/* Auto Activate */}
                  <Card className="border-2">
                    <CardContent className="pt-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Zap className="w-5 h-5 text-primary" />
                          <div>
                            <Label className="text-base font-medium">Activation automatique</Label>
                            <p className="text-sm text-muted-foreground">
                              Activer immédiatement après déploiement
                            </p>
                          </div>
                        </div>
                        <Switch checked={autoActivate} onCheckedChange={setAutoActivate} />
                      </div>
                    </CardContent>
                  </Card>
                  
                  {/* Validation Checklist for Step 3 */}
                  <ValidationChecklist checks={getStepValidation(3).checks} />
                </div>
              )}

              {/* Step 4: Discovery */}
              {currentStep === 4 && (
                <div className="space-y-4">
                  <PreDeploymentDiscovery
                    clientId={usageType === "client" ? selectedClientId : null}
                    config={discoveryConfig}
                    onConfigChange={setDiscoveryConfig}
                    discoveryResult={discoveryResult}
                    onDiscoveryComplete={setDiscoveryResult}
                    isExternal={serverType === "external"}
                  />
                  
                  {/* Validation Checklist for Step 4 */}
                  <ValidationChecklist checks={getStepValidation(4).checks} />
                </div>
              )}

              {/* Step 5: Deployment */}
              {currentStep === 5 && (
                <div className="space-y-4">
                  {!isDeployed ? (
                    <Card className="border-2 overflow-hidden">
                      <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Rocket className="w-4 h-4 text-primary" />
                          Récapitulatif du déploiement
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-4 space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="p-3 bg-muted rounded-lg">
                            <div className="text-xs text-muted-foreground">Équipe</div>
                            <div className="font-semibold">{crew?.nom}</div>
                          </div>
                          <div className="p-3 bg-muted rounded-lg">
                            <div className="text-xs text-muted-foreground">Agents</div>
                            <div className="font-semibold">{crewMembers.length}</div>
                          </div>
                          <div className="p-3 bg-muted rounded-lg">
                            <div className="text-xs text-muted-foreground">Destination</div>
                            <div className="font-semibold">
                              {usageType === "internal" ? "IA Partners (interne)" : selectedClient?.nom_entreprise}
                            </div>
                          </div>
                          <div className="p-3 bg-muted rounded-lg">
                            <div className="text-xs text-muted-foreground">Serveur</div>
                            <div className="font-semibold">
                              {serverType === "central" ? "Central Ollama" : "Externe"}
                            </div>
                          </div>
                        </div>

                        {/* Discovery Summary */}
                        {discoveryResult && (
                          <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
                            <div className="flex items-center gap-2 mb-2">
                              <Brain className="w-4 h-4 text-primary" />
                              <span className="font-medium text-sm">Contexte découvert</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {discoveryResult.website && (
                                <Badge variant="secondary">
                                  Site: {discoveryResult.website.business_type}
                                </Badge>
                              )}
                              {discoveryResult.serverConnection?.status === "connected" && (
                                <Badge variant="secondary">
                                  Serveur: {discoveryResult.serverConnection.latency}ms
                                </Badge>
                              )}
                              {discoveryResult.integrations && (
                                <Badge variant="secondary">
                                  {discoveryResult.integrations.length} intégration(s)
                                </Badge>
                              )}
                            </div>
                          </div>
                        )}

                        <Button 
                          onClick={deployTeam}
                          disabled={isDeploying}
                          size="lg"
                          className="w-full h-14 text-lg font-bold bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90"
                        >
                          {isDeploying ? (
                            <>
                              <Loader2 className="w-6 h-6 mr-3 animate-spin" />
                              Déploiement en cours...
                            </>
                          ) : (
                            <>
                              <Rocket className="w-6 h-6 mr-3" />
                              Déployer l'équipe
                            </>
                          )}
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <>
                      {/* Success */}
                      <Card className="border-2 border-primary/30 bg-primary/5">
                        <CardContent className="pt-6">
                          <div className="flex items-center gap-4">
                            <div className="p-3 rounded-full bg-primary/20">
                              <CheckCircle2 className="w-8 h-8 text-primary" />
                            </div>
                            <div>
                              <h3 className="text-lg font-bold text-primary">Déploiement réussi !</h3>
                              <p className="text-sm text-muted-foreground">
                                L'équipe "{crew?.nom}" a été déployée avec succès.
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Health Tests */}
                      <Card className="border-2 overflow-hidden">
                        <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 pb-3">
                          <CardTitle className="text-base flex items-center gap-2">
                            <Activity className="w-4 h-4 text-primary" />
                            Tests de santé post-déploiement
                            <Badge variant="secondary" className="ml-auto">Optionnel</Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4 space-y-4">
                          <Button 
                            onClick={runHealthTests}
                            disabled={isTesting}
                            size="lg"
                            variant="outline"
                            className="w-full"
                          >
                            {isTesting ? (
                              <>
                                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                Tests en cours...
                              </>
                            ) : (
                              <>
                                <Play className="w-5 h-5 mr-2" />
                                Vérifier la santé des agents
                              </>
                            )}
                          </Button>

                          {agentTestResults.length > 0 && (
                            <div className="space-y-3">
                              {agentTestResults.map((result, i) => (
                                <motion.div
                                  key={result.agentId}
                                  initial={{ opacity: 0, y: 10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ delay: i * 0.1 }}
                                  className={cn(
                                    "flex items-center justify-between p-4 rounded-xl border-2",
                                    result.status === "operational" && "bg-primary/5 border-primary/30",
                                    result.status === "degraded" && "bg-secondary border-border",
                                    result.status === "offline" && "bg-destructive/5 border-destructive/30"
                                  )}
                                >
                                  <div className="flex items-center gap-4">
                                    <AgentStatusIndicator status={result.status} />
                                    <div>
                                      <div className="font-semibold">{result.agentName}</div>
                                      <div className="text-sm text-muted-foreground">
                                        {result.message || result.status}
                                      </div>
                                    </div>
                                  </div>
                                  {result.latencyMs && (
                                    <Badge variant="outline" className="font-mono">
                                      {result.latencyMs}ms
                                    </Badge>
                                  )}
                                </motion.div>
                              ))}
                              
                              {/* Show cancel button if health tests show issues */}
                              {agentTestResults.some(r => r.status === "offline" || r.status === "degraded") && (
                                <Alert className="border-destructive/30 bg-destructive/5 mt-4">
                                  <AlertTriangle className="w-4 h-4 text-destructive" />
                                  <AlertDescription className="text-destructive">
                                    Certains agents ne sont pas opérationnels. Vous pouvez annuler ce déploiement.
                                  </AlertDescription>
                                </Alert>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      {/* Action buttons */}
                      <div className="flex gap-3">
                        {agentTestResults.some(r => r.status === "offline" || r.status === "degraded") && (
                          <Button 
                            onClick={cancelDeployment}
                            disabled={isCanceling}
                            size="lg"
                            variant="destructive"
                            className="flex-1 h-14"
                          >
                            {isCanceling ? (
                              <>
                                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                Annulation...
                              </>
                            ) : (
                              <>
                                <XCircle className="w-5 h-5 mr-2" />
                                Annuler le déploiement
                              </>
                            )}
                          </Button>
                        )}
                        
                        <Button 
                          onClick={finishDeployment}
                          size="lg"
                          className={cn(
                            "h-14 text-lg font-bold bg-gradient-to-r from-primary to-accent",
                            agentTestResults.some(r => r.status === "offline" || r.status === "degraded") ? "flex-1" : "w-full"
                          )}
                        >
                          <CheckCircle2 className="w-6 h-6 mr-3" />
                          Terminer et fermer
                        </Button>
                      </div>
                      
                      {/* Validation Checklist for Step 5 - shows deployment and health status */}
                      {agentTestResults.length > 0 && (
                        <ValidationChecklist checks={getStepValidation(5).checks} />
                      )}
                    </>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation */}
        <div className="px-6 py-4 border-t bg-muted/30">
          <div className="flex justify-between items-center">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
              disabled={currentStep === 1 || isDeployed}
              className="h-11 px-5"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Précédent
            </Button>

            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CircleDot className="w-4 h-4" />
              Étape {currentStep} sur {STEPS.length}
            </div>

            {currentStep === STEPS.length ? (
              isDeployed ? (
                <Button variant="ghost" onClick={() => onOpenChange(false)} className="h-11 px-6">
                  Fermer
                </Button>
              ) : (
                <div className="w-[120px]" />
              )
            ) : (
              <Button
                onClick={() => setCurrentStep(Math.min(STEPS.length, currentStep + 1))}
                disabled={!canProceed}
                className="h-11 px-6"
              >
                Suivant
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Validation checklist component with detailed checks
function ValidationChecklist({ checks }: { checks: ValidationCheck[] }) {
  if (checks.length === 0) return null;
  
  return (
    <Card className="border-2">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <FileCheck className="w-4 h-4 text-primary" />
          Détail des validations
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {checks.map((check, idx) => {
          const Icon = check.result.valid
            ? CheckCircle2
            : check.result.severity === "warning"
            ? AlertTriangle
            : XCircle;
          
          return (
            <div
              key={idx}
              className={cn(
                "flex items-center justify-between p-3 rounded-lg border transition-all",
                check.result.severity === "success" && "bg-primary/5 border-primary/30",
                check.result.severity === "warning" && "bg-secondary border-border",
                check.result.severity === "error" && "bg-destructive/5 border-destructive/30"
              )}
            >
              <div className="flex items-center gap-3">
                <Icon className={cn(
                  "w-4 h-4 shrink-0",
                  check.result.severity === "success" && "text-primary",
                  check.result.severity === "warning" && "text-muted-foreground",
                  check.result.severity === "error" && "text-destructive"
                )} />
                <span className="font-medium text-sm">{check.label}</span>
              </div>
              <span className={cn(
                "text-sm truncate max-w-[200px]",
                check.result.severity === "success" && "text-primary",
                check.result.severity === "warning" && "text-muted-foreground",
                check.result.severity === "error" && "text-destructive"
              )}>
                {check.result.message}
              </span>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
