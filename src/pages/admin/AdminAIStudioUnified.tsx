import { useState } from "react";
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
import { AgentMonitoringPanel } from "@/components/admin/AgentMonitoringPanel";
import { TeamChatDialog } from "@/components/admin/TeamChatDialog";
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
  agents?: { nom: string; prenom: string | null; role_crewai: string | null };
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
  clients?: { nom_entreprise: string };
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
  const [selectedCrewsForMerge, setSelectedCrewsForMerge] = useState<string[]>([]);
  const [mergedCrewName, setMergedCrewName] = useState("");
  const [mergedCrewDescription, setMergedCrewDescription] = useState("");
  const [editingTeamData, setEditingTeamData] = useState<Crew | null>(null);
  
  // Edit states
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [editingCrew, setEditingCrew] = useState<Crew | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [selectedCrew, setSelectedCrew] = useState<Crew | null>(null);
  const [deployingAgent, setDeployingAgent] = useState<Agent | null>(null);
  
  // Form states
  const [agentForm, setAgentForm] = useState(DEFAULT_AGENT);
  const [crewForm, setCrewForm] = useState(DEFAULT_CREW);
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

  const { data: tasks = [] } = useQuery({
    queryKey: ["unified-tasks", selectedCrew?.id],
    queryFn: async () => {
      if (!selectedCrew) return [];
      const { data, error } = await supabase
        .from("tasks")
        .select("*, agents(nom)")
        .eq("crew_id", selectedCrew.id)
        .order("ordre");
      if (error) throw error;
      return data as Task[];
    },
    enabled: !!selectedCrew,
  });

  const { data: crewMembers = [] } = useQuery({
    queryKey: ["unified-crew-members", selectedCrew?.id],
    queryFn: async () => {
      if (!selectedCrew) return [];
      const { data, error } = await supabase
        .from("crew_members")
        .select("*, agents(nom, prenom, role_crewai)")
        .eq("crew_id", selectedCrew.id)
        .order("ordre");
      if (error) throw error;
      return data as CrewMember[];
    },
    enabled: !!selectedCrew,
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
        .select("*, clients(nom_entreprise), agents:source_agent_id(nom)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Deployment[];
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
    mutationFn: async (data: typeof crewForm & { id?: string }) => {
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
      } else {
        const { error } = await supabase.from("crews").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unified-crews"] });
      setShowCrewDialog(false);
      resetCrewForm();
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
  const resetAgentForm = () => {
    setAgentForm(DEFAULT_AGENT);
    setEditingAgent(null);
  };

  const resetCrewForm = () => {
    setCrewForm(DEFAULT_CREW);
    setEditingCrew(null);
  };

  const resetTaskForm = () => {
    setTaskForm(DEFAULT_TASK);
    setEditingTask(null);
  };

  const openEditAgent = (agent: Agent) => {
    setEditingAgent(agent);
    const toolsConfig = agent.tools_crewai as string[] | null;
    setAgentForm({
      nom: agent.nom,
      prenom: agent.prenom || "",
      description: agent.description || "",
      categorie: agent.categorie || "assistant",
      role_crewai: agent.role_crewai || "",
      goal_crewai: agent.goal_crewai || "",
      backstory_crewai: agent.backstory_crewai || "",
      instructions: agent.instructions || "",
      allow_delegation: agent.allow_delegation,
      max_iter: agent.max_iter,
      max_rpm: null,
      usage_type: agent.usage_type,
      actif: agent.actif,
      est_template: agent.est_template,
      tone: "",
      personality_traits: [],
      communication_style: "",
      expertise_domain: "",
      limites: "",
      sources_donnees: "",
      tools_crewai: toolsConfig || [],
    });
    setShowAgentDialog(true);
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

  // Filter functions
  const filteredAgents = agents.filter((agent) => {
    const matchesSearch = agent.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      agent.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesUsage = usageFilter === "all" || agent.usage_type === usageFilter;
    return matchesSearch && matchesUsage;
  });

  const filteredCrews = crews.filter((crew) => {
    const matchesSearch = crew.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      crew.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesUsage = usageFilter === "all" || crew.usage_type === usageFilter;
    return matchesSearch && matchesUsage;
  });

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
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowAIAgentDesigner(true)}>
            <Bot className="w-4 h-4 mr-2" />
            Créer Agent (IA)
          </Button>
          <Button variant="outline" onClick={() => setShowAITeamDesigner(true)}>
            <Users className="w-4 h-4 mr-2" />
            Créer Équipe (IA)
          </Button>
        </div>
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
        
        {/* AI Creation Buttons */}
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowAIAgentDesigner(true)} className="border-primary/50 hover:bg-primary/10">
            <Sparkles className="w-4 h-4 mr-2 text-primary" />
            Créer un Agent IA
          </Button>
          <Button variant="outline" onClick={() => setShowAITeamDesigner(true)} className="border-primary/50 hover:bg-primary/10">
            <Sparkles className="w-4 h-4 mr-2 text-primary" />
            Créer une Équipe IA
          </Button>
        </div>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-7">
          <TabsTrigger value="agents" className="flex items-center gap-2">
            <Bot className="w-4 h-4" />
            Agents ({filteredAgents.length})
          </TabsTrigger>
          <TabsTrigger value="crews" className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            Équipes ({filteredCrews.length})
          </TabsTrigger>
          <TabsTrigger value="monitoring" className="flex items-center gap-2">
            <Activity className="w-4 h-4" />
            Monitoring
          </TabsTrigger>
          <TabsTrigger value="sandbox" className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4" />
            Sandbox
          </TabsTrigger>
          <TabsTrigger value="executions" className="flex items-center gap-2">
            <Play className="w-4 h-4" />
            Exécutions ({executions.length})
          </TabsTrigger>
          <TabsTrigger value="deployments" className="flex items-center gap-2">
            <Upload className="w-4 h-4" />
            Déploiements ({deployments.length})
          </TabsTrigger>
          <TabsTrigger value="stats" className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            Stats
          </TabsTrigger>
        </TabsList>

        {/* ==================== AGENTS TAB ==================== */}
        <TabsContent value="agents" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => { resetAgentForm(); setShowAgentDialog(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              Nouvel Agent
            </Button>
          </div>

          {agentsLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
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
                  <TableRow key={agent.id}>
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
                        {(agent.usage_type === "externe" || agent.usage_type === "mixte") && (
                          <Button variant="ghost" size="icon" onClick={() => openDeployAgent(agent)} title="Déployer">
                            <Upload className="w-4 h-4" />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" onClick={() => duplicateAgentMutation.mutate(agent)}>
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openEditAgent(agent)}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => {
                          if (confirm("Supprimer cet agent ?")) deleteAgentMutation.mutate(agent.id);
                        }}>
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

        {/* ==================== CREWS TAB ==================== */}
        <TabsContent value="crews" className="space-y-4">
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowMergeDialog(true)} disabled={crews.length < 2}>
              <Merge className="w-4 h-4 mr-2" />
              Fusionner des équipes
            </Button>
            <Button onClick={() => { resetCrewForm(); setShowCrewDialog(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              Nouvelle Équipe
            </Button>
          </div>

          {crewsLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCrews.map((crew) => (
                <Card key={crew.id} className="hover:border-primary/50 transition-colors">
                  <CardHeader className="pb-2">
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
                      <Button variant="outline" size="sm" onClick={() => {
                        setSelectedCrew(crew);
                        setShowTeamChatDialog(true);
                      }} title="Discuter avec l'équipe">
                        <MessagesSquare className="w-4 h-4" />
                      </Button>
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

        {/* ==================== MONITORING TAB ==================== */}
        <TabsContent value="monitoring" className="space-y-4">
          <AgentMonitoringPanel isAdmin={true} />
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
                      const selectedCrew = crews.find(c => c.id === sandboxCrewId);
                      return selectedCrew ? (
                        <div className="p-3 rounded-lg bg-muted/50 space-y-2 text-sm">
                          <div><span className="font-medium">Objectif:</span> {selectedCrew.objectif || "Non défini"}</div>
                          <div><span className="font-medium">Process:</span> {selectedCrew.process === "sequential" ? "Séquentiel" : "Hiérarchique"}</div>
                          <div className="flex gap-2">
                            {selectedCrew.use_memory && <Badge variant="secondary">Mémoire</Badge>}
                            {selectedCrew.is_verbose && <Badge variant="secondary">Verbose</Badge>}
                          </div>
                          {selectedCrew.description && (
                            <div><span className="font-medium">Description:</span> {selectedCrew.description.slice(0, 100)}...</div>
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
                  Résultat du test {sandboxMode === "agent" ? "de l'agent" : "de l'équipe"} IA
                </CardDescription>
              </CardHeader>
              <CardContent>
                {sandboxLoading ? (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <Loader2 className="w-8 h-8 animate-spin mb-4" />
                    <p>Génération de la réponse...</p>
                  </div>
                ) : sandboxResponse ? (
                  <ScrollArea className="h-[400px] pr-4">
                    <div className="prose prose-sm max-w-none dark:prose-invert whitespace-pre-wrap">
                      {sandboxResponse}
                    </div>
                  </ScrollArea>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <MessageSquare className="w-12 h-12 mb-4 opacity-20" />
                    <p>La réponse s'affichera ici</p>
                    <p className="text-sm mt-1">Sélectionnez {sandboxMode === "agent" ? "un agent" : "une équipe"} et envoyez un prompt</p>
                  </div>
                )}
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
                <TableHead>Démarré</TableHead>
                <TableHead>Durée</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {executions.map((exec) => (
                <TableRow key={exec.id}>
                  <TableCell>
                    <span className="font-medium">{exec.crews?.nom || "N/A"}</span>
                  </TableCell>
                  <TableCell>{getStatusBadge(exec.status)}</TableCell>
                  <TableCell>
                    {exec.started_at ? format(new Date(exec.started_at), "dd/MM HH:mm", { locale: fr }) : "-"}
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
                    Aucune exécution récente
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TabsContent>

        {/* ==================== DEPLOYMENTS TAB ==================== */}
        <TabsContent value="deployments" className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Cible</TableHead>
                <TableHead>Auth</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Endpoint</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deployments.map((deploy) => (
                <TableRow key={deploy.id}>
                  <TableCell>
                    <span className="font-medium">{(deploy.agents as any)?.nom || "N/A"}</span>
                  </TableCell>
                  <TableCell>{deploy.clients?.nom_entreprise || "N/A"}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="gap-1">
                      {deploy.deployment_target === "serveur_client" ? (
                        <><Server className="w-3 h-3" /> Serveur Client</>
                      ) : (
                        <><Cloud className="w-3 h-3" /> AI Partners</>
                      )}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{deploy.auth_type}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge 
                      variant={deploy.status === "deployed" ? "default" : deploy.status === "error" ? "destructive" : "outline"}
                      className={cn(
                        deploy.status === "deployed" && "bg-green-500 hover:bg-green-600",
                        deploy.status === "syncing" && "bg-blue-500 hover:bg-blue-600 text-white"
                      )}
                    >
                      {deploy.status === "deployed" && <CheckCircle2 className="w-3 h-3 mr-1" />}
                      {deploy.status === "syncing" && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                      {deploy.status === "pending" && <Clock className="w-3 h-3 mr-1" />}
                      {deploy.status === "error" && <XCircle className="w-3 h-3 mr-1" />}
                      {deploy.status || "pending"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-muted-foreground font-mono">
                      {deploy.endpoint_url || "-"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {(deploy.status === "pending" || deploy.status === "error") && (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={async () => {
                                  try {
                                    // Update status to syncing
                                    await supabase.from("agent_deployments").update({ 
                                      status: "syncing",
                                      sync_status: "syncing",
                                      last_sync_at: new Date().toISOString()
                                    }).eq("id", deploy.id);
                                    
                                    queryClient.invalidateQueries({ queryKey: ["unified-deployments"] });
                                    toast.info("Synchronisation en cours...");

                                    // Simulate sync process (in real app, this would call the CrewAI server)
                                    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/crewai-sync-config`, {
                                      method: "POST",
                                      headers: {
                                        "Content-Type": "application/json",
                                        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
                                      },
                                      body: JSON.stringify({
                                        deploymentId: deploy.id,
                                        agentId: deploy.source_agent_id,
                                        clientId: deploy.client_id,
                                        target: deploy.deployment_target,
                                      }),
                                    });

                                    const result = await response.json();

                                    if (!response.ok) {
                                      throw new Error(result.error || "Échec de la synchronisation");
                                    }

                                    // Update to deployed
                                    await supabase.from("agent_deployments").update({ 
                                      status: "deployed",
                                      sync_status: "success",
                                      deployed_at: new Date().toISOString(),
                                      endpoint_url: result.endpoint || deploy.endpoint_url,
                                      sync_error: null
                                    }).eq("id", deploy.id);

                                    queryClient.invalidateQueries({ queryKey: ["unified-deployments"] });
                                    toast.success("Agent déployé avec succès !");
                                  } catch (error) {
                                    console.error(error);
                                    // Update to error state
                                    await supabase.from("agent_deployments").update({ 
                                      status: "error",
                                      sync_status: "error",
                                      sync_error: error instanceof Error ? error.message : "Erreur inconnue"
                                    }).eq("id", deploy.id);
                                    queryClient.invalidateQueries({ queryKey: ["unified-deployments"] });
                                    toast.error(error instanceof Error ? error.message : "Erreur lors du déploiement");
                                  }
                                }}
                              >
                                <Upload className="w-4 h-4 mr-1" />
                                Déployer
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              Synchroniser et déployer l'agent sur le serveur cible
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                      {deploy.status === "deployed" && (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={async () => {
                                  try {
                                    await supabase.from("agent_deployments").update({ 
                                      status: "syncing",
                                      sync_status: "syncing",
                                      last_sync_at: new Date().toISOString()
                                    }).eq("id", deploy.id);
                                    
                                    queryClient.invalidateQueries({ queryKey: ["unified-deployments"] });
                                    toast.info("Re-synchronisation en cours...");

                                    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/crewai-sync-config`, {
                                      method: "POST",
                                      headers: {
                                        "Content-Type": "application/json",
                                        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
                                      },
                                      body: JSON.stringify({
                                        deploymentId: deploy.id,
                                        agentId: deploy.source_agent_id,
                                        clientId: deploy.client_id,
                                        target: deploy.deployment_target,
                                        resync: true,
                                      }),
                                    });

                                    const result = await response.json();

                                    if (!response.ok) {
                                      throw new Error(result.error || "Échec de la re-synchronisation");
                                    }

                                    await supabase.from("agent_deployments").update({ 
                                      status: "deployed",
                                      sync_status: "success",
                                      deployed_at: new Date().toISOString(),
                                      sync_error: null
                                    }).eq("id", deploy.id);

                                    queryClient.invalidateQueries({ queryKey: ["unified-deployments"] });
                                    toast.success("Agent re-synchronisé !");
                                  } catch (error) {
                                    console.error(error);
                                    await supabase.from("agent_deployments").update({ 
                                      status: "error",
                                      sync_status: "error",
                                      sync_error: error instanceof Error ? error.message : "Erreur inconnue"
                                    }).eq("id", deploy.id);
                                    queryClient.invalidateQueries({ queryKey: ["unified-deployments"] });
                                    toast.error(error instanceof Error ? error.message : "Erreur de synchronisation");
                                  }
                                }}
                              >
                                <RotateCcw className="w-4 h-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Re-synchroniser la configuration</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                      {deploy.status === "syncing" && (
                        <Badge variant="secondary" className="gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          En cours...
                        </Badge>
                      )}
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                // View deployment details
                                toast.info(`Déploiement: ${deploy.id}`);
                              }}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Voir les détails</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {deployments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    Aucun déploiement configuré
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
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
                        {PERSONALITY_SUGGESTIONS.map((trait) => {
                          const isSelected = agentForm.personality_traits.includes(trait);
                          return (
                            <Badge
                              key={trait}
                              variant={isSelected ? "default" : "outline"}
                              className={cn(
                                "cursor-pointer text-xs transition-all",
                                isSelected ? "bg-primary" : "hover:bg-primary/10"
                              )}
                              onClick={() => {
                                if (isSelected) {
                                  setAgentForm({ ...agentForm, personality_traits: agentForm.personality_traits.filter(t => t !== trait) });
                                } else {
                                  setAgentForm({ ...agentForm, personality_traits: [...agentForm.personality_traits, trait] });
                                }
                              }}
                            >
                              {isSelected && "✓ "}{trait.split(" - ")[0]}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm">Style de communication</Label>
                      <Input
                        value={agentForm.communication_style}
                        onChange={(e) => setAgentForm({ ...agentForm, communication_style: e.target.value })}
                        placeholder="Ex: Utilise des exemples concrets..."
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Settings2 className="w-4 h-4 text-muted-foreground" />
                      Paramètres techniques
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm">Max Itérations</Label>
                        <Input
                          type="number"
                          value={agentForm.max_iter}
                          onChange={(e) => setAgentForm({ ...agentForm, max_iter: parseInt(e.target.value) || 15 })}
                          min={1}
                          max={100}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm">Max RPM</Label>
                        <Input
                          type="number"
                          value={agentForm.max_rpm || ""}
                          onChange={(e) => setAgentForm({ ...agentForm, max_rpm: e.target.value ? parseInt(e.target.value) : null })}
                          placeholder="Illimité"
                          min={1}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">Limites</Label>
                      <Textarea
                        value={agentForm.limites}
                        onChange={(e) => setAgentForm({ ...agentForm, limites: e.target.value })}
                        placeholder="Ce que l'agent ne doit pas faire..."
                        rows={2}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">Sources de données</Label>
                      <Textarea
                        value={agentForm.sources_donnees}
                        onChange={(e) => setAgentForm({ ...agentForm, sources_donnees: e.target.value })}
                        placeholder="Les sources de données accessibles..."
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
                  Sélectionnez les outils que cet agent pourra utiliser lors de ses tâches.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {AVAILABLE_TOOLS.map((tool) => {
                    const toolsArray = agentForm.tools_crewai || [];
                    const isSelected = toolsArray.includes(tool.id);
                    return (
                      <div 
                        key={tool.id}
                        className={cn(
                          "flex items-center justify-between p-3 border rounded-lg cursor-pointer transition-all",
                          isSelected 
                            ? "border-primary bg-primary/5" 
                            : "hover:bg-muted/50"
                        )}
                        onClick={() => {
                          if (isSelected) {
                            setAgentForm({ ...agentForm, tools_crewai: toolsArray.filter(t => t !== tool.id) });
                          } else {
                            setAgentForm({ ...agentForm, tools_crewai: [...toolsArray, tool.id] });
                          }
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-8 h-8 rounded-lg flex items-center justify-center",
                            isSelected ? "bg-primary/10" : "bg-muted"
                          )}>
                            <Wrench className={cn(
                              "w-4 h-4",
                              isSelected ? "text-primary" : "text-muted-foreground"
                            )} />
                          </div>
                          <div>
                            <p className="text-sm font-medium">{tool.name}</p>
                            <p className="text-xs text-muted-foreground">{tool.description}</p>
                          </div>
                        </div>
                        <Switch
                          checked={isSelected}
                          onCheckedChange={() => {
                            if (isSelected) {
                              setAgentForm({ ...agentForm, tools_crewai: toolsArray.filter(t => t !== tool.id) });
                            } else {
                              setAgentForm({ ...agentForm, tools_crewai: [...toolsArray, tool.id] });
                            }
                          }}
                        />
                      </div>
                    );
                  })}
                </div>

                {(agentForm.tools_crewai || []).length > 0 && (
                  <Card className="bg-muted/50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Outils sélectionnés ({(agentForm.tools_crewai || []).length})</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        {(agentForm.tools_crewai || []).map((toolId) => {
                          const tool = AVAILABLE_TOOLS.find(t => t.id === toolId);
                          return (
                            <Badge 
                              key={toolId} 
                              variant="default"
                              className="cursor-pointer"
                              onClick={() => setAgentForm({ ...agentForm, tools_crewai: (agentForm.tools_crewai || []).filter(t => t !== toolId) })}
                            >
                              {tool?.name || toolId}
                              <span className="ml-1 opacity-60">×</span>
                            </Badge>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>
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
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingCrew ? "Modifier l'équipe" : "Nouvelle équipe"}</DialogTitle>
          </DialogHeader>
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCrewDialog(false)}>Annuler</Button>
            <Button onClick={() => saveCrewMutation.mutate({ ...crewForm, id: editingCrew?.id })} disabled={saveCrewMutation.isPending}>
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
                        {crewMembers.map((member, i) => (
                          <div key={member.id} className="flex items-center gap-2">
                            <div className="flex flex-col items-center gap-1 min-w-[100px] p-2 rounded-lg bg-muted">
                              <Bot className="w-5 h-5 text-primary" />
                              <span className="text-xs font-medium text-center">
                                {member.agents?.prenom || member.agents?.nom}
                              </span>
                              <span className="text-[10px] text-muted-foreground text-center line-clamp-1">
                                {member.agents?.role_crewai}
                              </span>
                            </div>
                            {i < crewMembers.length - 1 && <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                          </div>
                        ))}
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
              <div className="space-y-2">
                {crewMembers.map((member) => (
                  <div key={member.id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-3">
                      <Bot className="w-5 h-5 text-primary" />
                      <div>
                        <span className="font-medium">
                          {member.agents?.prenom && <span className="text-muted-foreground">{member.agents.prenom} • </span>}
                          {member.agents?.nom}
                        </span>
                        {member.agents?.role_crewai && (
                          <p className="text-xs text-muted-foreground">{member.agents.role_crewai}</p>
                        )}
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => removeCrewMemberMutation.mutate(member.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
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
                    {agents
                      .filter(a => !crewMembers.some(m => m.agent_id === a.id))
                      .map((agent) => (
                        <SelectItem key={agent.id} value={agent.id}>
                          {agent.prenom && `${agent.prenom} • `}{agent.nom}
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

      {/* AI Dialogs */}
      <AIAgentDesignerDialog
        open={showAIAgentDesigner}
        onOpenChange={setShowAIAgentDesigner}
        teams={crews.map(c => ({ id: c.id, nom: c.nom }))}
        onAgentCreated={(design) => {
          saveAgentMutation.mutate({
            ...DEFAULT_AGENT,
            nom: design.nom_agent,
            role_crewai: design.role_crewai,
            goal_crewai: design.goal_crewai,
            backstory_crewai: design.backstory_crewai,
            instructions: design.instructions,
            allow_delegation: design.allow_delegation,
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
    </div>
  );
}
