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
  Sparkles,
  Search,
  Building,
  Globe,
  Copy,
  Library,
  MessageSquare,
  BarChart,
} from "lucide-react";

// Types
interface LibraryAgent {
  id: string;
  nom_agent: string;
  description: string | null;
  categorie: string | null;
  mission: string | null;
  instructions: string | null;
  limites: string | null;
  sources_donnees: string | null;
  role_crewai: string | null;
  goal_crewai: string | null;
  backstory_crewai: string | null;
  tools_crewai: any;
  allow_delegation: boolean;
  max_iter: number;
  max_rpm: number | null;
  config_crewai: any;
  version: string;
  est_public: boolean;
  usage_type: "internal" | "client" | "both";
  icon_name: string;
  created_at: string;
  updated_at: string;
}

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
  created_at: string;
}

interface AgentTask {
  nom_task: string;
  description: string;
  expected_output: string;
  human_input: boolean;
}

interface AgentDesign {
  nom_agent: string;
  role_crewai: string;
  goal_crewai: string;
  backstory_crewai: string;
  instructions: string;
  allow_delegation: boolean;
  tasks: AgentTask[];
}

interface TeamDesign {
  nom: string;
  description: string;
  objectif: string;
  process: "sequential" | "hierarchical";
  use_memory: boolean;
  usage_type?: "interne" | "externe" | "mixte";
  agents: {
    nom_agent: string;
    prenom?: string;
    role_crewai: string;
    goal_crewai: string;
    backstory_crewai: string;
    instructions: string;
    allow_delegation: boolean;
    tasks: AgentTask[];
  }[];
}

const AGENT_CATEGORIES = [
  { value: "assistant", label: "Assistant", icon: MessageSquare },
  { value: "analyste", label: "Analyste", icon: BarChart },
  { value: "commercial", label: "Commercial", icon: Users },
  { value: "support", label: "Support Client", icon: MessageSquare },
  { value: "rh", label: "Ressources Humaines", icon: Users },
  { value: "finance", label: "Finance", icon: BarChart },
  { value: "marketing", label: "Marketing", icon: Sparkles },
  { value: "technique", label: "Technique", icon: Bot },
  { value: "autre", label: "Autre", icon: Bot },
];

const DEFAULT_AGENT_FORM = {
  nom_agent: "",
  description: "",
  categorie: "assistant",
  mission: "",
  instructions: "",
  limites: "",
  sources_donnees: "",
  role_crewai: "",
  goal_crewai: "",
  backstory_crewai: "",
  tools_crewai: [],
  allow_delegation: false,
  max_iter: 15,
  max_rpm: null as number | null,
  config_crewai: {},
  version: "1.0",
  est_public: true,
  usage_type: "both" as "internal" | "client" | "both",
  icon_name: "Bot",
};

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

