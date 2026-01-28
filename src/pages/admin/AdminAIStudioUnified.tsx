import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { AIAgentDesignerDialog } from "@/components/admin/AIAgentDesignerDialog";
import { AITeamDesignerDialog } from "@/components/admin/AITeamDesignerDialog";
import { AgentUnifiedEditor } from "@/components/admin/agent-editor";
import { AgentMonitoringPanel } from "@/components/admin/AgentMonitoringPanel";
import { TeamChatDialog } from "@/components/admin/TeamChatDialog";
import { AdvancedFilters, FilterConfig } from "@/components/admin/AdvancedFilters";
import { EntityHistoryDialog } from "@/components/admin/EntityHistoryDialog";
import { CrewAIServersMonitoring } from "@/components/admin/CrewAIServersMonitoring";
import { OrchestratorDelegationsPanel } from "@/components/admin/OrchestratorDelegationsPanel";
import { AgentHealthPanel } from "@/components/admin/AgentHealthPanel";
import { AgentDeploymentWizard } from "@/components/admin/AgentDeploymentWizard";
import { UnifiedDeploymentWizard } from "@/components/admin/UnifiedDeploymentWizard";
import { DeploymentsDashboard } from "@/components/admin/DeploymentsDashboard";
import { SubAgentsManager } from "@/components/admin/SubAgentsManager";
import { AgentSubAgentsPanel } from "@/components/admin/AgentSubAgentsPanel";
import { EnhancedDeploymentsTab } from "@/components/admin/EnhancedDeploymentsTab";
import { TeamMonitoringDialog } from "@/components/admin/team-monitoring";
import { AgentTrainingDialog } from "@/components/admin/AgentTrainingDialog";
import { LiveExecutionViewer } from "@/components/admin/live-execution";
import { syncAgentToDeployments, syncCrewToDeployments } from "@/hooks/useTemplateSyncToDeployments";
import {
  Bot,
  Plus,
  Loader2,
  Pencil,
  Trash2,
  Users,
  Sparkles,
  Search,
  Building2,
  Globe,
  Shuffle,
  Copy,
  Eye,
  Play,
  Server,
  Cloud,
  Upload,
  Settings2,
  ListChecks,
  BarChart3,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  MessageSquare,
  Timer,
  RotateCcw,
  Merge,
  Wrench,
  Activity,
  MessagesSquare,
  History,
  AlertTriangle,
  Crown,
  Heart,
  RefreshCw,
  Rocket,
  GraduationCap,
  Lightbulb,
  TrendingUp,
  CheckCircle,
  BarChart,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

// ==================== TYPES ====================
interface Agent {
  id: string;
  nom: string;
  prenom: string | null;
  description: string | null;
  categorie: string | null;
  agent_type: "orchestrator" | "specialist";
  role_crewai: string | null;
  goal_crewai: string | null;
  backstory_crewai: string | null;
  instructions: string | null;
  tools_crewai: unknown;
  allow_delegation: boolean;
  max_iter: number;
  usage_type: "interne" | "externe" | "mixte";
  actif: boolean;
  est_template: boolean;
  created_at: string;
}

interface Crew {
  id: string;
  nom: string;
  description: string | null;
  objectif: string | null;
  process: "sequential" | "hierarchical";
  is_verbose: boolean;
  use_memory: boolean;
  usage_type: "interne" | "externe" | "mixte";
  actif: boolean;
  client_id: string | null;
  clients?: { nom_entreprise: string };
  created_at: string;
}

interface Task {
  id: string;
  crew_id: string;
  agent_id: string | null;
  nom: string;
  description: string;
  expected_output: string | null;
  async_execution: boolean;
  human_input: boolean;
  ordre: number;
  agents?: { nom: string };
}

interface CrewMember {
  id: string;
  crew_id: string;
  agent_id: string;
  ordre: number;
  agents?: { nom: string; prenom: string | null; role_crewai: string | null; agent_type: string | null };
}

interface Execution {
  id: string;
  crew_id: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled" | "awaiting_human";
  inputs: unknown;
  outputs: unknown;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  execution_time_ms: number | null;
  created_at: string;
  crews?: { nom: string };
}

interface Deployment {
  id: string;
  source_agent_id: string;
  client_id: string;
  deployment_target: string | null;
  auth_type: string | null;
  status: string | null;
  endpoint_url: string | null;
  deployed_at: string | null;
  actif: boolean;
  killswitch_activated: boolean;
  nom: string;
  clients?: { nom_entreprise: string; crewai_endpoint: string | null };
  agents?: { nom: string };
}

interface Client {
  id: string;
  nom_entreprise: string;
}

// ==================== CONSTANTS ====================
const USAGE_TYPES = [
  { value: "interne", label: "Interne (AI Partners)", icon: Building2, color: "bg-purple-500" },
  { value: "externe", label: "Externe (Clients)", icon: Globe, color: "bg-blue-500" },
  { value: "mixte", label: "Mixte (Les deux)", icon: Shuffle, color: "bg-green-500" },
];

const CATEGORIES = [
  { value: "assistant", label: "Assistant" },
  { value: "analyste", label: "Analyste" },
  { value: "commercial", label: "Commercial" },
  { value: "support", label: "Support" },
  { value: "rh", label: "RH" },
  { value: "finance", label: "Finance" },
  { value: "marketing", label: "Marketing" },
  { value: "technique", label: "Technique" },
];

const DEFAULT_AGENT = {
  nom: "",
  prenom: "",
  description: "",
  categorie: "assistant",
  role_crewai: "",
  goal_crewai: "",
  backstory_crewai: "",
  instructions: "",
  mission: "",
  allow_delegation: false,
  max_iter: 15,
  max_rpm: null as number | null,
  usage_type: "interne" as "interne" | "externe" | "mixte",
  actif: true,
  est_template: false,
  tone: "",
  personality_traits: [] as string[],
  communication_style: "",
  expertise_domain: "",
  limites: "",
  sources_donnees: "",
  tools_crewai: [] as string[],
  // Nouveaux champs JSONB pour cohérence avec AgentUnifiedEditor
  agent_type: "specialist" as "orchestrator" | "specialist",
  use_memory: true,
  memory_type: "hybrid" as "short_term" | "long_term" | "hybrid",
  memory_config: { max_context_tokens: 8000, retention_days: 90, type: "hybrid" } as Record<string, unknown>,
  memory_sharing: "private" as "private" | "team" | "global",
  learning_enabled: true,
  learning_config: { auto_improve: true, track_success_patterns: true } as Record<string, unknown>,
  modalities: ["text"] as string[],
  workflow_config: {
    process_type: "sequential",
    steps: ["planification", "execution", "verification", "refinement", "output"],
    allow_loops: true,
    max_iterations: 3,
    human_in_the_loop: false,
    delegation_enabled: false,
  } as Record<string, unknown>,
  deployment_config: {
    environment: "sovereign",
    concurrency_limit: 2,
    auto_scaling: false,
    versioning_enabled: true,
    rollback_enabled: true,
  } as Record<string, unknown>,
  guardrails_config: {
    forbidden_actions: [],
    confidence_threshold: 0.8,
    require_human_validation: false,
    mandatory_logs: true,
    max_autonomous_actions: 5,
  } as Record<string, unknown>,
};

// Suggestions de ton pour l'IA
const TONE_SUGGESTIONS = [
  "Professionnel et courtois",
  "Amical et décontracté",
  "Expert et technique",
  "Empathique et patient",
  "Dynamique et enthousiaste",
  "Formel et précis",
];

// Suggestions de traits de personnalité
const PERSONALITY_SUGGESTIONS = [
  "Proactif - propose des solutions sans attendre",
  "Méthodique - structuré et organisé",
  "Créatif - pense différemment",
  "Analytique - basé sur les données",
  "Pragmatique - orienté résultats",
  "Pédagogue - explique clairement",
];

// Outils disponibles
const AVAILABLE_TOOLS = [
  { id: "web_search", name: "Recherche Web", description: "Recherche d'informations sur internet" },
  { id: "file_reader", name: "Lecture de fichiers", description: "Lire et analyser des fichiers" },
  { id: "code_executor", name: "Exécution de code", description: "Exécuter du code Python" },
  { id: "email_sender", name: "Envoi d'emails", description: "Envoyer des emails automatiquement" },
  { id: "database_query", name: "Requêtes BDD", description: "Interroger des bases de données" },
  { id: "api_caller", name: "Appels API", description: "Appeler des APIs externes" },
  { id: "document_writer", name: "Rédaction documents", description: "Créer des documents structurés" },
  { id: "calculator", name: "Calculateur", description: "Effectuer des calculs complexes" },
  { id: "scraper", name: "Web Scraping", description: "Extraire des données de sites web" },
  { id: "scheduler", name: "Planificateur", description: "Planifier des tâches" },
];

const DEFAULT_CREW = {
  nom: "",
  description: "",
  objectif: "",
  process: "sequential" as "sequential" | "hierarchical",
  is_verbose: false,
  use_memory: false,
  usage_type: "interne" as "interne" | "externe" | "mixte",
  actif: true,
  client_id: null as string | null,
};

const DEFAULT_TASK = {
  nom: "",
  description: "",
  expected_output: "",
  agent_id: null as string | null,
  async_execution: false,
  human_input: false,
};

// ==================== MAIN COMPONENT ====================
export default function AdminAIStudioUnified() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("agents");
  const [searchTerm, setSearchTerm] = useState("");
  const [usageFilter, setUsageFilter] = useState<string>("all");
  
  const navigate = useNavigate();
  
  // Dialog states
  const [showAgentDialog, setShowAgentDialog] = useState(false);
  const [showCrewDialog, setShowCrewDialog] = useState(false);
  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [showDeployDialog, setShowDeployDialog] = useState(false);
  const [showAIAgentDesigner, setShowAIAgentDesigner] = useState(false);
  const [showAITeamDesigner, setShowAITeamDesigner] = useState(false);
  const [showCrewDetail, setShowCrewDetail] = useState(false);
  const [showMergeDialog, setShowMergeDialog] = useState(false);
  const [showTeamChatDialog, setShowTeamChatDialog] = useState(false);
  const [showDeploymentWizard, setShowDeploymentWizard] = useState(false);
  const [wizardAgent, setWizardAgent] = useState<Agent | null>(null);
  const [showUnifiedDeploymentWizard, setShowUnifiedDeploymentWizard] = useState(false);
  
  // Unified Editor state
  const [showUnifiedEditor, setShowUnifiedEditor] = useState(false);
  const [unifiedEditorAgentId, setUnifiedEditorAgentId] = useState<string | null>(null);
  const [wizardCrew, setWizardCrew] = useState<Crew | null>(null);
  const [monitoringSubTab, setMonitoringSubTab] = useState<"health" | "live" | "agents" | "servers" | "metrics">("health");
  const [selectedCrewsForMerge, setSelectedCrewsForMerge] = useState<string[]>([]);
  const [mergedCrewName, setMergedCrewName] = useState("");
  const [mergedCrewDescription, setMergedCrewDescription] = useState("");
  const [editingTeamData, setEditingTeamData] = useState<Crew | null>(null);
  const [monitoringCrew, setMonitoringCrew] = useState<{ id: string; name: string } | null>(null);
  const [trainingAgent, setTrainingAgent] = useState<{ id: string; name: string } | null>(null);
  
  // Query to fetch agents when editing a team
  const { data: editingTeamAgents = [] } = useQuery({
    queryKey: ["editing-team-agents", editingTeamData?.id],
    queryFn: async () => {
      if (!editingTeamData?.id) return [];
      const { data, error } = await supabase
        .from("crew_members")
        .select(`
          agent_id,
          ordre,
          agents (
            id, nom, prenom, role_crewai, goal_crewai, backstory_crewai, 
            instructions, allow_delegation, agent_type, tools_crewai
          )
        `)
        .eq("crew_id", editingTeamData.id)
        .order("ordre");
      if (error) throw error;
      
      // Transform to TeamAgent format expected by AITeamDesignerDialog
      return (data || []).map((m: any) => ({
        nom_agent: m.agents?.nom || "",
        prenom: m.agents?.prenom || "",
        role_crewai: m.agents?.role_crewai || "",
        goal_crewai: m.agents?.goal_crewai || "",
        backstory_crewai: m.agents?.backstory_crewai || "",
        instructions: m.agents?.instructions || "",
        allow_delegation: m.agents?.allow_delegation ?? false,
        tools: [],
        tasks: [],
        agent_type: (m.agents?.agent_type as "orchestrator" | "specialist") || "specialist",
      }));
    },
    enabled: !!editingTeamData?.id,
  });
  
  // Edit states
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [editingCrew, setEditingCrew] = useState<Crew | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [selectedCrew, setSelectedCrew] = useState<Crew | null>(null);
  const [deployingAgent, setDeployingAgent] = useState<Agent | null>(null);
  
  // Form states
  const [agentForm, setAgentForm] = useState(DEFAULT_AGENT);
  const [crewForm, setCrewForm] = useState(DEFAULT_CREW);
  const [crewSelectedAgents, setCrewSelectedAgents] = useState<string[]>([]); // Agents to add when creating crew
  const [taskForm, setTaskForm] = useState(DEFAULT_TASK);
  const [deployForm, setDeployForm] = useState({
    client_id: "",
    deployment_target: "serveur_aipartners" as "serveur_client" | "serveur_aipartners",
    auth_type: "basic" as "basic" | "client_integration" | "oauth",
    endpoint_url: "",
  });

  // Sandbox states
  const [sandboxMode, setSandboxMode] = useState<"agent" | "crew">("agent");
  const [sandboxAgentId, setSandboxAgentId] = useState<string>("");
  const [sandboxCrewId, setSandboxCrewId] = useState<string>("");
  const [sandboxPrompt, setSandboxPrompt] = useState("");
  const [sandboxResponse, setSandboxResponse] = useState<string | null>(null);
  const [sandboxResponseTime, setSandboxResponseTime] = useState<number | null>(null);
  const [sandboxLoading, setSandboxLoading] = useState(false);

  // ==================== BULK SELECTION STATES ====================
  const [selectedAgents, setSelectedAgents] = useState<string[]>([]);
  const [selectedCrews, setSelectedCrews] = useState<string[]>([]);
  const [showAssignClientDialog, setShowAssignClientDialog] = useState(false);
  const [showChangeUsageDialog, setShowChangeUsageDialog] = useState(false);
  const [assignToClientId, setAssignToClientId] = useState<string>("");
  const [newUsageType, setNewUsageType] = useState<"interne" | "externe" | "mixte">("interne");
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [isSyncingCrew, setIsSyncingCrew] = useState(false);

  // ==================== ADVANCED FILTERS STATES ====================
  const [agentFilters, setAgentFilters] = useState<FilterConfig>({
    categories: [],
    usageTypes: [],
    statuses: [],
    isTemplate: null,
    dateFrom: undefined,
    dateTo: undefined,
    hasClient: null,
  });
  const [crewFilters, setCrewFilters] = useState<FilterConfig>({
    categories: [],
    usageTypes: [],
    statuses: [],
    isTemplate: null,
    dateFrom: undefined,
    dateTo: undefined,
    hasClient: null,
  });

  // ==================== HISTORY DIALOG STATES ====================
  const [showHistoryDialog, setShowHistoryDialog] = useState(false);
  const [historyEntityType, setHistoryEntityType] = useState<"agent" | "crew">("agent");
  const [historyEntityId, setHistoryEntityId] = useState<string>("");
  const [historyEntityName, setHistoryEntityName] = useState<string>("");

  // ==================== QUERIES ====================
  const { data: agents = [], isLoading: agentsLoading } = useQuery({
    queryKey: ["unified-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Agent[];
    },
  });

  const { data: crews = [], isLoading: crewsLoading } = useQuery({
    queryKey: ["unified-crews"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crews")
        .select("*, clients(nom_entreprise)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Crew[];
    },
  });

  // Fetch crew members first, then tasks from all member agents
  const { data: crewMembers = [] } = useQuery({
    queryKey: ["unified-crew-members", selectedCrew?.id],
    queryFn: async () => {
      if (!selectedCrew) return [];
      const { data, error } = await supabase
        .from("crew_members")
        .select("*, agents(nom, prenom, role_crewai, agent_type)")
        .eq("crew_id", selectedCrew.id)
        .order("ordre");
      if (error) throw error;
      return data as CrewMember[];
    },
    enabled: !!selectedCrew,
  });

  // Tasks = all tasks from crew's member agents
  const { data: tasks = [] } = useQuery({
    queryKey: ["unified-tasks", selectedCrew?.id, crewMembers],
    queryFn: async () => {
      if (!selectedCrew || crewMembers.length === 0) return [];
      
      // Get agent IDs from crew members
      const agentIds = crewMembers.map(m => m.agent_id);
      
      // Fetch tasks assigned to any of these agents
      const { data, error } = await supabase
        .from("tasks")
        .select("*, agents(nom, prenom)")
        .in("agent_id", agentIds)
        .order("ordre");
      if (error) throw error;
      return data as Task[];
    },
    enabled: !!selectedCrew && crewMembers.length > 0,
  });

  const { data: executions = [] } = useQuery({
    queryKey: ["unified-executions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("executions")
        .select("*, crews(nom)")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as Execution[];
    },
  });

  const { data: deployments = [] } = useQuery({
    queryKey: ["unified-deployments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_deployments")
        .select("*, clients(nom_entreprise, crewai_endpoint), agents:source_agent_id(nom)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Deployment[];
    },
  });

  // Fetch deployed crews (for chat functionality)
  const { data: crewDeployments = [] } = useQuery({
    queryKey: ["unified-crew-deployments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crew_deployments")
        .select(`
          id,
          nom,
          description,
          process,
          actif,
          status,
          usage_type,
          client_id,
          source_crew_id,
          clients(nom_entreprise),
          crews:source_crew_id(objectif, use_memory),
          crew_deployment_members(id)
        `)
        .eq("actif", true)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["all-clients"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, nom_entreprise")
        .order("nom_entreprise");
      if (error) throw error;
      return data as Client[];
    },
  });

  // ==================== MONITORING QUERIES (from AdminMonitoring) ====================
  const { data: monitoringData = [], isLoading: loadingMonitoring } = useQuery({
    queryKey: ["monitoring-ia"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("monitoring_ia")
        .select("*, agents_ia(nom_agent, projets(nom_projet, clients(nom_entreprise)))")
        .order("periode", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: suggestionsData = [], isLoading: loadingSuggestions } = useQuery({
    queryKey: ["suggestions-ia-ops"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("suggestions_ia_ops")
        .select("*, agents_ia(nom_agent, projets(nom_projet))")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Stats derived from monitoring data
  const monitoringStats = {
    totalRequetes: monitoringData?.reduce((acc, m) => acc + (m as any).nb_requetes, 0) || 0,
    avgSatisfaction:
      monitoringData?.length
        ? (monitoringData.reduce((acc, m) => acc + ((m as any).score_satisfaction || 0), 0) / monitoringData.length).toFixed(1)
        : "N/A",
    avgResponseTime:
      monitoringData?.length
        ? Math.round(monitoringData.reduce((acc, m) => acc + ((m as any).temps_moyen_reponse_ms || 0), 0) / monitoringData.length)
        : 0,
    pendingSuggestions: suggestionsData?.filter((s: any) => !s.traite).length || 0,
  };

  const markSuggestionProcessed = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("suggestions_ia_ops").update({ traite: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suggestions-ia-ops"] });
      toast.success("Suggestion marquée comme traitée");
    },
  });

  const getSuggestionTypeIcon = (type: string) => {
    switch (type) {
      case "performance":
        return <TrendingUp className="w-4 h-4" />;
      case "qualite":
        return <CheckCircle className="w-4 h-4" />;
      case "securite":
        return <AlertTriangle className="w-4 h-4" />;
      default:
        return <Lightbulb className="w-4 h-4" />;
    }
  };

  const getPriorityBadge = (priorite: string) => {
    const variants: Record<string, "secondary" | "default" | "destructive"> = {
      basse: "secondary",
      normale: "default",
      haute: "destructive",
    };
    return <Badge variant={variants[priorite] || "secondary"}>{priorite}</Badge>;
  };

  // ==================== MUTATIONS ====================
  const saveAgentMutation = useMutation({
    mutationFn: async (data: typeof agentForm & { id?: string }) => {
      const payload = {
        nom: data.nom,
        prenom: data.prenom || null,
        description: data.description || null,
        categorie: data.categorie,
        role_crewai: data.role_crewai || null,
        goal_crewai: data.goal_crewai || null,
        backstory_crewai: data.backstory_crewai || null,
        instructions: data.instructions || null,
        allow_delegation: data.allow_delegation,
        max_iter: data.max_iter,
        usage_type: data.usage_type,
        actif: data.actif,
        est_template: data.est_template,
      };
      
      if (data.id) {
        const { error } = await supabase.from("agents").update(payload).eq("id", data.id);
        if (error) throw error;
        
        // Sync template changes to all active deployments
        await syncAgentToDeployments(data.id, payload, { silent: false });
      } else {
        const { error } = await supabase.from("agents").insert(payload as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unified-agents"] });
      setShowAgentDialog(false);
      resetAgentForm();
      toast.success(editingAgent ? "Agent mis à jour" : "Agent créé");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteAgentMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unified-agents"] });
      toast.success("Agent supprimé");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const duplicateAgentMutation = useMutation({
    mutationFn: async (agent: Agent) => {
      const { error } = await supabase.from("agents").insert([{
        nom: `${agent.nom} (copie)`,
        prenom: agent.prenom,
        description: agent.description,
        categorie: agent.categorie,
        role_crewai: agent.role_crewai,
        goal_crewai: agent.goal_crewai,
        backstory_crewai: agent.backstory_crewai,
        instructions: agent.instructions,
        tools_crewai: agent.tools_crewai as any,
        allow_delegation: agent.allow_delegation,
        max_iter: agent.max_iter,
        usage_type: agent.usage_type,
        actif: agent.actif,
        est_template: agent.est_template,
      }]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unified-agents"] });
      toast.success("Agent dupliqué");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const saveCrewMutation = useMutation({
    mutationFn: async (data: typeof crewForm & { id?: string; selectedAgentIds?: string[] }) => {
      const payload = {
        nom: data.nom,
        description: data.description || null,
        objectif: data.objectif || null,
        process: data.process,
        is_verbose: data.is_verbose,
        use_memory: data.use_memory,
        usage_type: data.usage_type,
        actif: data.actif,
        client_id: data.client_id || null,
      };
      
      if (data.id) {
        const { error } = await supabase.from("crews").update(payload).eq("id", data.id);
        if (error) throw error;
        
        // Sync template changes to all active deployments
        await syncCrewToDeployments(data.id, payload, { silent: false });
      } else {
        // Create the crew and get its ID
        const { data: newCrew, error: crewError } = await supabase
          .from("crews")
          .insert(payload)
          .select()
          .single();
        if (crewError) throw crewError;

        // If agents were selected, add them as crew members
        if (data.selectedAgentIds && data.selectedAgentIds.length > 0 && newCrew) {
          const membersToInsert = data.selectedAgentIds.map((agentId, index) => ({
            crew_id: newCrew.id,
            agent_id: agentId,
            ordre: index,
          }));

          const { error: membersError } = await supabase
            .from("crew_members")
            .insert(membersToInsert);
          if (membersError) throw membersError;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unified-crews"] });
      queryClient.invalidateQueries({ queryKey: ["unified-crew-members"] });
      setShowCrewDialog(false);
      resetCrewForm();
      setCrewSelectedAgents([]);
      toast.success(editingCrew ? "Équipe mise à jour" : "Équipe créée");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteCrewMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("crews").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unified-crews"] });
      toast.success("Équipe supprimée");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const saveTaskMutation = useMutation({
    mutationFn: async (data: typeof taskForm & { id?: string; crew_id: string; ordre?: number }) => {
      const payload = {
        crew_id: data.crew_id,
        nom: data.nom,
        description: data.description,
        expected_output: data.expected_output || null,
        agent_id: data.agent_id || null,
        async_execution: data.async_execution,
        human_input: data.human_input,
        ordre: data.ordre ?? tasks.length,
      };
      
      if (data.id) {
        const { error } = await supabase.from("tasks").update(payload).eq("id", data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("tasks").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unified-tasks", selectedCrew?.id] });
      setShowTaskDialog(false);
      resetTaskForm();
      toast.success(editingTask ? "Tâche mise à jour" : "Tâche créée");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const addCrewMemberMutation = useMutation({
    mutationFn: async ({ crewId, agentId }: { crewId: string; agentId: string }) => {
      const maxOrdre = crewMembers.reduce((max, m) => Math.max(max, m.ordre), -1);
      const { error } = await supabase.from("crew_members").insert({
        crew_id: crewId,
        agent_id: agentId,
        ordre: maxOrdre + 1,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unified-crew-members", selectedCrew?.id] });
      toast.success("Agent ajouté à l'équipe");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const removeCrewMemberMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("crew_members").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unified-crew-members", selectedCrew?.id] });
      toast.success("Agent retiré de l'équipe");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deployAgentMutation = useMutation({
    mutationFn: async (data: typeof deployForm & { source_agent_id: string }) => {
      const { error } = await supabase.from("agent_deployments").insert({
        source_agent_id: data.source_agent_id,
        client_id: data.client_id,
        nom: deployingAgent?.nom || "Agent déployé",
        deployment_target: data.deployment_target,
        auth_type: data.auth_type,
        endpoint_url: data.endpoint_url || null,
        status: "pending",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unified-deployments"] });
      setShowDeployDialog(false);
      setDeployingAgent(null);
      toast.success("Déploiement créé");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const mergeCrewsMutation = useMutation({
    mutationFn: async ({ name, description, crewIds }: { name: string; description: string; crewIds: string[] }) => {
      // 1. Create the new merged crew
      const { data: newCrew, error: crewError } = await supabase
        .from("crews")
        .insert({
          nom: name,
          description: description || `Équipe fusionnée à partir de ${crewIds.length} équipes`,
          process: "sequential",
          is_verbose: false,
          use_memory: true,
          usage_type: "interne",
          actif: true,
        })
        .select()
        .single();
      
      if (crewError) throw crewError;

      // 2. Get all members from source crews
      const { data: sourceMembers, error: membersError } = await supabase
        .from("crew_members")
        .select("agent_id, ordre")
        .in("crew_id", crewIds)
        .order("ordre");
      
      if (membersError) throw membersError;

      // 3. Get unique agent IDs (avoid duplicates)
      const uniqueAgentIds = [...new Set(sourceMembers?.map(m => m.agent_id) || [])];
      
      // 4. Add members to new crew
      if (uniqueAgentIds.length > 0) {
        const membersToInsert = uniqueAgentIds.map((agentId, index) => ({
          crew_id: newCrew.id,
          agent_id: agentId,
          ordre: index,
        }));

        const { error: insertMembersError } = await supabase
          .from("crew_members")
          .insert(membersToInsert);
        
        if (insertMembersError) throw insertMembersError;
      }

      // 5. Get all tasks from source crews
      const { data: sourceTasks, error: tasksError } = await supabase
        .from("tasks")
        .select("*")
        .in("crew_id", crewIds)
        .order("ordre");
      
      if (tasksError) throw tasksError;

      // 6. Add tasks to new crew
      if (sourceTasks && sourceTasks.length > 0) {
        const tasksToInsert = sourceTasks.map((task, index) => ({
          crew_id: newCrew.id,
          nom: task.nom,
          description: task.description,
          expected_output: task.expected_output,
          agent_id: task.agent_id,
          async_execution: task.async_execution,
          human_input: task.human_input,
          ordre: index,
        }));

        const { error: insertTasksError } = await supabase
          .from("tasks")
          .insert(tasksToInsert);
        
        if (insertTasksError) throw insertTasksError;
      }

      return newCrew;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unified-crews"] });
      queryClient.invalidateQueries({ queryKey: ["unified-crew-members"] });
      queryClient.invalidateQueries({ queryKey: ["unified-tasks"] });
      setShowMergeDialog(false);
      setSelectedCrewsForMerge([]);
      setMergedCrewName("");
      setMergedCrewDescription("");
      toast.success("Équipes fusionnées avec succès");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // ==================== BULK ACTION HANDLERS ====================
  const handleBulkDelete = async () => {
    const items = activeTab === "agents" ? selectedAgents : selectedCrews;
    const table = activeTab === "agents" ? "agents" : "crews";
    const label = activeTab === "agents" ? "agent(s)" : "équipe(s)";
    
    if (!confirm(`Supprimer ${items.length} ${label} ? Cette action est irréversible.`)) return;
    
    setBulkProcessing(true);
    try {
      const { error } = await supabase.from(table).delete().in("id", items);
      if (error) throw error;
      
      toast.success(`${items.length} ${label} supprimé(s)`);
      queryClient.invalidateQueries({ queryKey: [`unified-${table}`] });
      setSelectedAgents([]);
      setSelectedCrews([]);
    } catch (error) {
      toast.error("Erreur lors de la suppression");
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleBulkDuplicate = async () => {
    setBulkProcessing(true);
    try {
      if (activeTab === "agents") {
        const agentsToDuplicate = agents.filter(a => selectedAgents.includes(a.id));
        for (const agent of agentsToDuplicate) {
          await duplicateAgentMutation.mutateAsync(agent);
        }
        setSelectedAgents([]);
      } else {
        const crewsToDuplicate = crews.filter(c => selectedCrews.includes(c.id));
        for (const crew of crewsToDuplicate) {
          // Duplicate the crew
          const { data: newCrew, error: crewError } = await supabase.from("crews").insert({
            nom: `${crew.nom} (copie)`,
            description: crew.description,
            objectif: crew.objectif,
            process: crew.process,
            is_verbose: crew.is_verbose,
            use_memory: crew.use_memory,
            usage_type: crew.usage_type,
            actif: crew.actif,
            client_id: crew.client_id,
          }).select().single();
          
          if (crewError) throw crewError;

          // Copy members
          const { data: members } = await supabase.from("crew_members")
            .select("*").eq("crew_id", crew.id);
          if (members && newCrew) {
            await supabase.from("crew_members").insert(
              members.map(m => ({ crew_id: newCrew.id, agent_id: m.agent_id, ordre: m.ordre }))
            );
          }

          // Copy tasks
          const { data: crewTasks } = await supabase.from("tasks")
            .select("*").eq("crew_id", crew.id);
          if (crewTasks && newCrew) {
            await supabase.from("tasks").insert(
              crewTasks.map(t => ({ 
                crew_id: newCrew.id, 
                nom: t.nom, 
                description: t.description,
                expected_output: t.expected_output,
                agent_id: t.agent_id,
                async_execution: t.async_execution,
                human_input: t.human_input,
                ordre: t.ordre 
              }))
            );
          }
        }
        queryClient.invalidateQueries({ queryKey: ["unified-crews"] });
        setSelectedCrews([]);
      }
      toast.success("Éléments dupliqués avec succès");
    } catch (error) {
      toast.error("Erreur lors de la duplication");
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleAssignToClient = async () => {
    setBulkProcessing(true);
    try {
      if (activeTab === "agents") {
        // For agents, create deployments
        const agentsToAssign = agents.filter(a => selectedAgents.includes(a.id));
        for (const agent of agentsToAssign) {
          await supabase.from("agent_deployments").insert({
            source_agent_id: agent.id,
            client_id: assignToClientId,
            nom: agent.nom,
            deployment_target: "serveur_aipartners",
            auth_type: "basic",
            status: "pending",
          });
        }
        toast.success(`${selectedAgents.length} agent(s) attribué(s) au client`);
        queryClient.invalidateQueries({ queryKey: ["unified-deployments"] });
        setSelectedAgents([]);
      } else {
        // For crews, update client_id
        await supabase.from("crews").update({ 
          client_id: assignToClientId === "none" ? null : assignToClientId 
        }).in("id", selectedCrews);
        
        toast.success(`${selectedCrews.length} équipe(s) attribuée(s) au client`);
        queryClient.invalidateQueries({ queryKey: ["unified-crews"] });
        setSelectedCrews([]);
      }
      setShowAssignClientDialog(false);
      setAssignToClientId("");
    } catch (error) {
      toast.error("Erreur lors de l'attribution");
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleChangeUsageType = async () => {
    const items = activeTab === "agents" ? selectedAgents : selectedCrews;
    const table = activeTab === "agents" ? "agents" : "crews";
    
    setBulkProcessing(true);
    try {
      await supabase.from(table).update({ usage_type: newUsageType }).in("id", items);
      
      toast.success(`Type d'usage mis à jour pour ${items.length} élément(s)`);
      queryClient.invalidateQueries({ queryKey: [`unified-${table}`] });
      setShowChangeUsageDialog(false);
      setSelectedAgents([]);
      setSelectedCrews([]);
    } catch (error) {
      toast.error("Erreur lors de la mise à jour");
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleMergeSelectedCrews = () => {
    setSelectedCrewsForMerge(selectedCrews);
    setShowMergeDialog(true);
  };

  const clearSelection = () => {
    setSelectedAgents([]);
    setSelectedCrews([]);
  };

  const resetAgentForm = () => {
    setAgentForm(DEFAULT_AGENT);
    setEditingAgent(null);
  };

  const resetCrewForm = () => {
    setCrewForm(DEFAULT_CREW);
    setEditingCrew(null);
    setCrewSelectedAgents([]);
  };

  const resetTaskForm = () => {
    setTaskForm(DEFAULT_TASK);
    setEditingTask(null);
  };

  const openEditAgent = (agent: Agent) => {
    // Utiliser le nouvel éditeur unifié au lieu de l'ancien formulaire
    setUnifiedEditorAgentId(agent.id);
    setShowUnifiedEditor(true);
  };

  const openEditCrew = (crew: Crew) => {
    setEditingCrew(crew);
    setCrewForm({
      nom: crew.nom,
      description: crew.description || "",
      objectif: crew.objectif || "",
      process: crew.process,
      is_verbose: crew.is_verbose,
      use_memory: crew.use_memory,
      usage_type: crew.usage_type,
      actif: crew.actif,
      client_id: crew.client_id,
    });
    setShowCrewDialog(true);
  };

  const openCrewDetail = (crew: Crew) => {
    setSelectedCrew(crew);
    setShowCrewDetail(true);
  };

  const openDeployAgent = (agent: Agent) => {
    setDeployingAgent(agent);
    setDeployForm({
      client_id: "",
      deployment_target: "serveur_aipartners",
      auth_type: "basic",
      endpoint_url: "",
    });
    setShowDeployDialog(true);
  };

  // Filter functions with advanced filters
  const filteredAgents = agents.filter((agent) => {
    const matchesSearch = agent.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      agent.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesUsage = usageFilter === "all" || agent.usage_type === usageFilter;
    const matchesCategory = agentFilters.categories.length === 0 || agentFilters.categories.includes(agent.categorie || "");
    const matchesAdvancedUsage = agentFilters.usageTypes.length === 0 || agentFilters.usageTypes.includes(agent.usage_type);
    const matchesStatus = agentFilters.statuses.length === 0 || 
      (agentFilters.statuses.includes("actif") && agent.actif) ||
      (agentFilters.statuses.includes("inactif") && !agent.actif);
    const matchesTemplate = agentFilters.isTemplate === null || agent.est_template === agentFilters.isTemplate;
    const matchesDateFrom = !agentFilters.dateFrom || new Date(agent.created_at) >= agentFilters.dateFrom;
    const matchesDateTo = !agentFilters.dateTo || new Date(agent.created_at) <= agentFilters.dateTo;
    
    return matchesSearch && matchesUsage && matchesCategory && matchesAdvancedUsage && 
           matchesStatus && matchesTemplate && matchesDateFrom && matchesDateTo;
  });

  const filteredCrews = crews.filter((crew) => {
    const matchesSearch = crew.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      crew.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesUsage = usageFilter === "all" || crew.usage_type === usageFilter;
    const matchesAdvancedUsage = crewFilters.usageTypes.length === 0 || crewFilters.usageTypes.includes(crew.usage_type);
    const matchesStatus = crewFilters.statuses.length === 0 || 
      (crewFilters.statuses.includes("actif") && crew.actif) ||
      (crewFilters.statuses.includes("inactif") && !crew.actif);
    const matchesDateFrom = !crewFilters.dateFrom || new Date(crew.created_at) >= crewFilters.dateFrom;
    const matchesDateTo = !crewFilters.dateTo || new Date(crew.created_at) <= crewFilters.dateTo;
    const matchesClient = crewFilters.hasClient === null || 
      (crewFilters.hasClient && crew.client_id) ||
      (!crewFilters.hasClient && !crew.client_id);
    
    return matchesSearch && matchesUsage && matchesAdvancedUsage && matchesStatus && 
           matchesDateFrom && matchesDateTo && matchesClient;
  });

  const openHistory = (entityType: "agent" | "crew", id: string, name: string) => {
    setHistoryEntityType(entityType);
    setHistoryEntityId(id);
    setHistoryEntityName(name);
    setShowHistoryDialog(true);
  };

  const getUsageBadge = (usageType: string) => {
    const config = USAGE_TYPES.find(u => u.value === usageType);
    if (!config) return null;
    const Icon = config.icon;
    return (
      <Badge variant="outline" className={cn("gap-1", 
        usageType === "interne" && "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-300",
        usageType === "externe" && "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300",
        usageType === "mixte" && "bg-green-50 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-300",
      )}>
        <Icon className="w-3 h-3" />
        {config.label.split(" ")[0]}
      </Badge>
    );
  };

  const getStatusBadge = (status: string) => {
    const configs: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; icon: typeof CheckCircle2 }> = {
      pending: { variant: "outline", icon: Clock },
      running: { variant: "default", icon: Play },
      completed: { variant: "secondary", icon: CheckCircle2 },
      failed: { variant: "destructive", icon: XCircle },
      cancelled: { variant: "outline", icon: XCircle },
    };
    const config = configs[status] || configs.pending;
    const Icon = config.icon;
    return (
      <Badge variant={config.variant} className="gap-1">
        <Icon className="w-3 h-3" />
        {status}
      </Badge>
    );
  };

  // Check if all filtered items are selected
  const allAgentsSelected = filteredAgents.length > 0 && filteredAgents.every(a => selectedAgents.includes(a.id));
  const allCrewsSelected = filteredCrews.length > 0 && filteredCrews.every(c => selectedCrews.includes(c.id));

  // ==================== RENDER ====================
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-primary" />
            AI Studio
          </h1>
          <p className="text-muted-foreground">
            Gestion unifiée des agents, équipes et déploiements IA
          </p>
        </div>
        <Button variant="outline" onClick={() => setShowUnifiedDeploymentWizard(true)} className="border-amber-400 hover:bg-amber-50">
          <Rocket className="w-4 h-4 mr-2 text-amber-600" />
          Déployer
        </Button>
      </div>

      {/* Filters + AI Creation Buttons */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex gap-4 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={usageFilter} onValueChange={setUsageFilter}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Filtrer par usage" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les usages</SelectItem>
              {USAGE_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        {/* AI Creation Buttons - unified in header */}
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowAIAgentDesigner(true)} className="border-primary/50 hover:bg-primary/10 gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            Agent IA
          </Button>
          <Button variant="outline" onClick={() => setShowAITeamDesigner(true)} className="border-primary/50 hover:bg-primary/10 gap-2">
            <Users className="w-4 h-4 text-primary" />
            Équipe IA
          </Button>
        </div>
      </div>

      {/* Main Tabs - 2 rows for better UX */}
      <Tabs value={activeTab} onValueChange={(tab) => { setActiveTab(tab); clearSelection(); }}>
        <div className="space-y-2">
          {/* Row 1: Core entities */}
          <TabsList className="h-auto p-1 flex flex-wrap gap-1 w-full bg-muted/50">
            <TabsTrigger value="agents" className="flex items-center gap-2 data-[state=active]:bg-background">
              <Bot className="w-4 h-4" />
              <span className="hidden sm:inline">Agents</span>
              <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{filteredAgents.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="sub-agents" className="flex items-center gap-2 data-[state=active]:bg-background">
              <Wrench className="w-4 h-4" />
              <span className="hidden sm:inline">Sous-Agents</span>
            </TabsTrigger>
            <TabsTrigger value="crews" className="flex items-center gap-2 data-[state=active]:bg-background">
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">Équipes</span>
              <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{filteredCrews.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="delegations" className="flex items-center gap-2 data-[state=active]:bg-background">
              <Crown className="w-4 h-4" />
              <span className="hidden sm:inline">Délégations</span>
            </TabsTrigger>
            <TabsTrigger value="deployments-enhanced" className="flex items-center gap-2 data-[state=active]:bg-background border-l border-border/50 ml-2 pl-3">
              <Rocket className="w-4 h-4 text-amber-500" />
              <span className="hidden sm:inline">Déploiements</span>
              <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{deployments.length}</Badge>
            </TabsTrigger>
          </TabsList>
          
          {/* Row 2: Operations & monitoring */}
          <TabsList className="h-auto p-1 flex flex-wrap gap-1 w-full bg-muted/30">
            <TabsTrigger value="chat" className="flex items-center gap-2 data-[state=active]:bg-background">
              <MessagesSquare className="w-4 h-4" />
              <span className="hidden sm:inline">Discussion</span>
            </TabsTrigger>
            <TabsTrigger value="sandbox" className="flex items-center gap-2 data-[state=active]:bg-background">
              <MessageSquare className="w-4 h-4" />
              <span className="hidden sm:inline">Sandbox</span>
            </TabsTrigger>
            <TabsTrigger value="executions" className="flex items-center gap-2 data-[state=active]:bg-background">
              <Play className="w-4 h-4" />
              <span className="hidden sm:inline">Exécutions</span>
              <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{executions.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="monitoring" className="flex items-center gap-2 data-[state=active]:bg-background border-l border-border/50 ml-2 pl-3">
              <Activity className="w-4 h-4" />
              <span className="hidden sm:inline">Monitoring</span>
            </TabsTrigger>
            <TabsTrigger value="stats" className="flex items-center gap-2 data-[state=active]:bg-background">
              <BarChart3 className="w-4 h-4" />
              <span className="hidden sm:inline">Stats</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ==================== AGENTS TAB ==================== */}
        <TabsContent value="agents" className="space-y-4">
          <div className="flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <Checkbox
                  checked={allAgentsSelected}
                  onCheckedChange={(checked) => {
                    setSelectedAgents(checked ? filteredAgents.map(a => a.id) : []);
                  }}
                />
                <span className="text-sm text-muted-foreground">
                  {selectedAgents.length > 0 
                    ? `${selectedAgents.length} sélectionné(s)` 
                    : "Tout sélectionner"}
                </span>
              </div>
              <div className="flex gap-2">
                {selectedAgents.length >= 2 && (
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      resetCrewForm();
                      setCrewSelectedAgents(selectedAgents);
                      setShowCrewDialog(true);
                    }}
                    className="border-primary/50"
                  >
                    <Users className="w-4 h-4 mr-2" />
                    Créer une équipe ({selectedAgents.length} agents)
                  </Button>
                )}
                <Button onClick={() => { resetAgentForm(); setShowAgentDialog(true); }}>
                  <Plus className="w-4 h-4 mr-2" />
                  Nouvel Agent
                </Button>
              </div>
            </div>
            <AdvancedFilters
              filters={agentFilters}
              onFiltersChange={setAgentFilters}
              categories={CATEGORIES}
              showTemplateFilter={true}
              showClientFilter={false}
              entityType="agents"
            />
          </div>

          {agentsLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40px]">
                    <Checkbox
                      checked={allAgentsSelected}
                      onCheckedChange={(checked) => {
                        setSelectedAgents(checked ? filteredAgents.map(a => a.id) : []);
                      }}
                    />
                  </TableHead>
                  <TableHead>Agent</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Usage</TableHead>
                  <TableHead>Rôle CrewAI</TableHead>
                  <TableHead>Template</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAgents.map((agent) => (
                  <TableRow key={agent.id} className={cn(selectedAgents.includes(agent.id) && "bg-primary/5")}>
                    <TableCell>
                      <Checkbox
                        checked={selectedAgents.includes(agent.id)}
                        onCheckedChange={(checked) => {
                          setSelectedAgents(prev => 
                            checked 
                              ? [...prev, agent.id]
                              : prev.filter(id => id !== agent.id)
                          );
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Bot className="w-4 h-4 text-primary" />
                        <div>
                          <span className="font-medium">
                            {agent.prenom && <span className="text-muted-foreground">{agent.prenom} • </span>}
                            {agent.nom}
                          </span>
                          {agent.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1">{agent.description}</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{agent.categorie || "assistant"}</Badge>
                    </TableCell>
                    <TableCell>{getUsageBadge(agent.usage_type)}</TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">{agent.role_crewai || "-"}</span>
                    </TableCell>
                    <TableCell>
                      {agent.est_template && <Badge variant="secondary">Template</Badge>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={agent.actif ? "default" : "secondary"}>
                        {agent.actif ? "Actif" : "Inactif"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openHistory("agent", agent.id, agent.nom)} title="Historique">
                          <History className="w-4 h-4" />
                        </Button>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => {
                                  setWizardAgent(agent);
                                  setShowDeploymentWizard(true);
                                }} 
                                title="Assistant de déploiement"
                              >
                                <Rocket className="w-4 h-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Assistant de déploiement guidé</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        {(agent.usage_type === "externe" || agent.usage_type === "mixte") && (
                          <Button variant="ghost" size="icon" onClick={() => openDeployAgent(agent)} title="Déploiement rapide">
                            <Upload className="w-4 h-4" />
                          </Button>
                        )}
                        {/* Training button for template agents */}
                        {agent.est_template && (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  onClick={() => setTrainingAgent({ id: agent.id, name: agent.nom })}
                                  title="Entraîner l'agent"
                                  className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                                >
                                  <GraduationCap className="w-4 h-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Training AI - Entraîner le template</TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        )}
                        <Button variant="ghost" size="icon" onClick={() => duplicateAgentMutation.mutate(agent)} title="Dupliquer">
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openEditAgent(agent)} title="Modifier">
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => {
                          if (confirm("Supprimer cet agent ?")) deleteAgentMutation.mutate(agent.id);
                        }} title="Supprimer">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        {/* ==================== SUB-AGENTS TAB ==================== */}
        <TabsContent value="sub-agents" className="space-y-4">
          <SubAgentsManager />
        </TabsContent>

        {/* ==================== CREWS TAB ==================== */}
        <TabsContent value="crews" className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <Checkbox
                checked={allCrewsSelected}
                onCheckedChange={(checked) => {
                  setSelectedCrews(checked ? filteredCrews.map(c => c.id) : []);
                }}
              />
              <span className="text-sm text-muted-foreground">
                {selectedCrews.length > 0 
                  ? `${selectedCrews.length} sélectionnée(s)` 
                  : "Tout sélectionner"}
              </span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setShowMergeDialog(true)}>
                <Merge className="w-4 h-4 mr-2" />
                Fusionner
              </Button>
              <Button onClick={() => { resetCrewForm(); setShowCrewDialog(true); }}>
                <Plus className="w-4 h-4 mr-2" />
                Nouvelle Équipe
              </Button>
            </div>
          </div>

          {crewsLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCrews.map((crew) => (
                <Card 
                  key={crew.id} 
                  className={cn(
                    "hover:border-primary/50 transition-colors relative",
                    selectedCrews.includes(crew.id) && "ring-2 ring-primary bg-primary/5"
                  )}
                >
                  <div className="absolute top-3 left-3 z-10">
                    <Checkbox
                      checked={selectedCrews.includes(crew.id)}
                      onCheckedChange={(checked) => {
                        setSelectedCrews(prev => 
                          checked 
                            ? [...prev, crew.id]
                            : prev.filter(id => id !== crew.id)
                        );
                      }}
                    />
                  </div>
                  <CardHeader className="pb-2 pl-10">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg flex items-center gap-2">
                          <Users className="w-4 h-4 text-primary" />
                          {crew.nom}
                        </CardTitle>
                        {crew.clients?.nom_entreprise && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Client: {crew.clients.nom_entreprise}
                          </p>
                        )}
                      </div>
                      {getUsageBadge(crew.usage_type)}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {crew.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2">{crew.description}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">{crew.process === "sequential" ? "Séquentiel" : "Hiérarchique"}</Badge>
                      {crew.use_memory && <Badge variant="secondary">Mémoire</Badge>}
                      <Badge variant={crew.actif ? "default" : "secondary"}>
                        {crew.actif ? "Actif" : "Inactif"}
                      </Badge>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button variant="outline" size="sm" className="flex-1" onClick={() => openCrewDetail(crew)}>
                        <Eye className="w-4 h-4 mr-1" />
                        Voir
                      </Button>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button 
                              variant="outline" 
                              size="sm" 
                            onClick={() => {
                                setWizardCrew(crew);
                                setShowUnifiedDeploymentWizard(true);
                              }}
                              title="Assistant de déploiement"
                            >
                              <Rocket className="w-4 h-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Assistant de déploiement d'équipe</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                      <Button variant="outline" size="sm" onClick={() => {
                        setSelectedCrew(crew);
                        setShowTeamChatDialog(true);
                      }} title="Discuter avec l'équipe">
                        <MessagesSquare className="w-4 h-4" />
                      </Button>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => setMonitoringCrew({ id: crew.id, name: crew.nom })}
                              title="Monitoring en direct"
                            >
                              <Activity className="w-4 h-4 text-green-500" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Monitoring en temps réel de l'équipe</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                      <Button variant="outline" size="sm" onClick={() => {
                        setEditingTeamData(crew);
                        setShowAITeamDesigner(true);
                      }} title="Modifier l'équipe et ses agents">
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => {
                        if (confirm("Supprimer cette équipe ?")) deleteCrewMutation.mutate(crew.id);
                      }}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ==================== DELEGATIONS TAB ==================== */}
        <TabsContent value="delegations" className="space-y-4">
          <OrchestratorDelegationsPanel />
        </TabsContent>

        {/* ==================== CHAT TAB ==================== */}
        <TabsContent value="chat" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <MessagesSquare className="w-5 h-5 text-primary" />
                Discussion avec les équipes et agents déployés
              </CardTitle>
              <CardDescription>
                Discutez avec les équipes et agents actuellement déployés (internes ou clients)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Deployed crews and agents selector */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Équipes déployées</Label>
                  <ScrollArea className="h-[300px] border rounded-lg p-2">
                    {crewDeployments.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p>Aucune équipe déployée</p>
                        <p className="text-xs mt-1">Déployez une équipe depuis l'onglet "Déploiements"</p>
                      </div>
                    ) : (
                        <div className="space-y-2">
                        {crewDeployments.map((deployment: any) => {
                          const clientData = Array.isArray(deployment.clients) ? deployment.clients[0] : deployment.clients;
                          const crewData = Array.isArray(deployment.crews) ? deployment.crews[0] : deployment.crews;
                          const isInternal = !deployment.client_id || deployment.status === "internal";
                          
                          return (
                            <div
                              key={deployment.id}
                              onClick={() => {
                                // Create a crew-like object for the chat dialog
                                setSelectedCrew({
                                  id: deployment.source_crew_id || deployment.id,
                                  nom: deployment.nom,
                                  description: deployment.description,
                                  objectif: crewData?.objectif || null,
                                  process: deployment.process || "sequential",
                                  is_verbose: false,
                                  use_memory: crewData?.use_memory || false,
                                  usage_type: deployment.usage_type || "interne",
                                  actif: deployment.actif,
                                  client_id: deployment.client_id || null,
                                  created_at: new Date().toISOString(),
                                });
                                setShowTeamChatDialog(true);
                              }}
                              className={cn(
                                "p-3 rounded-lg border cursor-pointer transition-all hover:shadow-md",
                                isInternal ? "hover:border-primary/50 bg-primary/5" : "hover:border-green-500/50 bg-green-500/5"
                              )}
                            >
                              <div className="flex items-center gap-3">
                                <div className={cn(
                                  "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                                  isInternal ? "bg-primary/20" : "bg-green-500/20"
                                )}>
                                  {isInternal ? (
                                    <Building2 className="w-5 h-5 text-primary" />
                                  ) : (
                                    <Globe className="w-5 h-5 text-green-600" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h4 className="font-medium text-sm truncate">{deployment.nom}</h4>
                                    {/* Badge Interne/Externe */}
                                    {isInternal ? (
                                      <Badge className="shrink-0 text-[10px] px-1.5 py-0 bg-primary/20 text-primary border-primary/30 hover:bg-primary/30">
                                        <Building2 className="w-3 h-3 mr-1" />
                                        Interne
                                      </Badge>
                                    ) : (
                                      <Badge className="shrink-0 text-[10px] px-1.5 py-0 bg-green-500/20 text-green-700 border-green-500/30 hover:bg-green-500/30">
                                        <Globe className="w-3 h-3 mr-1" />
                                        Externe
                                      </Badge>
                                    )}
                                    {deployment.actif ? (
                                      <Badge variant="default" className="shrink-0 text-[10px] px-1.5 py-0">Actif</Badge>
                                    ) : (
                                      <Badge variant="secondary" className="shrink-0 text-[10px] px-1.5 py-0">Inactif</Badge>
                                    )}
                                  </div>
                                  {/* Client name */}
                                  <p className="text-xs font-medium mt-1">
                                    {isInternal ? (
                                      <span className="text-primary">IA Partners</span>
                                    ) : (
                                      <span className="text-green-700">{clientData?.nom_entreprise || "Client non identifié"}</span>
                                    )}
                                  </p>
                                  <div className="flex items-center gap-2 mt-1">
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                      {deployment.process === "sequential" ? "Séquentiel" : "Hiérarchique"}
                                    </Badge>
                                    <span className="text-[10px] text-muted-foreground">
                                      {deployment.crew_deployment_members?.length || 0} agents
                                    </span>
                                  </div>
                                </div>
                                <ArrowRight className="w-4 h-4 text-muted-foreground" />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </ScrollArea>

                  <Label className="text-sm font-medium mt-4">Agents déployés</Label>
                  <ScrollArea className="h-[180px] border rounded-lg p-2">
                    {deployments.filter((d: any) => d.actif && !d.killswitch_activated).length === 0 ? (
                      <div className="text-center py-4 text-muted-foreground">
                        <Bot className="w-6 h-6 mx-auto mb-1 opacity-50" />
                        <p className="text-xs">Aucun agent actif</p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {deployments.filter((d: any) => d.actif && !d.killswitch_activated).slice(0, 10).map((d: any) => {
                          const clientData = Array.isArray(d.clients) ? d.clients[0] : d.clients;
                          const agentData = Array.isArray(d.agents) ? d.agents[0] : d.agents;
                          const isInternal = !d.client_id;
                          
                          return (
                            <div
                              key={d.id}
                              className={cn(
                                "p-2 rounded border text-xs flex items-center gap-2 cursor-pointer transition-all",
                                isInternal 
                                  ? "hover:bg-primary/10 hover:border-primary/30" 
                                  : "hover:bg-green-500/10 hover:border-green-500/30"
                              )}
                              onClick={() => {
                                toast.info(`Agent: ${d.nom} ${agentData?.nom ? `(${agentData.nom})` : ""}`);
                              }}
                            >
                              <Bot className={cn("w-3 h-3", isInternal ? "text-primary" : "text-green-600")} />
                              <span className="truncate flex-1 font-medium">{d.nom}</span>
                              {isInternal ? (
                                <Badge className="text-[9px] px-1 py-0 bg-primary/20 text-primary border-primary/30">
                                  <Building2 className="w-2.5 h-2.5 mr-0.5" />
                                  Int
                                </Badge>
                              ) : (
                                <Badge className="text-[9px] px-1 py-0 bg-green-500/20 text-green-700 border-green-500/30 truncate max-w-[60px]">
                                  {clientData?.nom_entreprise?.slice(0, 6) || "Ext"}
                                </Badge>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </ScrollArea>
                </div>

                {/* Instructions panel */}
                <div className="md:col-span-2 space-y-4">
                  <div className="bg-gradient-to-br from-primary/5 to-primary/10 rounded-lg p-6 border border-primary/20">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                        <Sparkles className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold mb-2">Comment ça marche ?</h3>
                        <ul className="space-y-2 text-sm text-muted-foreground">
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                            <span>Sélectionnez une équipe <strong>déployée</strong> pour ouvrir le chat</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                            <span>🏢 = Interne (IA Partners) | 📍 = Client spécifique</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                            <span>Les agents répondent dans la langue du message</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                            <span>L'orchestrateur peut déléguer à des spécialistes si besoin</span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Quick stats - deployments */}
                  <div className="grid grid-cols-3 gap-4">
                    <Card className="p-4 text-center">
                      <Users className="w-6 h-6 mx-auto text-primary mb-2" />
                      <p className="text-2xl font-bold">{crewDeployments.length}</p>
                      <p className="text-xs text-muted-foreground">Équipes déployées</p>
                    </Card>
                    <Card className="p-4 text-center">
                      <Bot className="w-6 h-6 mx-auto text-primary mb-2" />
                      <p className="text-2xl font-bold">{deployments.filter((d: any) => d.actif && !d.killswitch_activated).length}</p>
                      <p className="text-xs text-muted-foreground">Agents actifs</p>
                    </Card>
                    <Card className="p-4 text-center">
                      <ListChecks className="w-6 h-6 mx-auto text-primary mb-2" />
                      <p className="text-2xl font-bold">{executions.filter(e => e.status === "completed").length}</p>
                      <p className="text-xs text-muted-foreground">Exécutions réussies</p>
                    </Card>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==================== MONITORING TAB ==================== */}
        <TabsContent value="monitoring" className="space-y-4">
          {/* Sub-tabs for monitoring */}
          <div className="flex items-center gap-2 p-1 bg-muted rounded-lg w-fit flex-wrap">
            <Button
              variant={monitoringSubTab === "health" ? "default" : "ghost"}
              size="sm"
              onClick={() => setMonitoringSubTab("health")}
              className="gap-2"
            >
              <Heart className="w-4 h-4" />
              Santé
            </Button>
            <Button
              variant={monitoringSubTab === "live" ? "default" : "ghost"}
              size="sm"
              onClick={() => setMonitoringSubTab("live")}
              className="gap-2"
            >
              <Eye className="w-4 h-4" />
              Live
            </Button>
            <Button
              variant={monitoringSubTab === "agents" ? "default" : "ghost"}
              size="sm"
              onClick={() => setMonitoringSubTab("agents")}
              className="gap-2"
            >
              <Bot className="w-4 h-4" />
              Opérations
            </Button>
            <Button
              variant={monitoringSubTab === "metrics" ? "default" : "ghost"}
              size="sm"
              onClick={() => setMonitoringSubTab("metrics")}
              className="gap-2"
            >
              <BarChart className="w-4 h-4" />
              Métriques
              {monitoringStats.pendingSuggestions > 0 && (
                <Badge variant="destructive" className="ml-1 text-xs">
                  {monitoringStats.pendingSuggestions}
                </Badge>
              )}
            </Button>
            <Button
              variant={monitoringSubTab === "servers" ? "default" : "ghost"}
              size="sm"
              onClick={() => setMonitoringSubTab("servers")}
              className="gap-2"
            >
              <Server className="w-4 h-4" />
              Serveurs CrewAI
            </Button>
          </div>
          
          {monitoringSubTab === "health" ? (
            <AgentHealthPanel />
          ) : monitoringSubTab === "live" ? (
            <LiveExecutionViewer 
              showHeader={true}
              showFilters={true}
              defaultExpanded={true}
            />
          ) : monitoringSubTab === "agents" ? (
            <AgentMonitoringPanel isAdmin={true} />
          ) : monitoringSubTab === "metrics" ? (
            <div className="space-y-6">
              {/* Stats Cards */}
              <div className="grid gap-4 md:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Total requêtes</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{monitoringStats.totalRequetes.toLocaleString()}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Satisfaction moyenne</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{monitoringStats.avgSatisfaction}/5</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Temps réponse moyen</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{monitoringStats.avgResponseTime} ms</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Suggestions en attente</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{monitoringStats.pendingSuggestions}</div>
                  </CardContent>
                </Card>
              </div>

              {/* Metrics Sub-Tabs */}
              <Tabs defaultValue="monitoring-data">
                <TabsList>
                  <TabsTrigger value="monitoring-data">
                    <Activity className="w-4 h-4 mr-2" />
                    Données de monitoring
                  </TabsTrigger>
                  <TabsTrigger value="suggestions">
                    <Lightbulb className="w-4 h-4 mr-2" />
                    Suggestions IA Ops
                    {monitoringStats.pendingSuggestions > 0 && (
                      <Badge variant="destructive" className="ml-2">
                        {monitoringStats.pendingSuggestions}
                      </Badge>
                    )}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="monitoring-data" className="mt-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Données de monitoring</CardTitle>
                      <CardDescription>Performance des agents IA par période</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {loadingMonitoring ? (
                        <p className="text-center py-8 text-muted-foreground">Chargement...</p>
                      ) : !monitoringData?.length ? (
                        <div className="text-center py-12">
                          <Activity className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                          <p className="text-muted-foreground">Aucune donnée de monitoring</p>
                        </div>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Période</TableHead>
                              <TableHead>Agent</TableHead>
                              <TableHead>Requêtes</TableHead>
                              <TableHead>Temps moyen</TableHead>
                              <TableHead>Taux erreur</TableHead>
                              <TableHead>Satisfaction</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {monitoringData.map((m: any) => (
                              <TableRow key={m.id}>
                                <TableCell className="font-medium">{m.periode}</TableCell>
                                <TableCell>
                                  {m.agents_ia?.nom_agent}
                                  <br />
                                  <span className="text-xs text-muted-foreground">
                                    {m.agents_ia?.projets?.nom_projet}
                                  </span>
                                </TableCell>
                                <TableCell>{m.nb_requetes.toLocaleString()}</TableCell>
                                <TableCell>{m.temps_moyen_reponse_ms ? `${m.temps_moyen_reponse_ms} ms` : "-"}</TableCell>
                                <TableCell>
                                  {m.taux_erreur !== null ? (
                                    <span className={m.taux_erreur > 5 ? "text-destructive" : ""}>
                                      {m.taux_erreur.toFixed(1)}%
                                    </span>
                                  ) : (
                                    "-"
                                  )}
                                </TableCell>
                                <TableCell>{m.score_satisfaction ? `${m.score_satisfaction}/5` : "-"}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="suggestions" className="mt-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Suggestions IA Ops</CardTitle>
                      <CardDescription>Recommandations d'amélioration générées automatiquement</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {loadingSuggestions ? (
                        <p className="text-center py-8 text-muted-foreground">Chargement...</p>
                      ) : !suggestionsData?.length ? (
                        <div className="text-center py-12">
                          <Lightbulb className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                          <p className="text-muted-foreground">Aucune suggestion</p>
                        </div>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Type</TableHead>
                              <TableHead>Agent</TableHead>
                              <TableHead>Contenu</TableHead>
                              <TableHead>Priorité</TableHead>
                              <TableHead>Statut</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {suggestionsData.map((s: any) => (
                              <TableRow key={s.id} className={s.traite ? "opacity-50" : ""}>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    {getSuggestionTypeIcon(s.type_suggestion)}
                                    <span className="capitalize">{s.type_suggestion}</span>
                                  </div>
                                </TableCell>
                                <TableCell>{s.agents_ia?.nom_agent}</TableCell>
                                <TableCell className="max-w-md">{s.contenu}</TableCell>
                                <TableCell>{getPriorityBadge(s.priorite)}</TableCell>
                                <TableCell>
                                  {s.traite ? (
                                    <Badge variant="secondary">Traité</Badge>
                                  ) : (
                                    <Badge variant="default">En attente</Badge>
                                  )}
                                </TableCell>
                                <TableCell className="text-right">
                                  {!s.traite && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => markSuggestionProcessed.mutate(s.id)}
                                      disabled={markSuggestionProcessed.isPending}
                                    >
                                      <CheckCircle className="w-4 h-4 mr-1" />
                                      Marquer traité
                                    </Button>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          ) : (
            <CrewAIServersMonitoring />
          )}
        </TabsContent>

        {/* ==================== SANDBOX TAB ==================== */}
        <TabsContent value="sandbox" className="space-y-4">
          {/* Mode Toggle */}
          <div className="flex items-center gap-2 p-1 bg-muted rounded-lg w-fit">
            <Button
              variant={sandboxMode === "agent" ? "default" : "ghost"}
              size="sm"
              onClick={() => setSandboxMode("agent")}
              className="gap-2"
            >
              <Bot className="w-4 h-4" />
              Agent
            </Button>
            <Button
              variant={sandboxMode === "crew" ? "default" : "ghost"}
              size="sm"
              onClick={() => setSandboxMode("crew")}
              className="gap-2"
            >
              <Users className="w-4 h-4" />
              Équipe
            </Button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Test Panel */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {sandboxMode === "agent" ? (
                    <Bot className="w-5 h-5 text-primary" />
                  ) : (
                    <Users className="w-5 h-5 text-primary" />
                  )}
                  Tester {sandboxMode === "agent" ? "un Agent" : "une Équipe"}
                </CardTitle>
                <CardDescription>
                  {sandboxMode === "agent" 
                    ? "Envoyez un prompt à un agent pour tester son comportement"
                    : "Envoyez un prompt à une équipe pour tester son workflow"
                  }
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {sandboxMode === "agent" ? (
                  <>
                    <div className="space-y-2">
                      <Label>Agent à tester</Label>
                      <Select value={sandboxAgentId} onValueChange={setSandboxAgentId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner un agent..." />
                        </SelectTrigger>
                        <SelectContent>
                          {agents.filter(a => a.actif).map((agent) => (
                            <SelectItem key={agent.id} value={agent.id}>
                              <div className="flex items-center gap-2">
                                <Bot className="w-4 h-4" />
                                {agent.prenom && <span className="text-muted-foreground">{agent.prenom}</span>}
                                {agent.nom}
                                {getUsageBadge(agent.usage_type)}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {sandboxAgentId && (() => {
                      const selectedAgent = agents.find(a => a.id === sandboxAgentId);
                      return selectedAgent ? (
                        <div className="p-3 rounded-lg bg-muted/50 space-y-2 text-sm">
                          <div><span className="font-medium">Rôle:</span> {selectedAgent.role_crewai || "Non défini"}</div>
                          <div><span className="font-medium">Objectif:</span> {selectedAgent.goal_crewai || "Non défini"}</div>
                          {selectedAgent.backstory_crewai && (
                            <div><span className="font-medium">Backstory:</span> {selectedAgent.backstory_crewai.slice(0, 100)}...</div>
                          )}
                        </div>
                      ) : null;
                    })()}
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label>Équipe à tester</Label>
                      <Select value={sandboxCrewId} onValueChange={setSandboxCrewId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner une équipe..." />
                        </SelectTrigger>
                        <SelectContent>
                          {crews.filter(c => c.actif).map((crew) => (
                            <SelectItem key={crew.id} value={crew.id}>
                              <div className="flex items-center gap-2">
                                <Users className="w-4 h-4" />
                                {crew.nom}
                                {getUsageBadge(crew.usage_type)}
                                <Badge variant="outline" className="ml-2 text-xs">
                                  {crew.process === "sequential" ? "Séquentiel" : "Hiérarchique"}
                                </Badge>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {sandboxCrewId && (() => {
                      const selectedCrewData = crews.find(c => c.id === sandboxCrewId);
                      return selectedCrewData ? (
                        <div className="p-3 rounded-lg bg-muted/50 space-y-2 text-sm">
                          <div><span className="font-medium">Objectif:</span> {selectedCrewData.objectif || "Non défini"}</div>
                          <div><span className="font-medium">Process:</span> {selectedCrewData.process === "sequential" ? "Séquentiel" : "Hiérarchique"}</div>
                          <div className="flex gap-2">
                            {selectedCrewData.use_memory && <Badge variant="secondary">Mémoire</Badge>}
                            {selectedCrewData.is_verbose && <Badge variant="secondary">Verbose</Badge>}
                          </div>
                          {selectedCrewData.description && (
                            <div><span className="font-medium">Description:</span> {selectedCrewData.description.slice(0, 100)}...</div>
                          )}
                        </div>
                      ) : null;
                    })()}
                  </>
                )}

                <div className="space-y-2">
                  <Label>Prompt de test</Label>
                  <Textarea
                    value={sandboxPrompt}
                    onChange={(e) => setSandboxPrompt(e.target.value)}
                    placeholder="Entrez votre message de test..."
                    rows={4}
                    className="resize-none"
                  />
                  <p className="text-xs text-muted-foreground text-right">{sandboxPrompt.length}/2000</p>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={async () => {
                      const isAgent = sandboxMode === "agent";
                      const selectedId = isAgent ? sandboxAgentId : sandboxCrewId;
                      
                      if (!selectedId || !sandboxPrompt.trim()) {
                        toast.error(`Sélectionnez ${isAgent ? "un agent" : "une équipe"} et saisissez un prompt`);
                        return;
                      }

                      setSandboxLoading(true);
                      setSandboxResponse(null);
                      setSandboxResponseTime(null);

                      const startTime = Date.now();

                      try {
                        let systemPrompt: string;
                        let name: string;

                        if (isAgent) {
                          const agent = agents.find(a => a.id === sandboxAgentId);
                          if (!agent) throw new Error("Agent non trouvé");
                          
                          name = agent.nom;
                          systemPrompt = `Tu es ${agent.prenom || ""} ${agent.nom}, un agent IA.
Rôle: ${agent.role_crewai || "Assistant"}
Objectif: ${agent.goal_crewai || "Aider l'utilisateur"}
${agent.backstory_crewai ? `Backstory: ${agent.backstory_crewai}` : ""}
${agent.instructions ? `Instructions: ${agent.instructions}` : ""}

Réponds de manière professionnelle et utile.`;
                        } else {
                          const crew = crews.find(c => c.id === sandboxCrewId);
                          if (!crew) throw new Error("Équipe non trouvée");
                          
                          // Get crew members for system prompt
                          const { data: members } = await supabase
                            .from("crew_members")
                            .select("*, agents(nom, prenom, role_crewai, goal_crewai)")
                            .eq("crew_id", crew.id)
                            .order("ordre");
                          
                          const { data: crewTasks } = await supabase
                            .from("tasks")
                            .select("*, agents(nom)")
                            .eq("crew_id", crew.id)
                            .order("ordre");

                          name = crew.nom;
                          const membersList = members?.map(m => 
                            `- ${m.agents?.prenom || ""} ${m.agents?.nom}: ${m.agents?.role_crewai || "Agent"} (Objectif: ${m.agents?.goal_crewai || "Non défini"})`
                          ).join("\n") || "Aucun membre";
                          
                          const tasksList = crewTasks?.map((t, i) => 
                            `${i + 1}. ${t.nom}: ${t.description} ${t.agents?.nom ? `(Assigné à: ${t.agents.nom})` : ""}`
                          ).join("\n") || "Aucune tâche";

                          systemPrompt = `Tu simules l'équipe "${crew.nom}" composée de plusieurs agents IA travaillant ensemble.

Objectif de l'équipe: ${crew.objectif || "Non défini"}
Mode de fonctionnement: ${crew.process === "sequential" ? "Séquentiel (les agents travaillent l'un après l'autre)" : "Hiérarchique (un manager coordonne les agents)"}
${crew.use_memory ? "L'équipe utilise une mémoire partagée." : ""}

Membres de l'équipe:
${membersList}

Tâches de l'équipe:
${tasksList}

Simule comment cette équipe travaillerait ensemble pour répondre à la demande. 
Montre les interactions entre les agents si pertinent.
Réponds de manière professionnelle et structurée.`;
                        }

                        const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sandbox-test`, {
                          method: "POST",
                          headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
                          },
                          body: JSON.stringify({
                            prompt: sandboxPrompt,
                            systemPrompt,
                            agentName: name,
                          }),
                        });

                        const data = await response.json();
                        
                        // Handle server starting state
                        if (data.serverStarting) {
                          toast.info(data.message || "Le serveur IA démarre, veuillez réessayer dans 2-5 minutes...");
                          setSandboxResponse("⏳ " + (data.message || "Le serveur IA démarre..."));
                          return;
                        }
                        
                        if (!response.ok) {
                          throw new Error(data.error || "Erreur lors de l'appel IA");
                        }

                        if (!data.reply) {
                          throw new Error("Aucune réponse reçue du serveur IA");
                        }
                        
                        setSandboxResponse(data.reply);
                        setSandboxResponseTime(Date.now() - startTime);
                        toast.success("Test exécuté avec succès");
                      } catch (error) {
                        console.error(error);
                        toast.error(error instanceof Error ? error.message : "Erreur lors du test");
                      } finally {
                        setSandboxLoading(false);
                      }
                    }}
                    disabled={(sandboxMode === "agent" ? !sandboxAgentId : !sandboxCrewId) || !sandboxPrompt.trim() || sandboxLoading}
                    className="flex-1"
                  >
                    {sandboxLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Test en cours...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 mr-2" />
                        Exécuter le test
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSandboxPrompt("");
                      setSandboxResponse(null);
                      setSandboxResponseTime(null);
                    }}
                  >
                    <RotateCcw className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Response Panel */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary" />
                    Réponse {sandboxMode === "agent" ? "de l'agent" : "de l'équipe"}
                  </CardTitle>
                  {sandboxResponseTime !== null && (
                    <Badge variant="outline" className="gap-1">
                      <Timer className="w-3 h-3" />
                      {(sandboxResponseTime / 1000).toFixed(2)}s
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  La réponse générée apparaîtra ici
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  {sandboxLoading ? (
                    <div className="flex items-center justify-center h-full">
                      <Loader2 className="w-8 h-8 animate-spin text-primary" />
                    </div>
                  ) : sandboxResponse ? (
                    <div className="prose prose-sm max-w-none dark:prose-invert">
                      <pre className="whitespace-pre-wrap font-sans text-sm">{sandboxResponse}</pre>
                    </div>
                  ) : (
                    <p className="text-center text-muted-foreground py-12">
                      Lancez un test pour voir la réponse
                    </p>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ==================== EXECUTIONS TAB ==================== */}
        <TabsContent value="executions" className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Équipe</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Démarré le</TableHead>
                <TableHead>Durée</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {executions.map((exec) => (
                <TableRow key={exec.id}>
                  <TableCell>{exec.crews?.nom || "-"}</TableCell>
                  <TableCell>{getStatusBadge(exec.status)}</TableCell>
                  <TableCell>
                    {exec.started_at ? format(new Date(exec.started_at), "dd/MM/yyyy HH:mm", { locale: fr }) : "-"}
                  </TableCell>
                  <TableCell>
                    {exec.execution_time_ms ? `${(exec.execution_time_ms / 1000).toFixed(1)}s` : "-"}
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm">
                      <Eye className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {executions.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    Aucune exécution enregistrée
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TabsContent>

        {/* ==================== ENHANCED DEPLOYMENTS TAB ==================== */}
        <TabsContent value="deployments-enhanced" className="space-y-4">
          <EnhancedDeploymentsTab />
        </TabsContent>

        {/* ==================== LEGACY DEPLOYMENTS TAB (kept for reference) ==================== */}
        <TabsContent value="deployments" className="space-y-4">
          <DeploymentsDashboard />
        </TabsContent>

        {/* ==================== STATS TAB ==================== */}
        <TabsContent value="stats" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Agents</CardDescription>
                <CardTitle className="text-3xl">{agents.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Équipes</CardDescription>
                <CardTitle className="text-3xl">{crews.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Déploiements</CardDescription>
                <CardTitle className="text-3xl">{deployments.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Exécutions ce mois</CardDescription>
                <CardTitle className="text-3xl">{executions.length}</CardTitle>
              </CardHeader>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* ==================== BULK ACTIONS FLOATING BAR ==================== */}
      {(selectedAgents.length > 0 || selectedCrews.length > 0) && (
        <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-50">
          <Card className="px-4 py-3 shadow-xl border-primary/50 bg-background/95 backdrop-blur">
            <div className="flex items-center gap-4">
              <Badge variant="secondary" className="font-medium text-sm px-3 py-1">
                {activeTab === "agents" 
                  ? `${selectedAgents.length} agent(s)`
                  : `${selectedCrews.length} équipe(s)`
                }
              </Badge>
              
              <Separator orientation="vertical" className="h-6" />
              
              <TooltipProvider>
                <div className="flex gap-2">
                  {/* Supprimer */}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button 
                        variant="destructive" 
                        size="sm" 
                        onClick={handleBulkDelete}
                        disabled={bulkProcessing}
                      >
                        {bulkProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Supprimer</TooltipContent>
                  </Tooltip>
                  
                  {/* Dupliquer */}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={handleBulkDuplicate}
                        disabled={bulkProcessing}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Dupliquer</TooltipContent>
                  </Tooltip>
                  
                  {/* Attribuer à un client */}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => setShowAssignClientDialog(true)}
                        disabled={bulkProcessing}
                      >
                        <Building2 className="w-4 h-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Attribuer à un client</TooltipContent>
                  </Tooltip>
                  
                  {/* Changer type */}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => setShowChangeUsageDialog(true)}
                        disabled={bulkProcessing}
                      >
                        <Shuffle className="w-4 h-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Changer le type (Interne/Externe/Mixte)</TooltipContent>
                  </Tooltip>
                  
                  {/* Fusionner (équipes uniquement) */}
                  {activeTab === "crews" && selectedCrews.length >= 2 && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={handleMergeSelectedCrews}
                          disabled={bulkProcessing}
                        >
                          <Merge className="w-4 h-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Fusionner les équipes</TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </TooltipProvider>
              
              <Separator orientation="vertical" className="h-6" />
              
              {/* Annuler la sélection */}
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={clearSelection}
              >
                <XCircle className="w-4 h-4 mr-1" />
                Annuler
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* ==================== AGENT DIALOG ==================== */}
      <Dialog open={showAgentDialog} onOpenChange={(open) => { setShowAgentDialog(open); if (!open) resetAgentForm(); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>{editingAgent ? "Modifier l'agent" : "Nouvel agent"}</DialogTitle>
          </DialogHeader>
          
          <Tabs defaultValue="general" className="flex-1 flex flex-col overflow-hidden">
            <TabsList className="justify-start">
              <TabsTrigger value="general" className="text-xs">
                <Bot className="w-3 h-3 mr-1" />
                Général
              </TabsTrigger>
              <TabsTrigger value="advanced" className="text-xs">
                <Settings2 className="w-3 h-3 mr-1" />
                Paramètres avancés
              </TabsTrigger>
              <TabsTrigger value="tools" className="text-xs">
                <Wrench className="w-3 h-3 mr-1" />
                Outils ({(agentForm.tools_crewai || []).length})
              </TabsTrigger>
              {editingAgent && (
                <TabsTrigger value="sub-agents" className="text-xs">
                  <Sparkles className="w-3 h-3 mr-1" />
                  Sous-Agents
                </TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="general" className="flex-1 overflow-y-auto mt-4">
              <div className="space-y-4 pr-2">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Prénom</Label>
                    <Input value={agentForm.prenom} onChange={(e) => setAgentForm({ ...agentForm, prenom: e.target.value })} placeholder="Ex: Sophie, Max..." />
                  </div>
                  <div className="space-y-2">
                    <Label>Nom *</Label>
                    <Input value={agentForm.nom} onChange={(e) => setAgentForm({ ...agentForm, nom: e.target.value })} required />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea value={agentForm.description} onChange={(e) => setAgentForm({ ...agentForm, description: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Catégorie</Label>
                    <Select value={agentForm.categorie} onValueChange={(v) => setAgentForm({ ...agentForm, categorie: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map((cat) => (
                          <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Type d'usage *</Label>
                    <Select value={agentForm.usage_type} onValueChange={(v: any) => setAgentForm({ ...agentForm, usage_type: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {USAGE_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Separator />
                <h4 className="font-medium">Configuration CrewAI</h4>
                <div className="space-y-2">
                  <Label>Rôle</Label>
                  <Input value={agentForm.role_crewai} onChange={(e) => setAgentForm({ ...agentForm, role_crewai: e.target.value })} placeholder="Ex: Senior Data Analyst" />
                </div>
                <div className="space-y-2">
                  <Label>Objectif (Goal)</Label>
                  <Textarea value={agentForm.goal_crewai} onChange={(e) => setAgentForm({ ...agentForm, goal_crewai: e.target.value })} rows={2} />
                </div>
                <div className="space-y-2">
                  <Label>Backstory</Label>
                  <Textarea value={agentForm.backstory_crewai} onChange={(e) => setAgentForm({ ...agentForm, backstory_crewai: e.target.value })} rows={3} />
                </div>
                <div className="space-y-2">
                  <Label>Instructions</Label>
                  <Textarea value={agentForm.instructions} onChange={(e) => setAgentForm({ ...agentForm, instructions: e.target.value })} rows={3} />
                </div>
                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2">
                    <Switch checked={agentForm.allow_delegation} onCheckedChange={(v) => setAgentForm({ ...agentForm, allow_delegation: v })} />
                    <Label>Délégation autorisée</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={agentForm.est_template} onCheckedChange={(v) => setAgentForm({ ...agentForm, est_template: v })} />
                    <Label>Agent template</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={agentForm.actif} onCheckedChange={(v) => setAgentForm({ ...agentForm, actif: v })} />
                    <Label>Actif</Label>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="advanced" className="flex-1 overflow-y-auto mt-4">
              <div className="space-y-4 pr-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-purple-500" />
                      Personnalité IA
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-2">
                      <Label className="text-sm">Ton de communication</Label>
                      <Select value={agentForm.tone} onValueChange={(v) => setAgentForm({ ...agentForm, tone: v })}>
                        <SelectTrigger><SelectValue placeholder="Sélectionner un ton" /></SelectTrigger>
                        <SelectContent>
                          {TONE_SUGGESTIONS.map((tone) => (
                            <SelectItem key={tone} value={tone}>{tone}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-2">
                      <Label className="text-sm">Domaine d'expertise</Label>
                      <Input
                        value={agentForm.expertise_domain}
                        onChange={(e) => setAgentForm({ ...agentForm, expertise_domain: e.target.value })}
                        placeholder="Ex: Marketing digital, Finance..."
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm">Traits de personnalité</Label>
                      <div className="flex flex-wrap gap-2">
                        {PERSONALITY_SUGGESTIONS.map((trait) => (
                          <Badge
                            key={trait}
                            variant={agentForm.personality_traits?.includes(trait) ? "default" : "outline"}
                            className="cursor-pointer"
                            onClick={() => {
                              const current = agentForm.personality_traits || [];
                              setAgentForm({
                                ...agentForm,
                                personality_traits: current.includes(trait)
                                  ? current.filter(t => t !== trait)
                                  : [...current, trait]
                              });
                            }}
                          >
                            {trait.split(" - ")[0]}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Settings2 className="w-4 h-4" />
                      Paramètres techniques
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm">Max itérations</Label>
                        <Input
                          type="number"
                          value={agentForm.max_iter}
                          onChange={(e) => setAgentForm({ ...agentForm, max_iter: parseInt(e.target.value) || 15 })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm">Max RPM</Label>
                        <Input
                          type="number"
                          value={agentForm.max_rpm || ""}
                          onChange={(e) => setAgentForm({ ...agentForm, max_rpm: e.target.value ? parseInt(e.target.value) : null })}
                          placeholder="Pas de limite"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm">Limites et contraintes</Label>
                      <Textarea
                        value={agentForm.limites}
                        onChange={(e) => setAgentForm({ ...agentForm, limites: e.target.value })}
                        placeholder="Ex: Ne pas partager d'informations confidentielles..."
                        rows={2}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm">Sources de données</Label>
                      <Textarea
                        value={agentForm.sources_donnees}
                        onChange={(e) => setAgentForm({ ...agentForm, sources_donnees: e.target.value })}
                        placeholder="Ex: Base de connaissances interne, CRM..."
                        rows={2}
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="tools" className="flex-1 overflow-y-auto mt-4">
              <div className="space-y-4 pr-2">
                <p className="text-sm text-muted-foreground">
                  Sélectionnez les outils que cet agent peut utiliser
                </p>
                <div className="grid gap-2">
                  {AVAILABLE_TOOLS.map((tool) => (
                    <Card
                      key={tool.id}
                      className={cn(
                        "cursor-pointer transition-colors",
                        agentForm.tools_crewai?.includes(tool.id)
                          ? "border-primary bg-primary/5"
                          : "hover:border-muted-foreground/50"
                      )}
                      onClick={() => {
                        const current = agentForm.tools_crewai || [];
                        setAgentForm({
                          ...agentForm,
                          tools_crewai: current.includes(tool.id)
                            ? current.filter(t => t !== tool.id)
                            : [...current, tool.id]
                        });
                      }}
                    >
                      <CardContent className="flex items-center gap-3 p-3">
                        <Checkbox
                          checked={agentForm.tools_crewai?.includes(tool.id)}
                          onCheckedChange={() => {
                            const current = agentForm.tools_crewai || [];
                            setAgentForm({
                              ...agentForm,
                              tools_crewai: current.includes(tool.id)
                                ? current.filter(t => t !== tool.id)
                                : [...current, tool.id]
                            });
                          }}
                        />
                        <div className="flex-1">
                          <p className="font-medium text-sm">{tool.name}</p>
                          <p className="text-xs text-muted-foreground">{tool.description}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {agentForm.tools_crewai && agentForm.tools_crewai.length > 0 && (
                  <Card className="bg-muted/50">
                    <CardContent className="p-3">
                      <p className="text-sm font-medium mb-2">Outils sélectionnés ({agentForm.tools_crewai.length})</p>
                      <div className="flex flex-wrap gap-2">
                        {agentForm.tools_crewai.map((toolId) => {
                          const tool = AVAILABLE_TOOLS.find(t => t.id === toolId);
                          return tool ? (
                            <Badge key={toolId} variant="secondary" className="gap-1">
                              <Wrench className="w-3 h-3" />
                              {tool.name}
                            </Badge>
                          ) : null;
                        })}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>

            {/* Sub-Agents Tab (only for existing agents) */}
            {editingAgent && (
              <TabsContent value="sub-agents" className="flex-1 overflow-y-auto mt-4">
                <AgentSubAgentsPanel
                  agentId={editingAgent.id}
                  agentName={editingAgent.prenom ? `${editingAgent.prenom} ${editingAgent.nom}` : editingAgent.nom}
                />
              </TabsContent>
            )}
          </Tabs>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowAgentDialog(false)}>Annuler</Button>
            <Button onClick={() => saveAgentMutation.mutate({ ...agentForm, id: editingAgent?.id })} disabled={saveAgentMutation.isPending}>
              {saveAgentMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingAgent ? "Mettre à jour" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== CREW DIALOG ==================== */}
      <Dialog open={showCrewDialog} onOpenChange={(open) => { setShowCrewDialog(open); if (!open) resetCrewForm(); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>{editingCrew ? "Modifier l'équipe" : "Nouvelle équipe"}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 pr-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nom *</Label>
                <Input value={crewForm.nom} onChange={(e) => setCrewForm({ ...crewForm, nom: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={crewForm.description} onChange={(e) => setCrewForm({ ...crewForm, description: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Objectif</Label>
                <Textarea value={crewForm.objectif} onChange={(e) => setCrewForm({ ...crewForm, objectif: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Processus</Label>
                  <Select value={crewForm.process} onValueChange={(v: any) => setCrewForm({ ...crewForm, process: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sequential">Séquentiel</SelectItem>
                      <SelectItem value="hierarchical">Hiérarchique</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Type d'usage *</Label>
                  <Select value={crewForm.usage_type} onValueChange={(v: any) => setCrewForm({ ...crewForm, usage_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {USAGE_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {(crewForm.usage_type === "externe" || crewForm.usage_type === "mixte") && (
                <div className="space-y-2">
                  <Label>Client associé</Label>
                  <Select value={crewForm.client_id || ""} onValueChange={(v) => setCrewForm({ ...crewForm, client_id: v || null })}>
                    <SelectTrigger><SelectValue placeholder="Sélectionner un client" /></SelectTrigger>
                    <SelectContent>
                      {clients.map((client) => (
                        <SelectItem key={client.id} value={client.id}>{client.nom_entreprise}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <Switch checked={crewForm.use_memory} onCheckedChange={(v) => setCrewForm({ ...crewForm, use_memory: v })} />
                  <Label>Mémoire</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={crewForm.is_verbose} onCheckedChange={(v) => setCrewForm({ ...crewForm, is_verbose: v })} />
                  <Label>Mode verbeux</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={crewForm.actif} onCheckedChange={(v) => setCrewForm({ ...crewForm, actif: v })} />
                  <Label>Actif</Label>
                </div>
              </div>

              {/* Agent Selection - only for new crews */}
              {!editingCrew && (
                <div className="space-y-3 pt-2 border-t">
                  <div className="flex items-center justify-between">
                    <Label className="flex items-center gap-2">
                      <Bot className="w-4 h-4 text-primary" />
                      Ajouter des agents existants
                    </Label>
                    {crewSelectedAgents.length > 0 && (
                      <Badge variant="secondary">{crewSelectedAgents.length} sélectionné(s)</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Sélectionnez les agents à inclure dans cette équipe. Vous pourrez en ajouter d'autres plus tard.
                  </p>
                  <div className="grid gap-2 max-h-[200px] overflow-y-auto border rounded-lg p-2">
                    {agents.filter(a => a.actif).length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">Aucun agent actif disponible</p>
                    ) : (
                      agents.filter(a => a.actif).map((agent) => (
                        <div
                          key={agent.id}
                          className={cn(
                            "flex items-center gap-3 p-2 rounded-lg border cursor-pointer transition-colors",
                            crewSelectedAgents.includes(agent.id) 
                              ? "border-primary bg-primary/5" 
                              : "hover:bg-muted/50"
                          )}
                          onClick={() => {
                            setCrewSelectedAgents(prev =>
                              prev.includes(agent.id)
                                ? prev.filter(id => id !== agent.id)
                                : [...prev, agent.id]
                            );
                          }}
                        >
                          <Checkbox
                            checked={crewSelectedAgents.includes(agent.id)}
                            onCheckedChange={(checked) => {
                              setCrewSelectedAgents(prev =>
                                checked
                                  ? [...prev, agent.id]
                                  : prev.filter(id => id !== agent.id)
                              );
                            }}
                          />
                          <Bot className="w-4 h-4 text-primary" />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">
                              {agent.prenom && <span className="text-muted-foreground">{agent.prenom} • </span>}
                              {agent.nom}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {agent.role_crewai || agent.description || "Pas de description"}
                            </p>
                          </div>
                          {getUsageBadge(agent.usage_type)}
                        </div>
                      ))
                    )}
                  </div>
                  
                  {crewSelectedAgents.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {crewSelectedAgents.map(agentId => {
                        const agent = agents.find(a => a.id === agentId);
                        return agent ? (
                          <Badge 
                            key={agentId} 
                            variant="outline" 
                            className="gap-1 cursor-pointer hover:bg-destructive/10"
                            onClick={() => setCrewSelectedAgents(prev => prev.filter(id => id !== agentId))}
                          >
                            {agent.prenom || agent.nom}
                            <XCircle className="w-3 h-3" />
                          </Badge>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </ScrollArea>
          <DialogFooter className="mt-4 flex-wrap gap-2">
            <div className="flex gap-2 w-full sm:w-auto">
              <Button variant="outline" onClick={() => setShowCrewDialog(false)}>Annuler</Button>
              {editingCrew && (
                <Button 
                  variant="secondary" 
                  onClick={async () => {
                    if (!editingCrew) return;
                    setIsSyncingCrew(true);
                    try {
                      const templateData = {
                        nom: crewForm.nom,
                        description: crewForm.description,
                        objectif: crewForm.objectif,
                        process: crewForm.process,
                        use_memory: crewForm.use_memory,
                        config: { is_verbose: crewForm.is_verbose },
                      };
                      const result = await syncCrewToDeployments(editingCrew.id, templateData, { silent: false });
                      if (!result.success) {
                        toast.error(result.error || "Erreur de synchronisation");
                      } else if (result.syncedCount === 0) {
                        toast.info("Aucun déploiement actif à mettre à jour");
                      }
                    } catch (error: any) {
                      toast.error(error.message || "Erreur lors de la synchronisation");
                    } finally {
                      setIsSyncingCrew(false);
                    }
                  }}
                  disabled={isSyncingCrew}
                  title="Propager les modifications vers toutes les équipes déployées"
                >
                  {isSyncingCrew ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mr-2" />
                  )}
                  Mettre à jour les déploiements
                </Button>
              )}
            </div>
            <Button 
              onClick={() => saveCrewMutation.mutate({ 
                ...crewForm, 
                id: editingCrew?.id,
                selectedAgentIds: editingCrew ? undefined : crewSelectedAgents
              })} 
              disabled={saveCrewMutation.isPending}
            >
              {saveCrewMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingCrew ? "Mettre à jour" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== CREW DETAIL DIALOG ==================== */}
      <Dialog open={showCrewDetail} onOpenChange={(open) => { setShowCrewDetail(open); if (!open) setSelectedCrew(null); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              {selectedCrew?.nom}
              {selectedCrew && getUsageBadge(selectedCrew.usage_type)}
            </DialogTitle>
          </DialogHeader>
          
          <Tabs defaultValue="overview" className="flex-1 overflow-hidden flex flex-col">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="overview">Vue d'ensemble</TabsTrigger>
              <TabsTrigger value="agents">Agents ({crewMembers.length})</TabsTrigger>
              <TabsTrigger value="tasks">Tâches ({tasks.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="flex-1 overflow-auto space-y-4 p-2">
              {selectedCrew && (
                <>
                  <Card>
                    <CardContent className="pt-4 space-y-3">
                      {selectedCrew.description && <p className="text-sm">{selectedCrew.description}</p>}
                      {selectedCrew.objectif && (
                        <div>
                          <span className="text-sm text-muted-foreground">Objectif: </span>
                          <span className="text-sm">{selectedCrew.objectif}</span>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <Badge variant="outline">{selectedCrew.process === "sequential" ? "Séquentiel" : "Hiérarchique"}</Badge>
                        {selectedCrew.use_memory && <Badge variant="secondary">Mémoire activée</Badge>}
                      </div>
                    </CardContent>
                  </Card>
                  
                  {/* Workflow preview */}
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Workflow</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-2 overflow-x-auto pb-2">
                        {crewMembers.map((member, i) => {
                          const isOrchestrator = member.agents?.agent_type === "orchestrator";
                          return (
                            <div key={member.id} className="flex items-center gap-2">
                              <div className={cn(
                                "flex flex-col items-center gap-1 min-w-[100px] p-2 rounded-lg",
                                isOrchestrator 
                                  ? "bg-gradient-to-b from-accent/20 to-accent/5 border border-accent/30"
                                  : "bg-muted"
                              )}>
                                {isOrchestrator ? (
                                  <Crown className="w-5 h-5 text-accent" />
                                ) : (
                                  <Wrench className="w-5 h-5 text-primary" />
                                )}
                                <span className="text-xs font-medium text-center">
                                  {member.agents?.prenom || member.agents?.nom}
                                </span>
                                <Badge 
                                  variant="outline" 
                                  className={cn(
                                    "text-[10px] px-1 py-0",
                                    isOrchestrator ? "border-accent text-accent" : "border-primary text-primary"
                                  )}
                                >
                                  {isOrchestrator ? "Orch." : "Spéc."}
                                </Badge>
                              </div>
                              {i < crewMembers.length - 1 && <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                            </div>
                          );
                        })}
                        {crewMembers.length === 0 && (
                          <p className="text-sm text-muted-foreground">Aucun agent dans cette équipe</p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </TabsContent>

            <TabsContent value="agents" className="flex-1 overflow-auto space-y-4 p-2">
              {/* Team Composition Validation */}
              {(() => {
                const orchestrators = crewMembers.filter(m => m.agents?.agent_type === "orchestrator");
                const specialists = crewMembers.filter(m => m.agents?.agent_type === "specialist");
                const isValid = orchestrators.length === 1 && specialists.length >= 1;
                
                return (
                  <div className={cn(
                    "p-3 rounded-lg border",
                    isValid ? "bg-green-500/10 border-green-500/30" : "bg-destructive/10 border-destructive/30"
                  )}>
                    <div className="flex items-center gap-3">
                      {isValid ? (
                        <CheckCircle2 className="w-5 h-5 text-green-500" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-destructive" />
                      )}
                      <div className="flex-1">
                        <p className="text-sm font-medium">
                          {isValid ? "Composition valide" : "Composition incomplète"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {orchestrators.length} orchestrateur(s) • {specialists.length} spécialiste(s)
                        </p>
                      </div>
                      <div className="flex gap-1">
                        <Badge variant="outline" className="border-accent text-accent">
                          <Crown className="w-3 h-3 mr-1" />
                          {orchestrators.length}O
                        </Badge>
                        <Badge variant="outline" className="border-primary text-primary">
                          <Wrench className="w-3 h-3 mr-1" />
                          {specialists.length}S
                        </Badge>
                      </div>
                    </div>
                    {!isValid && (
                      <div className="mt-2 text-xs text-destructive space-y-1">
                        {orchestrators.length === 0 && <p>• L'équipe doit avoir exactement 1 orchestrateur</p>}
                        {orchestrators.length > 1 && <p>• L'équipe ne peut avoir qu'un seul orchestrateur</p>}
                        {specialists.length === 0 && <p>• L'équipe doit avoir au moins 1 spécialiste</p>}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="space-y-2">
                {crewMembers.map((member) => {
                  const isOrchestrator = member.agents?.agent_type === "orchestrator";
                  return (
                    <div 
                      key={member.id} 
                      className={cn(
                        "flex items-center justify-between p-3 rounded-lg border transition-all",
                        isOrchestrator 
                          ? "bg-gradient-to-r from-accent/10 to-primary/5 border-accent/30"
                          : "bg-card"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center",
                          isOrchestrator ? "bg-accent/20" : "bg-primary/10"
                        )}>
                          {isOrchestrator ? (
                            <Crown className="w-4 h-4 text-accent" />
                          ) : (
                            <Wrench className="w-4 h-4 text-primary" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">
                              {member.agents?.prenom && <span className="text-muted-foreground">{member.agents.prenom} • </span>}
                              {member.agents?.nom}
                            </span>
                            <Badge 
                              variant="outline" 
                              className={cn(
                                "text-xs",
                                isOrchestrator 
                                  ? "border-accent text-accent" 
                                  : "border-primary text-primary"
                              )}
                            >
                              {isOrchestrator ? "Orchestrateur" : "Spécialiste"}
                            </Badge>
                          </div>
                          {member.agents?.role_crewai && (
                            <p className="text-xs text-muted-foreground">{member.agents.role_crewai}</p>
                          )}
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => removeCrewMemberMutation.mutate(member.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Ajouter un agent</Label>
                <Select onValueChange={(agentId) => {
                  if (selectedCrew && agentId) {
                    addCrewMemberMutation.mutate({ crewId: selectedCrew.id, agentId });
                  }
                }}>
                  <SelectTrigger><SelectValue placeholder="Sélectionner un agent" /></SelectTrigger>
                  <SelectContent>
                    {/* Orchestrators group */}
                    {agents.filter(a => a.actif && !crewMembers.some(m => m.agent_id === a.id)).some(a => (a as any).agent_type === "orchestrator") && (
                      <div className="px-2 py-1.5 text-xs font-semibold text-accent flex items-center gap-1">
                        <Crown className="w-3 h-3" />
                        Orchestrateurs
                      </div>
                    )}
                    {agents
                      .filter(a => a.actif && !crewMembers.some(m => m.agent_id === a.id) && (a as any).agent_type === "orchestrator")
                      .map((agent) => (
                        <SelectItem key={agent.id} value={agent.id}>
                          <div className="flex items-center gap-2">
                            <Crown className="w-3 h-3 text-accent" />
                            {agent.prenom && `${agent.prenom} • `}{agent.nom}
                          </div>
                        </SelectItem>
                      ))}
                    {/* Specialists group */}
                    {agents.filter(a => a.actif && !crewMembers.some(m => m.agent_id === a.id)).some(a => (a as any).agent_type === "specialist" || !(a as any).agent_type) && (
                      <div className="px-2 py-1.5 text-xs font-semibold text-primary flex items-center gap-1 mt-1">
                        <Wrench className="w-3 h-3" />
                        Spécialistes
                      </div>
                    )}
                    {agents
                      .filter(a => a.actif && !crewMembers.some(m => m.agent_id === a.id) && ((a as any).agent_type === "specialist" || !(a as any).agent_type))
                      .map((agent) => (
                        <SelectItem key={agent.id} value={agent.id}>
                          <div className="flex items-center gap-2">
                            <Wrench className="w-3 h-3 text-primary" />
                            {agent.prenom && `${agent.prenom} • `}{agent.nom}
                          </div>
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </TabsContent>

            <TabsContent value="tasks" className="flex-1 overflow-auto space-y-4 p-2">
              <div className="flex justify-end">
                <Button size="sm" onClick={() => { resetTaskForm(); setShowTaskDialog(true); }}>
                  <Plus className="w-4 h-4 mr-2" />
                  Nouvelle tâche
                </Button>
              </div>
              <div className="space-y-2">
                {tasks.map((task, i) => (
                  <div key={task.id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-3">
                      <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-medium">
                        {i + 1}
                      </div>
                      <div>
                        <span className="font-medium">{task.nom}</span>
                        <p className="text-xs text-muted-foreground line-clamp-1">{task.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {task.human_input && <Badge variant="outline" className="text-xs">Validation humaine</Badge>}
                      {task.agents?.nom && <Badge variant="secondary" className="text-xs">{task.agents.nom}</Badge>}
                    </div>
                  </div>
                ))}
                {tasks.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">Aucune tâche configurée</p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* ==================== DEPLOY DIALOG ==================== */}
      <Dialog open={showDeployDialog} onOpenChange={(open) => { setShowDeployDialog(open); if (!open) setDeployingAgent(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="w-5 h-5 text-primary" />
              Déployer: {deployingAgent?.nom}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Client *</Label>
              <Select value={deployForm.client_id} onValueChange={(v) => setDeployForm({ ...deployForm, client_id: v })}>
                <SelectTrigger><SelectValue placeholder="Sélectionner un client" /></SelectTrigger>
                <SelectContent>
                  {clients.map((client) => (
                    <SelectItem key={client.id} value={client.id}>{client.nom_entreprise}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Cible de déploiement *</Label>
              <Select value={deployForm.deployment_target} onValueChange={(v: any) => setDeployForm({ ...deployForm, deployment_target: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="serveur_aipartners">
                    <div className="flex items-center gap-2">
                      <Cloud className="w-4 h-4" />
                      Serveur AI Partners (Basic Auth)
                    </div>
                  </SelectItem>
                  <SelectItem value="serveur_client">
                    <div className="flex items-center gap-2">
                      <Server className="w-4 h-4" />
                      Serveur Client (Intégration client)
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {deployForm.deployment_target === "serveur_client" && (
              <>
                <div className="space-y-2">
                  <Label>Type d'authentification</Label>
                  <Select value={deployForm.auth_type} onValueChange={(v: any) => setDeployForm({ ...deployForm, auth_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="client_integration">Intégration client</SelectItem>
                      <SelectItem value="oauth">OAuth 2.0</SelectItem>
                      <SelectItem value="basic">Basic Auth</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>URL Endpoint</Label>
                  <Input 
                    value={deployForm.endpoint_url} 
                    onChange={(e) => setDeployForm({ ...deployForm, endpoint_url: e.target.value })} 
                    placeholder="https://client-server.com/api/agent"
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeployDialog(false)}>Annuler</Button>
            <Button 
              onClick={() => deployAgentMutation.mutate({ ...deployForm, source_agent_id: deployingAgent!.id })} 
              disabled={!deployForm.client_id || deployAgentMutation.isPending}
            >
              {deployAgentMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Déployer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== TASK DIALOG ==================== */}
      <Dialog open={showTaskDialog} onOpenChange={(open) => { setShowTaskDialog(open); if (!open) resetTaskForm(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTask ? "Modifier la tâche" : "Nouvelle tâche"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nom *</Label>
              <Input value={taskForm.nom} onChange={(e) => setTaskForm({ ...taskForm, nom: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>Description *</Label>
              <Textarea value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} rows={3} required />
            </div>
            <div className="space-y-2">
              <Label>Résultat attendu</Label>
              <Textarea value={taskForm.expected_output} onChange={(e) => setTaskForm({ ...taskForm, expected_output: e.target.value })} rows={2} />
            </div>
            <div className="space-y-2">
              <Label>Agent assigné</Label>
              <Select value={taskForm.agent_id || ""} onValueChange={(v) => setTaskForm({ ...taskForm, agent_id: v || null })}>
                <SelectTrigger><SelectValue placeholder="Sélectionner un agent" /></SelectTrigger>
                <SelectContent>
                  {crewMembers.map((member) => (
                    <SelectItem key={member.agent_id} value={member.agent_id}>
                      {member.agents?.prenom && `${member.agents.prenom} • `}{member.agents?.nom}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch checked={taskForm.human_input} onCheckedChange={(v) => setTaskForm({ ...taskForm, human_input: v })} />
                <Label>Validation humaine</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={taskForm.async_execution} onCheckedChange={(v) => setTaskForm({ ...taskForm, async_execution: v })} />
                <Label>Exécution async</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTaskDialog(false)}>Annuler</Button>
            <Button 
              onClick={() => saveTaskMutation.mutate({ ...taskForm, id: editingTask?.id, crew_id: selectedCrew!.id })} 
              disabled={saveTaskMutation.isPending}
            >
              {saveTaskMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingTask ? "Mettre à jour" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== ASSIGN TO CLIENT DIALOG ==================== */}
      <Dialog open={showAssignClientDialog} onOpenChange={setShowAssignClientDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-primary" />
              Attribuer à un client
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {activeTab === "agents" 
                ? `Attribuer ${selectedAgents.length} agent(s) à un client (créera des déploiements)`
                : `Attribuer ${selectedCrews.length} équipe(s) à un client`
              }
            </p>
            <div className="space-y-2">
              <Label>Client</Label>
              <Select value={assignToClientId} onValueChange={setAssignToClientId}>
                <SelectTrigger><SelectValue placeholder="Sélectionner un client" /></SelectTrigger>
                <SelectContent>
                  {activeTab === "crews" && (
                    <SelectItem value="none">Aucun (retirer l'attribution)</SelectItem>
                  )}
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.nom_entreprise}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssignClientDialog(false)}>Annuler</Button>
            <Button onClick={handleAssignToClient} disabled={(!assignToClientId && activeTab === "agents") || bulkProcessing}>
              {bulkProcessing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Appliquer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== CHANGE USAGE TYPE DIALOG ==================== */}
      <Dialog open={showChangeUsageDialog} onOpenChange={setShowChangeUsageDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shuffle className="w-5 h-5 text-primary" />
              Changer le type d'usage
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Modifier le type d'usage pour {activeTab === "agents" ? `${selectedAgents.length} agent(s)` : `${selectedCrews.length} équipe(s)`}
            </p>
            <div className="space-y-2">
              <Label>Type d'usage</Label>
              <Select value={newUsageType} onValueChange={(v: any) => setNewUsageType(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {USAGE_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      <div className="flex items-center gap-2">
                        <type.icon className="w-4 h-4" />
                        {type.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowChangeUsageDialog(false)}>Annuler</Button>
            <Button onClick={handleChangeUsageType} disabled={bulkProcessing}>
              {bulkProcessing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Appliquer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Dialogs */}
      <AIAgentDesignerDialog
        open={showAIAgentDesigner}
        onOpenChange={setShowAIAgentDesigner}
        teams={crews.map(c => ({ id: c.id, nom: c.nom }))}
        onAgentCreated={(design) => {
          saveAgentMutation.mutate({
            ...DEFAULT_AGENT,
            nom: design.nom_agent,
            prenom: design.prenom || null,
            description: design.description || null,
            mission: design.mission || null,
            role_crewai: design.role_crewai,
            goal_crewai: design.goal_crewai,
            backstory_crewai: design.backstory_crewai,
            instructions: design.instructions,
            allow_delegation: design.allow_delegation,
            max_iter: design.max_iter || 15,
            tools_crewai: design.tools?.map((t: any) => t.id || t) || [],
            // Nouveaux champs JSONB pour cohérence avec AgentUnifiedEditor
            agent_type: "specialist",
            use_memory: true,
            memory_type: "hybrid",
            memory_config: { max_context_tokens: 8000, retention_days: 90, type: "hybrid" },
            memory_sharing: "private",
            learning_enabled: true,
            learning_config: { auto_improve: true, track_success_patterns: true },
            modalities: ["text"],
            workflow_config: {
              process_type: "sequential",
              steps: ["planification", "execution", "verification", "refinement", "output"],
              allow_loops: true,
              max_iterations: 3,
              human_in_the_loop: false,
              delegation_enabled: design.allow_delegation || false,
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
          });
        }}
      />

      <AITeamDesignerDialog
        open={showAITeamDesigner}
        onOpenChange={(open) => {
          setShowAITeamDesigner(open);
          if (!open) setEditingTeamData(null);
        }}
        editingTeam={editingTeamData ? {
          id: editingTeamData.id,
          nom: editingTeamData.nom,
          description: editingTeamData.description,
          objectif: editingTeamData.objectif,
          process: editingTeamData.process,
          use_memory: editingTeamData.use_memory,
          usage_type: editingTeamData.usage_type,
          agents: editingTeamAgents.length > 0 ? editingTeamAgents : undefined,
        } : undefined}
        onTeamCreated={async (teamDesign) => {
          try {
            // If editing, update existing crew and agents
            if (teamDesign.id) {
              // Update crew
              await supabase.from("crews").update({
                nom: teamDesign.nom,
                description: teamDesign.description,
                objectif: teamDesign.objectif,
                process: teamDesign.process,
                use_memory: teamDesign.use_memory,
                usage_type: teamDesign.usage_type || "interne",
              }).eq("id", teamDesign.id);

              // Get existing members to update their agents
              const { data: existingMembers } = await supabase
                .from("crew_members")
                .select("agent_id")
                .eq("crew_id", teamDesign.id);

              // Update each agent in the team
              for (let i = 0; i < teamDesign.agents.length; i++) {
                const agent = teamDesign.agents[i];
                const existingAgentId = existingMembers?.[i]?.agent_id;

                if (existingAgentId) {
                  await supabase.from("agents").update({
                    nom: agent.nom_agent,
                    prenom: agent.prenom || null,
                    role_crewai: agent.role_crewai,
                    goal_crewai: agent.goal_crewai,
                    backstory_crewai: agent.backstory_crewai,
                    instructions: agent.instructions,
                    allow_delegation: agent.allow_delegation,
                    usage_type: teamDesign.usage_type || "interne",
                  }).eq("id", existingAgentId);
                }
              }

              queryClient.invalidateQueries({ queryKey: ["unified-crews"] });
              queryClient.invalidateQueries({ queryKey: ["unified-agents"] });
              toast.success("Équipe et agents mis à jour !");
              setEditingTeamData(null);
              return;
            }

            // Create new crew and agents
            const { data: crewData, error: crewError } = await supabase
              .from("crews")
              .insert({
                nom: teamDesign.nom,
                description: teamDesign.description,
                objectif: teamDesign.objectif,
                process: teamDesign.process,
                use_memory: teamDesign.use_memory,
                usage_type: teamDesign.usage_type || "interne",
                actif: true,
              })
              .select()
              .single();

            if (crewError) throw crewError;

            for (let i = 0; i < teamDesign.agents.length; i++) {
              const agent = teamDesign.agents[i];
              const { data: agentData, error: agentError } = await supabase
                .from("agents")
                .insert({
                  nom: agent.nom_agent,
                  prenom: agent.prenom || null,
                  role_crewai: agent.role_crewai,
                  goal_crewai: agent.goal_crewai,
                  backstory_crewai: agent.backstory_crewai,
                  instructions: agent.instructions,
                  allow_delegation: agent.allow_delegation,
                  usage_type: teamDesign.usage_type || "interne",
                  actif: true,
                  agent_type: agent.agent_type || "specialist",
                  use_memory: true,
                  memory_type: "hybrid",
                  memory_config: { max_context_tokens: 8000, retention_days: 90, type: "hybrid" },
                  memory_sharing: "private",
                  learning_enabled: true,
                  learning_config: { auto_improve: true, track_success_patterns: true },
                  modalities: ["text"],
                  workflow_config: {
                    process_type: teamDesign.process || "sequential",
                    steps: ["planification", "execution", "verification", "refinement", "output"],
                    allow_loops: true,
                    max_iterations: 3,
                    human_in_the_loop: false,
                    delegation_enabled: agent.allow_delegation || false,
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
                })
                .select()
                .single();

              if (agentError) throw agentError;

              await supabase.from("crew_members").insert({
                crew_id: crewData.id,
                agent_id: agentData.id,
                ordre: i,
              });

              for (let j = 0; j < agent.tasks.length; j++) {
                const task = agent.tasks[j];
                await supabase.from("tasks").insert({
                  crew_id: crewData.id,
                  agent_id: agentData.id,
                  nom: task.nom_task,
                  description: task.description,
                  expected_output: task.expected_output,
                  human_input: task.human_input,
                  ordre: j,
                });
              }
            }

            queryClient.invalidateQueries({ queryKey: ["unified-crews"] });
            queryClient.invalidateQueries({ queryKey: ["unified-agents"] });
            toast.success("Équipe créée via l'IA !");
          } catch (error) {
            console.error(error);
            toast.error("Erreur lors de la création de l'équipe");
          }
        }}
      />

      {/* Merge Crews Dialog */}
      <Dialog open={showMergeDialog} onOpenChange={setShowMergeDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Merge className="w-5 h-5 text-primary" />
              Fusionner des équipes
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nom de la nouvelle équipe fusionnée *</Label>
              <Input
                value={mergedCrewName}
                onChange={(e) => setMergedCrewName(e.target.value)}
                placeholder="Ex: Équipe Marketing & Ventes unifiée"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={mergedCrewDescription}
                onChange={(e) => setMergedCrewDescription(e.target.value)}
                placeholder="Description de l'équipe fusionnée..."
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>Sélectionner les équipes à fusionner (minimum 2)</Label>
              <ScrollArea className="h-[200px] border rounded-md p-3">
                <div className="space-y-2">
                  {crews.map((crew) => (
                    <div 
                      key={crew.id} 
                      className={cn(
                        "flex items-center gap-3 p-2 rounded-md cursor-pointer transition-colors",
                        selectedCrewsForMerge.includes(crew.id) 
                          ? "bg-primary/10 border border-primary/30" 
                          : "hover:bg-muted"
                      )}
                      onClick={() => {
                        setSelectedCrewsForMerge(prev => 
                          prev.includes(crew.id)
                            ? prev.filter(id => id !== crew.id)
                            : [...prev, crew.id]
                        );
                      }}
                    >
                      <Checkbox 
                        checked={selectedCrewsForMerge.includes(crew.id)}
                        onCheckedChange={(checked) => {
                          setSelectedCrewsForMerge(prev => 
                            checked 
                              ? [...prev, crew.id]
                              : prev.filter(id => id !== crew.id)
                          );
                        }}
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-primary" />
                          <span className="font-medium">{crew.nom}</span>
                          {getUsageBadge(crew.usage_type)}
                        </div>
                        {crew.description && (
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                            {crew.description}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
              {selectedCrewsForMerge.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {selectedCrewsForMerge.length} équipe(s) sélectionnée(s)
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setShowMergeDialog(false);
                setSelectedCrewsForMerge([]);
                setMergedCrewName("");
                setMergedCrewDescription("");
              }}
            >
              Annuler
            </Button>
            <Button
              onClick={() => mergeCrewsMutation.mutate({
                name: mergedCrewName,
                description: mergedCrewDescription,
                crewIds: selectedCrewsForMerge,
              })}
              disabled={selectedCrewsForMerge.length < 2 || !mergedCrewName.trim() || mergeCrewsMutation.isPending}
            >
              {mergeCrewsMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <Merge className="w-4 h-4 mr-2" />
              Fusionner ({selectedCrewsForMerge.length} équipes)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Team Chat Dialog */}
      <TeamChatDialog
        open={showTeamChatDialog}
        onOpenChange={setShowTeamChatDialog}
        crew={selectedCrew}
        isAdmin={true}
      />

      {/* Entity History Dialog */}
      <EntityHistoryDialog
        open={showHistoryDialog}
        onOpenChange={setShowHistoryDialog}
        entityType={historyEntityType}
        entityId={historyEntityId}
        entityName={historyEntityName}
      />

      {/* Agent Deployment Wizard */}
      <AgentDeploymentWizard
        open={showDeploymentWizard}
        onOpenChange={setShowDeploymentWizard}
        agent={wizardAgent ? {
          id: wizardAgent.id,
          nom: wizardAgent.nom,
          prenom: wizardAgent.prenom || undefined,
          description: wizardAgent.description || undefined,
          mission: undefined,
          instructions: wizardAgent.instructions || undefined,
          agent_type: "specialist",
          role_crewai: wizardAgent.role_crewai || undefined,
          goal_crewai: wizardAgent.goal_crewai || undefined,
          backstory_crewai: wizardAgent.backstory_crewai || undefined,
          tools_crewai: wizardAgent.tools_crewai,
          config_crewai: undefined,
          actif: wizardAgent.actif,
          usage_type: wizardAgent.usage_type === "interne" ? "internal" : 
                      wizardAgent.usage_type === "externe" ? "client" : "internal",
          categorie: wizardAgent.categorie || undefined,
          max_iter: wizardAgent.max_iter,
          max_rpm: undefined,
          allow_delegation: wizardAgent.allow_delegation,
        } : null}
        onDeploymentComplete={() => {
          queryClient.invalidateQueries({ queryKey: ["unified-deployments"] });
          setWizardAgent(null);
        }}
      />

      {/* Unified Team Deployment Wizard */}
      <UnifiedDeploymentWizard
        open={showUnifiedDeploymentWizard}
        onOpenChange={setShowUnifiedDeploymentWizard}
        crew={wizardCrew ? {
          id: wizardCrew.id,
          nom: wizardCrew.nom,
          description: wizardCrew.description,
          process: wizardCrew.process,
          actif: wizardCrew.actif,
          use_memory: wizardCrew.use_memory,
          verbose: wizardCrew.is_verbose,
          max_rpm: null,
        } : null}
        mode={wizardCrew ? "team" : "select"}
        onDeploymentComplete={() => {
          queryClient.invalidateQueries({ queryKey: ["crews"] });
          queryClient.invalidateQueries({ queryKey: ["unified-deployments"] });
          setWizardCrew(null);
          toast.success("Équipe déployée avec succès");
        }}
      />

      {/* Unified Agent Editor - Nouvel éditeur 4-5 onglets */}
      <AgentUnifiedEditor
        open={showUnifiedEditor}
        onOpenChange={(open) => {
          setShowUnifiedEditor(open);
          if (!open) setUnifiedEditorAgentId(null);
        }}
        agentId={unifiedEditorAgentId}
        onSave={() => {
          queryClient.invalidateQueries({ queryKey: ["unified-agents"] });
          queryClient.invalidateQueries({ queryKey: ["unified-deployments"] });
          setShowUnifiedEditor(false);
          setUnifiedEditorAgentId(null);
        }}
      />

      {/* Team Live Monitoring Dialog */}
      {monitoringCrew && (
        <TeamMonitoringDialog
          crewId={monitoringCrew.id}
          crewName={monitoringCrew.name}
          open={!!monitoringCrew}
          onOpenChange={(open) => !open && setMonitoringCrew(null)}
        />
      )}

      {/* Agent Training Dialog for Templates */}
      {trainingAgent && (
        <AgentTrainingDialog
          agentId={trainingAgent.id}
          agentName={trainingAgent.name}
          open={!!trainingAgent}
          onOpenChange={(open) => !open && setTrainingAgent(null)}
        />
      )}
    </div>
  );
}
