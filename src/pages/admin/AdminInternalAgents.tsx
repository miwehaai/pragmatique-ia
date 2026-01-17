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
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { AIAgentDesignerDialog } from "@/components/admin/AIAgentDesignerDialog";
import { AITeamDesignerDialog } from "@/components/admin/AITeamDesignerDialog";
import {
  Bot,
  Plus,
  Loader2,
  Pencil,
  Trash2,
  Users,
  ListChecks,
  Play,
  BarChart3,
  Activity,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Hand,
  Pause,
  Server,
  RefreshCw,
  TrendingUp,
  Search,
  Sparkles,
} from "lucide-react";

// Types
interface InternalTeam {
  id: string;
  nom: string;
  description: string | null;
  objectif: string | null;
  actif: boolean;
  process: "sequential" | "hierarchical";
  is_verbose: boolean;
  use_memory: boolean;
  ollama_endpoint: string | null;
  ollama_model: string | null;
  config: Record<string, unknown>;
  created_at: string;
}

interface InternalAgent {
  id: string;
  team_id: string | null;
  library_agent_id: string | null;
  nom_agent: string;
  role_crewai: string | null;
  goal_crewai: string | null;
  backstory_crewai: string | null;
  instructions: string | null;
  tools_crewai: string[];
  allow_delegation: boolean;
  max_iter: number;
  max_rpm: number | null;
  ordre: number;
  actif: boolean;
  created_at: string;
  internal_agent_teams?: { nom: string };
  agents_library?: { nom_agent: string };
}

interface InternalTask {
  id: string;
  team_id: string;
  agent_id: string | null;
  nom_task: string;
  description: string;
  expected_output: string | null;
  ordre: number;
  async_execution: boolean;
  human_input: boolean;
  actif: boolean;
  internal_agents?: { nom_agent: string };
}

interface InternalExecution {
  id: string;
  team_id: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled" | "awaiting_human";
  inputs: Record<string, unknown>;
  outputs: Record<string, unknown> | null;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  execution_time_ms: number | null;
  tasks_completed: number;
  tasks_total: number;
  human_input_required: boolean;
  human_input_response: string | null;
  created_at: string;
  internal_agent_teams?: { nom: string };
}

interface LibraryAgent {
  id: string;
  nom_agent: string;
  role_crewai: string | null;
  goal_crewai: string | null;
  backstory_crewai: string | null;
}

// Default form states
const DEFAULT_TEAM_FORM = {
  nom: "",
  description: "",
  objectif: "",
  process: "sequential" as "sequential" | "hierarchical",
  is_verbose: false,
  use_memory: false,
  ollama_endpoint: "",
  ollama_model: "llama3.2",
  actif: true,
};

const DEFAULT_AGENT_FORM = {
  nom_agent: "",
  team_id: "",
  library_agent_id: "",
  role_crewai: "",
  goal_crewai: "",
  backstory_crewai: "",
  instructions: "",
  allow_delegation: false,
  max_iter: 15,
  actif: true,
};

const DEFAULT_TASK_FORM = {
  nom_task: "",
  description: "",
  expected_output: "",
  agent_id: "",
  async_execution: false,
  human_input: false,
  actif: true,
};