export default function AdminAIStudio() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("agents");
  const [searchTerm, setSearchTerm] = useState("");
  const [usageFilter, setUsageFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  
  // Dialog states
  const [showAgentDialog, setShowAgentDialog] = useState(false);
  const [showTeamDialog, setShowTeamDialog] = useState(false);
  const [showAIAgentDesigner, setShowAIAgentDesigner] = useState(false);
  const [showAITeamDesigner, setShowAITeamDesigner] = useState(false);
  
  // Editing states
  const [editingAgent, setEditingAgent] = useState<LibraryAgent | null>(null);
  const [editingTeam, setEditingTeam] = useState<InternalTeam | null>(null);
  
  // Form states
  const [agentForm, setAgentForm] = useState(DEFAULT_AGENT_FORM);
  const [teamForm, setTeamForm] = useState(DEFAULT_TEAM_FORM);

  // ==================== QUERIES ====================

  // Fetch library agents
  const { data: agents = [], isLoading: agentsLoading } = useQuery({
    queryKey: ["ai-studio-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents_library")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as LibraryAgent[];
    },
  });

  // Fetch internal teams
  const { data: teams = [], isLoading: teamsLoading } = useQuery({
    queryKey: ["ai-studio-teams"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("internal_agent_teams")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as InternalTeam[];
    },
  });

  // ==================== MUTATIONS ====================

  // Save agent
  const saveAgentMutation = useMutation({
    mutationFn: async (data: typeof agentForm & { id?: string }) => {
      if (data.id) {
        const { error } = await supabase
          .from("agents_library")
          .update({ ...data, updated_at: new Date().toISOString() })
          .eq("id", data.id);
        if (error) throw error;
      } else {
        const { id, ...insertData } = data as any;
        const { error } = await supabase.from("agents_library").insert(insertData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-studio-agents"] });
      setShowAgentDialog(false);
      resetAgentForm();
      toast.success(editingAgent ? "Agent mis à jour" : "Agent créé");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Delete agent
  const deleteAgentMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agents_library").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-studio-agents"] });
      toast.success("Agent supprimé");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Duplicate agent
  const duplicateAgentMutation = useMutation({
    mutationFn: async (agent: LibraryAgent) => {
      const { id, created_at, updated_at, ...rest } = agent;
      const { error } = await supabase.from("agents_library").insert({
        ...rest,
        nom_agent: `${agent.nom_agent} (copie)`,
        version: "1.0",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-studio-agents"] });
      toast.success("Agent dupliqué");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Save team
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
      queryClient.invalidateQueries({ queryKey: ["ai-studio-teams"] });
      setShowTeamDialog(false);
      resetTeamForm();
      toast.success(editingTeam ? "Équipe mise à jour" : "Équipe créée");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Delete team
  const deleteTeamMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("internal_agent_teams").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-studio-teams"] });
      toast.success("Équipe supprimée");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // ==================== HELPERS ====================

  const resetAgentForm = () => {
    setAgentForm(DEFAULT_AGENT_FORM);
    setEditingAgent(null);
  };

  const resetTeamForm = () => {
    setTeamForm(DEFAULT_TEAM_FORM);
    setEditingTeam(null);
  };

  const openEditAgent = (agent: LibraryAgent) => {
    setEditingAgent(agent);
    setAgentForm({
      nom_agent: agent.nom_agent,
      description: agent.description || "",
      categorie: agent.categorie || "assistant",
      mission: agent.mission || "",
      instructions: agent.instructions || "",
      limites: agent.limites || "",
      sources_donnees: agent.sources_donnees || "",
      role_crewai: agent.role_crewai || "",
      goal_crewai: agent.goal_crewai || "",
      backstory_crewai: agent.backstory_crewai || "",
      tools_crewai: agent.tools_crewai || [],
      allow_delegation: agent.allow_delegation,
      max_iter: agent.max_iter,
      max_rpm: agent.max_rpm,
      config_crewai: agent.config_crewai || {},
      version: agent.version,
      est_public: agent.est_public,
      usage_type: agent.usage_type || "both",
      icon_name: agent.icon_name,
    });
    setShowAgentDialog(true);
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

  const handleAIAgentCreated = async (agentDesign: AgentDesign) => {
    const newAgent = {
      ...DEFAULT_AGENT_FORM,
      nom_agent: agentDesign.nom_agent,
      role_crewai: agentDesign.role_crewai,
      goal_crewai: agentDesign.goal_crewai,
      backstory_crewai: agentDesign.backstory_crewai,
      instructions: agentDesign.instructions,
      allow_delegation: agentDesign.allow_delegation,
    };
    
    saveAgentMutation.mutate(newAgent);
    toast.success("Agent créé via l'IA !");
  };

  const handleAITeamCreated = async (teamDesign: TeamDesign) => {
    try {
      // Map usage_type to crews_crewai format
      const usageTypeMap: Record<string, string> = {
        interne: "interne",
        externe: "externe",
        mixte: "mixte"
      };
      const crewUsageType = usageTypeMap[teamDesign.usage_type || "interne"] || "interne";

      // 1. Create team in internal_agent_teams (AI Studio)
      const { data: internalTeamData, error: internalTeamError } = await supabase
        .from("internal_agent_teams")
        .insert({
          nom: teamDesign.nom,
          description: teamDesign.description,
          objectif: teamDesign.objectif,
          process: teamDesign.process,
          use_memory: teamDesign.use_memory,
          actif: true,
        })
        .select()
        .single();

      if (internalTeamError) throw internalTeamError;

      // 2. We need a client_id for crews_crewai - get the first client
      const { data: clientData } = await supabase
        .from("clients")
        .select("id")
        .limit(1)
        .single();

      if (!clientData) {
        throw new Error("Aucun client trouvé pour créer l'équipe CrewAI");
      }

      // 3. Create team in crews_crewai (CrewAI) with link to internal
      const { data: crewAiTeamData, error: crewAiTeamError } = await supabase
        .from("crews_crewai")
        .insert({
          nom_crew: teamDesign.nom,
          description: teamDesign.description,
          process: teamDesign.process,
          use_memory: teamDesign.use_memory,
          usage_type: crewUsageType,
          actif: true,
          client_id: clientData.id,
          internal_team_id: internalTeamData.id,
        })
        .select()
        .single();

      if (crewAiTeamError) throw crewAiTeamError;

      // 4. Create agents in both systems and link them
      for (let i = 0; i < teamDesign.agents.length; i++) {
        const agent = teamDesign.agents[i];
        
        // Create in internal_agents
        const { data: internalAgentData, error: internalAgentError } = await supabase
          .from("internal_agents")
          .insert({
            team_id: internalTeamData.id,
            nom_agent: agent.nom_agent,
            role_crewai: agent.role_crewai,
            goal_crewai: agent.goal_crewai,
            backstory_crewai: agent.backstory_crewai,
            instructions: agent.instructions,
            allow_delegation: agent.allow_delegation,
            ordre: i,
            actif: true,
          })
          .select()
          .single();

        if (internalAgentError) throw internalAgentError;

        // Create in agents_ia with link to internal
        const { data: crewAgentData, error: crewAgentError } = await supabase
          .from("agents_ia")
          .insert({
            nom_agent: agent.nom_agent,
            prenom: agent.prenom || null,
            role_crewai: agent.role_crewai,
            goal_crewai: agent.goal_crewai,
            backstory_crewai: agent.backstory_crewai,
            instructions: agent.instructions,
            allow_delegation: agent.allow_delegation,
            projet_id: (await supabase.from("projets").select("id").limit(1).single()).data?.id || null,
            actif: true,
            internal_agent_id: internalAgentData.id,
          })
          .select()
          .single();

        if (crewAgentError) throw crewAgentError;

        // Link agent to CrewAI team via crew_agents
        const { error: linkError } = await supabase
          .from("crew_agents")
          .insert({
            crew_id: crewAiTeamData.id,
            agent_id: crewAgentData.id,
            ordre: i,
          });

        if (linkError) throw linkError;

        // Create tasks in internal_tasks
        for (let j = 0; j < agent.tasks.length; j++) {
          const task = agent.tasks[j];
          const { error: internalTaskError } = await supabase
            .from("internal_tasks")
            .insert({
              team_id: internalTeamData.id,
              agent_id: internalAgentData.id,
              nom_task: task.nom_task,
              description: task.description,
              expected_output: task.expected_output,
              human_input: task.human_input,
              ordre: j,
              actif: true,
            });

          if (internalTaskError) throw internalTaskError;

          // Also create in tasks_crewai
          const { error: crewTaskError } = await supabase
            .from("tasks_crewai")
            .insert({
              crew_id: crewAiTeamData.id,
              agent_id: crewAgentData.id,
              nom_task: task.nom_task,
              description: task.description,
              expected_output: task.expected_output,
              human_input: task.human_input,
              async_execution: false,
              ordre: j,
            });

          if (crewTaskError) throw crewTaskError;
        }
      }

      queryClient.invalidateQueries({ queryKey: ["ai-studio-teams"] });
      queryClient.invalidateQueries({ queryKey: ["admin-crews"] });
      toast.success("Équipe créée via l'IA et synchronisée avec CrewAI !");
    } catch (error) {
      console.error("Error creating team:", error);
      toast.error("Erreur lors de la création de l'équipe");
    }
  };

  // Filtered data
  const filteredAgents = agents.filter((agent) => {
    const matchesSearch =
      agent.nom_agent.toLowerCase().includes(searchTerm.toLowerCase()) ||
      agent.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === "all" || agent.categorie === categoryFilter;
    const matchesUsage = usageFilter === "all" || agent.usage_type === usageFilter;
    return matchesSearch && matchesCategory && matchesUsage;
  });

  const filteredTeams = teams.filter((team) =>
    team.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
    team.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getUsageBadge = (usage_type: string | null) => {
    switch (usage_type) {
      case "internal":
        return (
          <Badge variant="outline" className="gap-1 bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800">
            <Building className="w-3 h-3" />
            Interne
          </Badge>
        );
      case "client":
        return (
          <Badge variant="outline" className="gap-1 bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800">
            <Users className="w-3 h-3" />
            Clients
          </Badge>
        );
      case "both":
      default:
        return (
          <Badge variant="default" className="gap-1">
            <Globe className="w-3 h-3" />
            Tous
          </Badge>
        );
    }
  };

  const getCategoryBadge = (categorie: string | null) => {
    const cat = AGENT_CATEGORIES.find((c) => c.value === categorie);
    return (
      <Badge variant="outline" className="gap-1">
        {cat?.icon && <cat.icon className="w-3 h-3" />}
        {cat?.label || categorie || "Non défini"}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-primary" />
            AI Studio
          </h1>
          <p className="text-muted-foreground">
            Créez et gérez vos agents et équipes IA (internes et clients)
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowAIAgentDesigner(true)}>
            <Sparkles className="w-4 h-4 mr-2" />
            Créer Agent avec IA
          </Button>
          <Button variant="outline" onClick={() => setShowAITeamDesigner(true)}>
            <Sparkles className="w-4 h-4 mr-2" />
            Créer Équipe avec IA
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Total agents</span>
            </div>
            <p className="text-2xl font-bold">{agents.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Building className="w-4 h-4 text-purple-500" />
              <span className="text-sm text-muted-foreground">Internes</span>
            </div>
            <p className="text-2xl font-bold">
              {agents.filter((a) => a.usage_type === "internal" || a.usage_type === "both").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-500" />
              <span className="text-sm text-muted-foreground">Clients</span>
            </div>
            <p className="text-2xl font-bold">
              {agents.filter((a) => a.usage_type === "client" || a.usage_type === "both").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-green-500" />
              <span className="text-sm text-muted-foreground">Partagés</span>
            </div>
            <p className="text-2xl font-bold">
              {agents.filter((a) => a.usage_type === "both").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-orange-500" />
              <span className="text-sm text-muted-foreground">Équipes</span>
            </div>
            <p className="text-2xl font-bold">{teams.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="agents" className="gap-2">
            <Bot className="w-4 h-4" />
            Agents ({agents.length})
          </TabsTrigger>
          <TabsTrigger value="teams" className="gap-2">
            <Users className="w-4 h-4" />
            Équipes ({teams.length})
          </TabsTrigger>
        </TabsList>

        {/* Agents Tab */}
        <TabsContent value="agents" className="space-y-4">
          {/* Filters */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Rechercher un agent..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="Catégorie" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes catégories</SelectItem>
                    {AGENT_CATEGORIES.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={usageFilter} onValueChange={setUsageFilter}>
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="Usage" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous usages</SelectItem>
                    <SelectItem value="internal">Interne uniquement</SelectItem>
                    <SelectItem value="client">Clients uniquement</SelectItem>
                    <SelectItem value="both">Interne + Clients</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={() => { resetAgentForm(); setShowAgentDialog(true); }}>
                  <Plus className="w-4 h-4 mr-2" />
                  Nouvel agent
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Agents Table */}
          <Card>
            <CardHeader>
              <CardTitle>Agents disponibles ({filteredAgents.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {agentsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : filteredAgents.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Library className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucun agent trouvé</p>
                  <Button variant="outline" className="mt-4" onClick={() => setShowAIAgentDesigner(true)}>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Créer avec l'IA
                  </Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Agent</TableHead>
                      <TableHead>Catégorie</TableHead>
                      <TableHead>Usage</TableHead>
                      <TableHead>Version</TableHead>
                      <TableHead>Créé le</TableHead>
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
                                {agent.description || agent.mission || "Pas de description"}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{getCategoryBadge(agent.categorie)}</TableCell>
                        <TableCell>{getUsageBadge(agent.usage_type)}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">v{agent.version}</Badge>
                        </TableCell>
                        <TableCell>
                          {format(new Date(agent.created_at), "dd/MM/yyyy", { locale: fr })}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => openEditAgent(agent)} title="Modifier">
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => duplicateAgentMutation.mutate(agent)} title="Dupliquer">
                              <Copy className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                if (confirm("Supprimer cet agent ?")) deleteAgentMutation.mutate(agent.id);
                              }}
                              title="Supprimer"
                              className="text-destructive hover:text-destructive"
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

        {/* Teams Tab */}
        <TabsContent value="teams" className="space-y-4">
          <Card>
            <CardContent className="pt-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Rechercher une équipe..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Button onClick={() => { resetTeamForm(); setShowTeamDialog(true); }}>
                  <Plus className="w-4 h-4 mr-2" />
                  Nouvelle équipe
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Équipes IA ({filteredTeams.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {teamsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : filteredTeams.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucune équipe trouvée</p>
                  <Button variant="outline" className="mt-4" onClick={() => setShowAITeamDesigner(true)}>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Créer avec l'IA
                  </Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Équipe</TableHead>
                      <TableHead>Objectif</TableHead>
                      <TableHead>Process</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Créée le</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTeams.map((team) => (
                      <TableRow key={team.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-950 flex items-center justify-center">
                              <Users className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                            </div>
                            <div>
                              <p className="font-medium">{team.nom}</p>
                              <p className="text-sm text-muted-foreground line-clamp-1">
                                {team.description || "Pas de description"}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm line-clamp-2">{team.objectif || "-"}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {team.process === "sequential" ? "Séquentiel" : "Hiérarchique"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={team.actif ? "default" : "secondary"}>
                            {team.actif ? "Actif" : "Inactif"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {format(new Date(team.created_at), "dd/MM/yyyy", { locale: fr })}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => openEditTeam(team)} title="Modifier">
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                if (confirm("Supprimer cette équipe ?")) deleteTeamMutation.mutate(team.id);
                              }}
                              title="Supprimer"
                              className="text-destructive hover:text-destructive"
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
      </Tabs>

      {/* Agent Dialog */}
      <Dialog open={showAgentDialog} onOpenChange={(open) => { setShowAgentDialog(open); if (!open) resetAgentForm(); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingAgent ? "Modifier l'agent" : "Nouvel agent"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nom de l'agent *</Label>
                <Input
                  value={agentForm.nom_agent}
                  onChange={(e) => setAgentForm({ ...agentForm, nom_agent: e.target.value })}
                  placeholder="Ex: Assistant Commercial"
                />
              </div>
              <div className="space-y-2">
                <Label>Usage *</Label>
                <Select value={agentForm.usage_type} onValueChange={(v: "internal" | "client" | "both") => setAgentForm({ ...agentForm, usage_type: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="internal">Interne uniquement</SelectItem>
                    <SelectItem value="client">Clients uniquement</SelectItem>
                    <SelectItem value="both">Interne + Clients</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Catégorie</Label>
                <Select value={agentForm.categorie} onValueChange={(v) => setAgentForm({ ...agentForm, categorie: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AGENT_CATEGORIES.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Version</Label>
                <Input
                  value={agentForm.version}
                  onChange={(e) => setAgentForm({ ...agentForm, version: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={agentForm.description}
                onChange={(e) => setAgentForm({ ...agentForm, description: e.target.value })}
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>Rôle CrewAI</Label>
              <Input
                value={agentForm.role_crewai}
                onChange={(e) => setAgentForm({ ...agentForm, role_crewai: e.target.value })}
                placeholder="Ex: Senior Data Analyst"
              />
            </div>
            <div className="space-y-2">
              <Label>Objectif CrewAI</Label>
              <Textarea
                value={agentForm.goal_crewai}
                onChange={(e) => setAgentForm({ ...agentForm, goal_crewai: e.target.value })}
                rows={2}
                placeholder="L'objectif principal de l'agent"
              />
            </div>
            <div className="space-y-2">
              <Label>Backstory CrewAI</Label>
              <Textarea
                value={agentForm.backstory_crewai}
                onChange={(e) => setAgentForm({ ...agentForm, backstory_crewai: e.target.value })}
                rows={3}
                placeholder="Le contexte et l'histoire de l'agent"
              />
            </div>
            <div className="space-y-2">
              <Label>Instructions</Label>
              <Textarea
                value={agentForm.instructions}
                onChange={(e) => setAgentForm({ ...agentForm, instructions: e.target.value })}
                rows={3}
              />
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Switch
                  checked={agentForm.allow_delegation}
                  onCheckedChange={(checked) => setAgentForm({ ...agentForm, allow_delegation: checked })}
                />
                <Label>Autoriser délégation</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={agentForm.est_public}
                  onCheckedChange={(checked) => setAgentForm({ ...agentForm, est_public: checked })}
                />
                <Label>Public</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAgentDialog(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => saveAgentMutation.mutate(editingAgent ? { ...agentForm, id: editingAgent.id } : agentForm)}
              disabled={!agentForm.nom_agent.trim() || saveAgentMutation.isPending}
            >
              {saveAgentMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingAgent ? "Mettre à jour" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Team Dialog */}
      <Dialog open={showTeamDialog} onOpenChange={(open) => { setShowTeamDialog(open); if (!open) resetTeamForm(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingTeam ? "Modifier l'équipe" : "Nouvelle équipe"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nom de l'équipe *</Label>
              <Input
                value={teamForm.nom}
                onChange={(e) => setTeamForm({ ...teamForm, nom: e.target.value })}
                placeholder="Ex: Équipe Marketing"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={teamForm.description}
                onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })}
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>Objectif</Label>
              <Textarea
                value={teamForm.objectif}
                onChange={(e) => setTeamForm({ ...teamForm, objectif: e.target.value })}
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Process</Label>
                <Select value={teamForm.process} onValueChange={(v: "sequential" | "hierarchical") => setTeamForm({ ...teamForm, process: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sequential">Séquentiel</SelectItem>
                    <SelectItem value="hierarchical">Hiérarchique</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Modèle Ollama</Label>
                <Input
                  value={teamForm.ollama_model}
                  onChange={(e) => setTeamForm({ ...teamForm, ollama_model: e.target.value })}
                />
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch
                  checked={teamForm.use_memory}
                  onCheckedChange={(checked) => setTeamForm({ ...teamForm, use_memory: checked })}
                />
                <Label>Utiliser mémoire</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={teamForm.is_verbose}
                  onCheckedChange={(checked) => setTeamForm({ ...teamForm, is_verbose: checked })}
                />
                <Label>Mode verbose</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={teamForm.actif}
                  onCheckedChange={(checked) => setTeamForm({ ...teamForm, actif: checked })}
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
              onClick={() => saveTeamMutation.mutate(editingTeam ? { ...teamForm, id: editingTeam.id } : teamForm)}
              disabled={!teamForm.nom.trim() || saveTeamMutation.isPending}
            >
              {saveTeamMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingTeam ? "Mettre à jour" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Agent Designer Dialog */}
      <AIAgentDesignerDialog
        open={showAIAgentDesigner}
        onOpenChange={setShowAIAgentDesigner}
        onAgentCreated={handleAIAgentCreated}
        teams={teams.map(t => ({ id: t.id, nom: t.nom }))}
      />

      {/* AI Team Designer Dialog */}
      <AITeamDesignerDialog
        open={showAITeamDesigner}
        onOpenChange={setShowAITeamDesigner}
        onTeamCreated={handleAITeamCreated}
      />
    </div>
  );
}