export default function AdminInternalAgents() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("teams");
  const [searchTerm, setSearchTerm] = useState("");
  
  // Dialog states
  const [showTeamDialog, setShowTeamDialog] = useState(false);
  const [showAgentDialog, setShowAgentDialog] = useState(false);
  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [showAIDesignerDialog, setShowAIDesignerDialog] = useState(false);
  const [showAITeamDesignerDialog, setShowAITeamDesignerDialog] = useState(false);
  
  // Editing states
  const [editingTeam, setEditingTeam] = useState<InternalTeam | null>(null);
  const [editingAgent, setEditingAgent] = useState<InternalAgent | null>(null);
  const [editingTask, setEditingTask] = useState<InternalTask | null>(null);
  
  // Form states
  const [teamForm, setTeamForm] = useState(DEFAULT_TEAM_FORM);
  const [agentForm, setAgentForm] = useState(DEFAULT_AGENT_FORM);
  const [taskForm, setTaskForm] = useState(DEFAULT_TASK_FORM);
  
  // Selected team for tasks
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);

  // ==================== QUERIES ====================

  // Fetch teams
  const { data: teams = [], isLoading: teamsLoading } = useQuery({
    queryKey: ["internal-teams"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("internal_agent_teams")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as InternalTeam[];
    },
  });

  // Fetch agents
  const { data: agents = [], isLoading: agentsLoading } = useQuery({
    queryKey: ["internal-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("internal_agents")
        .select("*, internal_agent_teams(nom), agents_library(nom_agent)")
        .order("ordre");
      if (error) throw error;
      return data as InternalAgent[];
    },
  });

  // Fetch tasks for selected team
  const { data: tasks = [] } = useQuery({
    queryKey: ["internal-tasks", selectedTeamId],
    queryFn: async () => {
      if (!selectedTeamId) return [];
      const { data, error } = await supabase
        .from("internal_tasks")
        .select("*, internal_agents(nom_agent)")
        .eq("team_id", selectedTeamId)
        .order("ordre");
      if (error) throw error;
      return data as InternalTask[];
    },
    enabled: !!selectedTeamId,
  });

  // Fetch executions
  const { data: executions = [] } = useQuery({
    queryKey: ["internal-executions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("internal_executions")
        .select("*, internal_agent_teams(nom)")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as InternalExecution[];
    },
  });

  // Fetch library agents for selection (internal or both)
  const { data: libraryAgents = [] } = useQuery({
    queryKey: ["library-agents-internal"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents_library")
        .select("id, nom_agent, role_crewai, goal_crewai, backstory_crewai")
        .or("usage_type.eq.internal,usage_type.eq.both")
        .order("nom_agent");
      if (error) throw error;
      return data as LibraryAgent[];
    },
  });

  // Fetch KPI data
  const { data: kpiData = [] } = useQuery({
    queryKey: ["internal-kpi"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("internal_agent_kpi")
        .select("*")
        .order("date", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
  });

  // ==================== MUTATIONS ====================

  // Team mutations
  const saveTeamMutation = useMutation({
    mutationFn: async (data: typeof teamForm & { id?: string }) => {
      if (data.id) {
        const { error } = await supabase
          .from("internal_agent_teams")
          .update({
            nom: data.nom,
            description: data.description || null,
            objectif: data.objectif || null,
            process: data.process,
            is_verbose: data.is_verbose,
            use_memory: data.use_memory,
            ollama_endpoint: data.ollama_endpoint || null,
            ollama_model: data.ollama_model || null,
            actif: data.actif,
          })
          .eq("id", data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("internal_agent_teams").insert({
          nom: data.nom,
          description: data.description || null,
          objectif: data.objectif || null,
          process: data.process,
          is_verbose: data.is_verbose,
          use_memory: data.use_memory,
          ollama_endpoint: data.ollama_endpoint || null,
          ollama_model: data.ollama_model || null,
          actif: data.actif,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-teams"] });
      setShowTeamDialog(false);
      resetTeamForm();
      toast.success(editingTeam ? "Équipe mise à jour" : "Équipe créée");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteTeamMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("internal_agent_teams").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-teams"] });
      toast.success("Équipe supprimée");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Agent mutations
  const saveAgentMutation = useMutation({
    mutationFn: async (data: typeof agentForm & { id?: string; ordre?: number }) => {
      if (data.id) {
        const { error } = await supabase
          .from("internal_agents")
          .update({
            nom_agent: data.nom_agent,
            team_id: data.team_id || null,
            library_agent_id: data.library_agent_id || null,
            role_crewai: data.role_crewai || null,
            goal_crewai: data.goal_crewai || null,
            backstory_crewai: data.backstory_crewai || null,
            instructions: data.instructions || null,
            allow_delegation: data.allow_delegation,
            max_iter: data.max_iter,
            actif: data.actif,
          })
          .eq("id", data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("internal_agents").insert({
          nom_agent: data.nom_agent,
          team_id: data.team_id || null,
          library_agent_id: data.library_agent_id || null,
          role_crewai: data.role_crewai || null,
          goal_crewai: data.goal_crewai || null,
          backstory_crewai: data.backstory_crewai || null,
          instructions: data.instructions || null,
          allow_delegation: data.allow_delegation,
          max_iter: data.max_iter,
          actif: data.actif,
          ordre: data.ordre ?? agents.length,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-agents"] });
      setShowAgentDialog(false);
      resetAgentForm();
      toast.success(editingAgent ? "Agent mis à jour" : "Agent créé");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteAgentMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("internal_agents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-agents"] });
      toast.success("Agent supprimé");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Task mutations
  const saveTaskMutation = useMutation({
    mutationFn: async (data: typeof taskForm & { id?: string; team_id: string; ordre?: number }) => {
      if (data.id) {
        const { error } = await supabase
          .from("internal_tasks")
          .update({
            nom_task: data.nom_task,
            description: data.description,
            expected_output: data.expected_output || null,
            agent_id: data.agent_id || null,
            async_execution: data.async_execution,
            human_input: data.human_input,
            actif: data.actif,
          })
          .eq("id", data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("internal_tasks").insert({
          team_id: data.team_id,
          nom_task: data.nom_task,
          description: data.description,
          expected_output: data.expected_output || null,
          agent_id: data.agent_id || null,
          async_execution: data.async_execution,
          human_input: data.human_input,
          actif: data.actif,
          ordre: data.ordre ?? tasks.length,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-tasks", selectedTeamId] });
      setShowTaskDialog(false);
      resetTaskForm();
      toast.success(editingTask ? "Tâche mise à jour" : "Tâche créée");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("internal_tasks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-tasks", selectedTeamId] });
      toast.success("Tâche supprimée");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Respond to human input
  const respondHumanInputMutation = useMutation({
    mutationFn: async ({ executionId, response, approved }: { executionId: string; response: string; approved: boolean }) => {
      const { error } = await supabase
        .from("internal_executions")
        .update({
          human_input_required: false,
          human_input_response: response,
          human_input_responded_at: new Date().toISOString(),
          status: approved ? "running" : "cancelled",
        })
        .eq("id", executionId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-executions"] });
      toast.success("Réponse enregistrée");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // ==================== HELPERS ====================

  const resetTeamForm = () => {
    setTeamForm(DEFAULT_TEAM_FORM);
    setEditingTeam(null);
  };

  const resetAgentForm = () => {
    setAgentForm(DEFAULT_AGENT_FORM);
    setEditingAgent(null);
  };

  const resetTaskForm = () => {
    setTaskForm(DEFAULT_TASK_FORM);
    setEditingTask(null);
  };

  const openEditTeam = (team: InternalTeam) => {
    setEditingTeam(team);
    setTeamForm({
      nom: team.nom,
      description: team.description || "",
      objectif: team.objectif || "",
      process: team.process,
      is_verbose: team.is_verbose,
      use_memory: team.use_memory,
      ollama_endpoint: team.ollama_endpoint || "",
      ollama_model: team.ollama_model || "llama3.2",
      actif: team.actif,
    });
    setShowTeamDialog(true);
  };

  const openEditAgent = (agent: InternalAgent) => {
    setEditingAgent(agent);
    setAgentForm({
      nom_agent: agent.nom_agent,
      team_id: agent.team_id || "",
      library_agent_id: agent.library_agent_id || "",
      role_crewai: agent.role_crewai || "",
      goal_crewai: agent.goal_crewai || "",
      backstory_crewai: agent.backstory_crewai || "",
      instructions: agent.instructions || "",
      allow_delegation: agent.allow_delegation,
      max_iter: agent.max_iter,
      actif: agent.actif,
    });
    setShowAgentDialog(true);
  };

  const openEditTask = (task: InternalTask) => {
    setEditingTask(task);
    setTaskForm({
      nom_task: task.nom_task,
      description: task.description,
      expected_output: task.expected_output || "",
      agent_id: task.agent_id || "",
      async_execution: task.async_execution,
      human_input: task.human_input,
      actif: task.actif,
    });
    setShowTaskDialog(true);
  };

  const handleLibraryAgentSelect = (agentId: string) => {
    const libAgent = libraryAgents.find((a) => a.id === agentId);
    if (libAgent) {
      setAgentForm({
        ...agentForm,
        library_agent_id: agentId,
        nom_agent: agentForm.nom_agent || libAgent.nom_agent,
        role_crewai: libAgent.role_crewai || "",
        goal_crewai: libAgent.goal_crewai || "",
        backstory_crewai: libAgent.backstory_crewai || "",
      });
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ElementType; label: string }> = {
      pending: { variant: "secondary", icon: Clock, label: "En attente" },
      running: { variant: "default", icon: Activity, label: "En cours" },
      completed: { variant: "outline", icon: CheckCircle2, label: "Terminé" },
      failed: { variant: "destructive", icon: XCircle, label: "Échec" },
      cancelled: { variant: "secondary", icon: AlertCircle, label: "Annulé" },
      awaiting_human: { variant: "default", icon: Hand, label: "Validation requise" },
    };
    const config = statusConfig[status] || statusConfig.pending;
    return (
      <Badge variant={config.variant} className="gap-1">
        <config.icon className="w-3 h-3" />
        {config.label}
      </Badge>
    );
  };

  // Filter data
  const filteredTeams = teams.filter((t) =>
    t.nom.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const filteredAgents = agents.filter((a) =>
    a.nom_agent.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Team agents for task assignment
  const teamAgents = selectedTeamId
    ? agents.filter((a) => a.team_id === selectedTeamId)
    : [];

  // Stats
  const activeTeams = teams.filter((t) => t.actif).length;
  const activeAgents = agents.filter((a) => a.actif).length;
  const pendingHumanInputs = executions.filter((e) => e.status === "awaiting_human").length;
  const successRate = executions.length > 0
    ? Math.round((executions.filter((e) => e.status === "completed").length / executions.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <Bot className="w-6 h-6" />
            Agents IA Internes
          </h1>
          <p className="text-muted-foreground">
            Gérez vos équipes d'agents IA internes avec suivi des tâches et KPI
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Équipes actives</span>
            </div>
            <p className="text-2xl font-bold">{activeTeams}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Agents actifs</span>
            </div>
            <p className="text-2xl font-bold">{activeAgents}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Hand className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Validations en attente</span>
            </div>
            <p className="text-2xl font-bold">{pendingHumanInputs}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Taux de succès</span>
            </div>
            <p className="text-2xl font-bold">{successRate}%</p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="pt-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="teams" className="gap-2">
            <Users className="w-4 h-4" />
            Équipes
          </TabsTrigger>
          <TabsTrigger value="agents" className="gap-2">
            <Bot className="w-4 h-4" />
            Agents
          </TabsTrigger>
          <TabsTrigger value="tasks" className="gap-2">
            <ListChecks className="w-4 h-4" />
            Tâches
          </TabsTrigger>
          <TabsTrigger value="executions" className="gap-2">
            <Play className="w-4 h-4" />
            Exécutions
            {pendingHumanInputs > 0 && (
              <Badge variant="destructive" className="ml-1">{pendingHumanInputs}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="kpi" className="gap-2">
            <BarChart3 className="w-4 h-4" />
            KPI
          </TabsTrigger>
        </TabsList>

        {/* Teams Tab */}
        <TabsContent value="teams" className="space-y-4">
          <div className="flex justify-end gap-2">
            <Button 
              variant="outline" 
              onClick={() => setShowAITeamDesignerDialog(true)}
              className="gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Créer avec l'IA
            </Button>
            <Button onClick={() => { resetTeamForm(); setShowTeamDialog(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              Nouvelle équipe
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Équipes IA ({filteredTeams.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {teamsLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : filteredTeams.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucune équipe créée</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Équipe</TableHead>
                      <TableHead>Process</TableHead>
                      <TableHead>Modèle</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Options</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTeams.map((team) => (
                      <TableRow key={team.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{team.nom}</p>
                            <p className="text-sm text-muted-foreground line-clamp-1">
                              {team.description || team.objectif || "Pas de description"}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {team.process === "sequential" ? "Séquentiel" : "Hiérarchique"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Server className="w-4 h-4 text-muted-foreground" />
                            <span className="text-sm">{team.ollama_model || "llama3.2"}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={team.actif ? "default" : "secondary"}>
                            {team.actif ? "Actif" : "Inactif"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {team.is_verbose && <Badge variant="outline">Verbose</Badge>}
                            {team.use_memory && <Badge variant="outline">Mémoire</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditTeam(team)}
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => {
                                if (confirm("Supprimer cette équipe et tous ses agents/tâches ?")) {
                                  deleteTeamMutation.mutate(team.id);
                                }
                              }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Agents Tab */}
        <TabsContent value="agents" className="space-y-4">
          <div className="flex justify-end gap-2">
            <Button 
              variant="outline" 
              onClick={() => setShowAIDesignerDialog(true)}
              className="gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Créer avec l'IA
            </Button>
            <Button onClick={() => { resetAgentForm(); setShowAgentDialog(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              Nouvel agent
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Agents IA ({filteredAgents.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {agentsLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : filteredAgents.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Bot className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucun agent créé</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Agent</TableHead>
                      <TableHead>Équipe</TableHead>
                      <TableHead>Basé sur</TableHead>
                      <TableHead>Délégation</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAgents.map((agent) => (
                      <TableRow key={agent.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <Bot className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                              <p className="font-medium">{agent.nom_agent}</p>
                              <p className="text-sm text-muted-foreground line-clamp-1">
                                {agent.role_crewai || "Pas de rôle défini"}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {agent.internal_agent_teams?.nom || (
                            <span className="text-muted-foreground">Non assigné</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {agent.agents_library?.nom_agent ? (
                            <Badge variant="outline">{agent.agents_library.nom_agent}</Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={agent.allow_delegation ? "default" : "secondary"}>
                            {agent.allow_delegation ? "Oui" : "Non"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={agent.actif ? "default" : "secondary"}>
                            {agent.actif ? "Actif" : "Inactif"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditAgent(agent)}
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => {
                                if (confirm("Supprimer cet agent ?")) {
                                  deleteAgentMutation.mutate(agent.id);
                                }
                              }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tasks Tab */}
        <TabsContent value="tasks" className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <Select value={selectedTeamId || ""} onValueChange={setSelectedTeamId}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Sélectionner une équipe" />
              </SelectTrigger>
              <SelectContent>
                {teams.map((team) => (
                  <SelectItem key={team.id} value={team.id}>
                    {team.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            {selectedTeamId && (
              <Button onClick={() => { resetTaskForm(); setShowTaskDialog(true); }}>
                <Plus className="w-4 h-4 mr-2" />
                Nouvelle tâche
              </Button>
            )}
          </div>

          {selectedTeamId ? (
            <Card>
              <CardHeader>
                <CardTitle>Tâches ({tasks.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {tasks.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <ListChecks className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Aucune tâche pour cette équipe</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ordre</TableHead>
                        <TableHead>Tâche</TableHead>
                        <TableHead>Agent assigné</TableHead>
                        <TableHead>Mode</TableHead>
                        <TableHead>Statut</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tasks.map((task, index) => (
                        <TableRow key={task.id}>
                          <TableCell>
                            <Badge variant="outline">{index + 1}</Badge>
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className="font-medium">{task.nom_task}</p>
                              <p className="text-sm text-muted-foreground line-clamp-1">
                                {task.description}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell>
                            {task.internal_agents?.nom_agent || (
                              <span className="text-muted-foreground">Auto</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Badge variant={task.async_execution ? "default" : "outline"}>
                                {task.async_execution ? "Async" : "Sync"}
                              </Badge>
                              {task.human_input && (
                                <Badge variant="destructive" className="gap-1">
                                  <Hand className="w-3 h-3" />
                                  Humain
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={task.actif ? "default" : "secondary"}>
                              {task.actif ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditTask(task)}
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive"
                                onClick={() => {
                                  if (confirm("Supprimer cette tâche ?")) {
                                    deleteTaskMutation.mutate(task.id);
                                  }
                                }}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <ListChecks className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Sélectionnez une équipe pour voir ses tâches</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Executions Tab */}
        <TabsContent value="executions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5" />
                Exécutions récentes
              </CardTitle>
              <CardDescription>
                Suivez les exécutions et répondez aux demandes de validation humaine
              </CardDescription>
            </CardHeader>
            <CardContent>
              {executions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Play className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucune exécution enregistrée</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Équipe</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Progression</TableHead>
                      <TableHead>Durée</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {executions.map((execution) => (
                      <TableRow key={execution.id}>
                        <TableCell>
                          <p className="font-medium">
                            {execution.internal_agent_teams?.nom || "Équipe inconnue"}
                          </p>
                        </TableCell>
                        <TableCell>{getStatusBadge(execution.status)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Progress
                              value={
                                execution.tasks_total > 0
                                  ? (execution.tasks_completed / execution.tasks_total) * 100
                                  : 0
                              }
                              className="w-20"
                            />
                            <span className="text-sm text-muted-foreground">
                              {execution.tasks_completed}/{execution.tasks_total}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {execution.execution_time_ms
                            ? `${(execution.execution_time_ms / 1000).toFixed(1)}s`
                            : "-"}
                        </TableCell>
                        <TableCell>
                          {format(new Date(execution.created_at), "dd/MM HH:mm", { locale: fr })}
                        </TableCell>
                        <TableCell className="text-right">
                          {execution.status === "awaiting_human" && (
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => respondHumanInputMutation.mutate({
                                  executionId: execution.id,
                                  response: "Approuvé",
                                  approved: true,
                                })}
                              >
                                <CheckCircle2 className="w-4 h-4 mr-1" />
                                Approuver
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => respondHumanInputMutation.mutate({
                                  executionId: execution.id,
                                  response: "Rejeté",
                                  approved: false,
                                })}
                              >
                                <XCircle className="w-4 h-4 mr-1" />
                                Rejeter
                              </Button>
                            </div>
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

        {/* KPI Tab */}
        <TabsContent value="kpi" className="space-y-4">
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Exécutions totales
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{executions.length}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Taux de succès
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-green-600">{successRate}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Validations humaines
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {kpiData.reduce((sum, k) => sum + (k.human_approvals_given || 0), 0)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Temps moyen
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {executions.length > 0
                    ? `${(
                        executions
                          .filter((e) => e.execution_time_ms)
                          .reduce((sum, e) => sum + (e.execution_time_ms || 0), 0) /
                        executions.filter((e) => e.execution_time_ms).length /
                        1000
                      ).toFixed(1)}s`
                    : "-"}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Historique des KPI</CardTitle>
              <CardDescription>
                Métriques quotidiennes des agents internes
              </CardDescription>
            </CardHeader>
            <CardContent>
              {kpiData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <BarChart3 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Pas encore de données KPI</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Exécutions</TableHead>
                      <TableHead>Succès</TableHead>
                      <TableHead>Échecs</TableHead>
                      <TableHead>Tâches</TableHead>
                      <TableHead>Validations humaines</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {kpiData.map((kpi) => (
                      <TableRow key={kpi.id}>
                        <TableCell>
                          {format(new Date(kpi.date), "dd/MM/yyyy", { locale: fr })}
                        </TableCell>
                        <TableCell>{kpi.executions_count}</TableCell>
                        <TableCell className="text-green-600">{kpi.executions_success}</TableCell>
                        <TableCell className="text-red-600">{kpi.executions_failed}</TableCell>
                        <TableCell>{kpi.tasks_completed}</TableCell>
                        <TableCell>
                          {kpi.human_approvals_given} / {kpi.tasks_requiring_human}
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

      {/* Team Dialog */}
      <Dialog open={showTeamDialog} onOpenChange={setShowTeamDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingTeam ? "Modifier l'équipe" : "Nouvelle équipe IA"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nom de l'équipe *</Label>
                <Input
                  value={teamForm.nom}
                  onChange={(e) => setTeamForm({ ...teamForm, nom: e.target.value })}
                  placeholder="Ex: Équipe Support"
                />
              </div>
              <div className="space-y-2">
                <Label>Process</Label>
                <Select
                  value={teamForm.process}
                  onValueChange={(v: "sequential" | "hierarchical") =>
                    setTeamForm({ ...teamForm, process: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sequential">Séquentiel</SelectItem>
                    <SelectItem value="hierarchical">Hiérarchique</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={teamForm.description}
                onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })}
                placeholder="Description de l'équipe"
              />
            </div>

            <div className="space-y-2">
              <Label>Objectif</Label>
              <Textarea
                value={teamForm.objectif}
                onChange={(e) => setTeamForm({ ...teamForm, objectif: e.target.value })}
                placeholder="Objectif principal de l'équipe"
              />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Endpoint Ollama</Label>
                <Input
                  value={teamForm.ollama_endpoint}
                  onChange={(e) => setTeamForm({ ...teamForm, ollama_endpoint: e.target.value })}
                  placeholder="http://localhost:11434"
                />
              </div>
              <div className="space-y-2">
                <Label>Modèle Ollama</Label>
                <Input
                  value={teamForm.ollama_model}
                  onChange={(e) => setTeamForm({ ...teamForm, ollama_model: e.target.value })}
                  placeholder="llama3.2"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6">
              <div className="flex items-center gap-2">
                <Switch
                  checked={teamForm.is_verbose}
                  onCheckedChange={(c) => setTeamForm({ ...teamForm, is_verbose: c })}
                />
                <Label>Mode verbose</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={teamForm.use_memory}
                  onCheckedChange={(c) => setTeamForm({ ...teamForm, use_memory: c })}
                />
                <Label>Mémoire</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={teamForm.actif}
                  onCheckedChange={(c) => setTeamForm({ ...teamForm, actif: c })}
                />
                <Label>Actif</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTeamDialog(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => saveTeamMutation.mutate({ ...teamForm, id: editingTeam?.id })}
              disabled={!teamForm.nom || saveTeamMutation.isPending}
            >
              {saveTeamMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingTeam ? "Mettre à jour" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Agent Dialog */}
      <Dialog open={showAgentDialog} onOpenChange={setShowAgentDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingAgent ? "Modifier l'agent" : "Nouvel agent IA"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label>Basé sur un agent de la bibliothèque</Label>
              <Select
                value={agentForm.library_agent_id}
                onValueChange={handleLibraryAgentSelect}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Optionnel - sélectionner un modèle" />
                </SelectTrigger>
                <SelectContent>
                  {libraryAgents.map((agent) => (
                    <SelectItem key={agent.id} value={agent.id}>
                      {agent.nom_agent}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nom de l'agent *</Label>
                <Input
                  value={agentForm.nom_agent}
                  onChange={(e) => setAgentForm({ ...agentForm, nom_agent: e.target.value })}
                  placeholder="Ex: Assistant Support"
                />
              </div>
              <div className="space-y-2">
                <Label>Équipe</Label>
                <Select
                  value={agentForm.team_id}
                  onValueChange={(v) => setAgentForm({ ...agentForm, team_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner une équipe" />
                  </SelectTrigger>
                  <SelectContent>
                    {teams.map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.nom}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Rôle CrewAI</Label>
              <Input
                value={agentForm.role_crewai}
                onChange={(e) => setAgentForm({ ...agentForm, role_crewai: e.target.value })}
                placeholder="Ex: Senior Support Agent"
              />
            </div>

            <div className="space-y-2">
              <Label>Objectif (Goal)</Label>
              <Textarea
                value={agentForm.goal_crewai}
                onChange={(e) => setAgentForm({ ...agentForm, goal_crewai: e.target.value })}
                placeholder="L'objectif principal de cet agent"
              />
            </div>

            <div className="space-y-2">
              <Label>Backstory</Label>
              <Textarea
                value={agentForm.backstory_crewai}
                onChange={(e) => setAgentForm({ ...agentForm, backstory_crewai: e.target.value })}
                placeholder="L'historique et le contexte de l'agent"
              />
            </div>

            <div className="space-y-2">
              <Label>Instructions spécifiques</Label>
              <Textarea
                value={agentForm.instructions}
                onChange={(e) => setAgentForm({ ...agentForm, instructions: e.target.value })}
                placeholder="Instructions supplémentaires pour l'agent"
              />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Max itérations</Label>
                <Input
                  type="number"
                  value={agentForm.max_iter}
                  onChange={(e) => setAgentForm({ ...agentForm, max_iter: parseInt(e.target.value) || 15 })}
                />
              </div>
              <div className="flex items-center gap-4 pt-6">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={agentForm.allow_delegation}
                    onCheckedChange={(c) => setAgentForm({ ...agentForm, allow_delegation: c })}
                  />
                  <Label>Délégation</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={agentForm.actif}
                    onCheckedChange={(c) => setAgentForm({ ...agentForm, actif: c })}
                  />
                  <Label>Actif</Label>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAgentDialog(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => saveAgentMutation.mutate({ ...agentForm, id: editingAgent?.id })}
              disabled={!agentForm.nom_agent || saveAgentMutation.isPending}
            >
              {saveAgentMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingAgent ? "Mettre à jour" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Task Dialog */}
      <Dialog open={showTaskDialog} onOpenChange={setShowTaskDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingTask ? "Modifier la tâche" : "Nouvelle tâche"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label>Nom de la tâche *</Label>
              <Input
                value={taskForm.nom_task}
                onChange={(e) => setTaskForm({ ...taskForm, nom_task: e.target.value })}
                placeholder="Ex: Analyser la demande client"
              />
            </div>

            <div className="space-y-2">
              <Label>Description *</Label>
              <Textarea
                value={taskForm.description}
                onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                placeholder="Description détaillée de la tâche"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>Résultat attendu</Label>
              <Textarea
                value={taskForm.expected_output}
                onChange={(e) => setTaskForm({ ...taskForm, expected_output: e.target.value })}
                placeholder="Le format ou contenu attendu en sortie"
              />
            </div>

            <div className="space-y-2">
              <Label>Agent assigné</Label>
              <Select
                value={taskForm.agent_id}
                onValueChange={(v) => setTaskForm({ ...taskForm, agent_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Auto (premier agent disponible)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Auto</SelectItem>
                  {teamAgents.map((agent) => (
                    <SelectItem key={agent.id} value={agent.id}>
                      {agent.nom_agent}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap gap-6">
              <div className="flex items-center gap-2">
                <Switch
                  checked={taskForm.async_execution}
                  onCheckedChange={(c) => setTaskForm({ ...taskForm, async_execution: c })}
                />
                <Label>Exécution asynchrone</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={taskForm.human_input}
                  onCheckedChange={(c) => setTaskForm({ ...taskForm, human_input: c })}
                />
                <div>
                  <Label className="flex items-center gap-2">
                    <Hand className="w-4 h-4 text-orange-500" />
                    Validation humaine requise
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    L'exécution sera pausée pour attendre une validation
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={taskForm.actif}
                  onCheckedChange={(c) => setTaskForm({ ...taskForm, actif: c })}
                />
                <Label>Active</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTaskDialog(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => {
                if (!selectedTeamId) {
                  toast.error("Sélectionnez une équipe d'abord");
                  return;
                }
                saveTaskMutation.mutate({
                  ...taskForm,
                  id: editingTask?.id,
                  team_id: selectedTeamId,
                });
              }}
              disabled={!taskForm.nom_task || !taskForm.description || saveTaskMutation.isPending}
            >
              {saveTaskMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingTask ? "Mettre à jour" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Agent Designer Dialog */}
      <AIAgentDesignerDialog
        open={showAIDesignerDialog}
        onOpenChange={setShowAIDesignerDialog}
        teams={teams.map(t => ({ id: t.id, nom: t.nom }))}
        onAgentCreated={async (agentDesign) => {
          try {
            // Create the agent
            const { data: newAgent, error: agentError } = await supabase
              .from("internal_agents")
              .insert({
                nom_agent: agentDesign.nom_agent,
                role_crewai: agentDesign.role_crewai,
                goal_crewai: agentDesign.goal_crewai,
                backstory_crewai: agentDesign.backstory_crewai,
                instructions: agentDesign.instructions,
                allow_delegation: agentDesign.allow_delegation,
                actif: true,
                ordre: agents.length,
              })
              .select()
              .single();

            if (agentError) throw agentError;

            // Create tasks if any (need a team first)
            if (agentDesign.tasks.length > 0 && teams.length > 0) {
              const defaultTeamId = teams[0].id;
              const tasksToInsert = agentDesign.tasks.map((task, index) => ({
                team_id: defaultTeamId,
                agent_id: newAgent.id,
                nom_task: task.nom_task,
                description: task.description,
                expected_output: task.expected_output,
                human_input: task.human_input,
                async_execution: false,
                actif: true,
                ordre: index,
              }));

              const { error: tasksError } = await supabase
                .from("internal_tasks")
                .insert(tasksToInsert);

              if (tasksError) {
                console.error("Error creating tasks:", tasksError);
                toast.error("Agent créé mais erreur lors de la création des tâches");
              } else {
                toast.success(`Agent "${agentDesign.nom_agent}" créé avec ${agentDesign.tasks.length} tâche(s)`);
              }
            } else {
              toast.success(`Agent "${agentDesign.nom_agent}" créé`);
            }

            queryClient.invalidateQueries({ queryKey: ["internal-agents"] });
            queryClient.invalidateQueries({ queryKey: ["internal-tasks"] });
          } catch (error) {
            console.error("Error creating agent:", error);
            toast.error("Erreur lors de la création de l'agent");
          }
        }}
      />

      {/* AI Team Designer Dialog */}
      <AITeamDesignerDialog
        open={showAITeamDesignerDialog}
        onOpenChange={setShowAITeamDesignerDialog}
        onTeamCreated={async (teamDesign) => {
          try {
            // Create the team
            const { data: newTeam, error: teamError } = await supabase
              .from("internal_agent_teams")
              .insert({
                nom: teamDesign.nom,
                description: teamDesign.description,
                objectif: teamDesign.objectif,
                process: teamDesign.process,
                is_verbose: false,
                use_memory: teamDesign.use_memory,
                actif: true,
              })
              .select()
              .single();

            if (teamError) throw teamError;

            // Create agents for this team
            const agentsToInsert = teamDesign.agents.map((agent, index) => ({
              team_id: newTeam.id,
              nom_agent: agent.nom_agent,
              role_crewai: agent.role_crewai,
              goal_crewai: agent.goal_crewai,
              backstory_crewai: agent.backstory_crewai,
              allow_delegation: agent.allow_delegation,
              actif: true,
              ordre: index,
            }));

            const { data: createdAgents, error: agentsError } = await supabase
              .from("internal_agents")
              .insert(agentsToInsert)
              .select();

            if (agentsError) {
              console.error("Error creating agents:", agentsError);
              toast.error("Équipe créée mais erreur lors de la création des agents");
            } else if (createdAgents) {
              // Create tasks for each agent
              const allTasks: Array<{
                team_id: string;
                agent_id: string;
                nom_task: string;
                description: string;
                expected_output: string;
                human_input: boolean;
                async_execution: boolean;
                actif: boolean;
                ordre: number;
              }> = [];

              teamDesign.agents.forEach((agentDesign, agentIndex) => {
                const createdAgent = createdAgents[agentIndex];
                if (createdAgent && agentDesign.tasks) {
                  agentDesign.tasks.forEach((task, taskIndex) => {
                    allTasks.push({
                      team_id: newTeam.id,
                      agent_id: createdAgent.id,
                      nom_task: task.nom_task,
                      description: task.description,
                      expected_output: task.expected_output || "",
                      human_input: task.human_input,
                      async_execution: false,
                      actif: true,
                      ordre: taskIndex,
                    });
                  });
                }
              });

              if (allTasks.length > 0) {
                const { error: tasksError } = await supabase
                  .from("internal_tasks")
                  .insert(allTasks);

                if (tasksError) {
                  console.error("Error creating tasks:", tasksError);
                  toast.error("Équipe et agents créés mais erreur lors de la création des tâches");
                } else {
                  const humanTasks = allTasks.filter(t => t.human_input).length;
                  toast.success(
                    `Équipe "${teamDesign.nom}" créée avec ${createdAgents.length} agent(s) et ${allTasks.length} tâche(s)${humanTasks > 0 ? ` (${humanTasks} avec validation humaine)` : ""}`
                  );
                }
              } else {
                toast.success(`Équipe "${teamDesign.nom}" créée avec ${createdAgents.length} agent(s)`);
              }
            }

            queryClient.invalidateQueries({ queryKey: ["internal-teams"] });
            queryClient.invalidateQueries({ queryKey: ["internal-agents"] });
            queryClient.invalidateQueries({ queryKey: ["internal-tasks"] });
          } catch (error) {
            console.error("Error creating team:", error);
            toast.error("Erreur lors de la création de l'équipe");
          }
        }}
      />
    </div>
  );
}
