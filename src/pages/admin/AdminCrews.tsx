import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Pencil, Trash2, Users, ListChecks, Play, Search, GripVertical, Building2, Globe, Shuffle, Eye } from "lucide-react";
import { toast } from "sonner";
import { CrewDetailDialog } from "@/components/admin/CrewDetailDialog";

interface Crew {
  id: string;
  client_id: string;
  nom_crew: string;
  description: string | null;
  process: "sequential" | "hierarchical";
  is_verbose: boolean;
  use_memory: boolean;
  usage_type: "interne" | "externe" | "mixte" | null;
  config: Record<string, unknown>;
  actif: boolean;
  created_at: string;
  clients?: { nom_entreprise: string };
}

interface Task {
  id: string;
  crew_id: string;
  agent_id: string | null;
  nom_task: string;
  description: string;
  expected_output: string | null;
  context_task_ids: string[];
  ordre: number;
  async_execution: boolean;
  human_input: boolean;
}

interface CrewAgent {
  id: string;
  crew_id: string;
  agent_id: string;
  ordre: number;
  agents_ia?: { id: string; nom_agent: string };
}

export default function AdminCrews() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [isCrewDialogOpen, setIsCrewDialogOpen] = useState(false);
  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);
  const [editingCrew, setEditingCrew] = useState<Crew | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [selectedCrewId, setSelectedCrewId] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [crewDetailOpen, setCrewDetailOpen] = useState(false);
  const [viewingCrew, setViewingCrew] = useState<Crew | null>(null);

  // Form state for crew
  const [crewForm, setCrewForm] = useState({
    nom_crew: "",
    description: "",
    process: "sequential" as "sequential" | "hierarchical",
    is_verbose: false,
    use_memory: false,
    usage_type: "interne" as "interne" | "externe" | "mixte",
    client_id: "",
    actif: true,
  });

  // Form state for task
  const [taskForm, setTaskForm] = useState({
    nom_task: "",
    description: "",
    expected_output: "",
    agent_id: "",
    async_execution: false,
    human_input: false,
  });

  // Fetch crews
  const { data: crews = [], isLoading: crewsLoading } = useQuery({
    queryKey: ["crews-crewai"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crews_crewai")
        .select("*, clients(nom_entreprise)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Crew[];
    },
  });

  // Fetch clients
  const { data: clients = [] } = useQuery({
    queryKey: ["clients-for-crews"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, nom_entreprise")
        .order("nom_entreprise");
      if (error) throw error;
      return data;
    },
  });

  // Fetch agents for selected client
  const { data: clientAgents = [] } = useQuery({
    queryKey: ["agents-for-client", selectedClientId],
    queryFn: async () => {
      if (!selectedClientId) return [];
      const { data, error } = await supabase
        .from("agents_ia")
        .select("id, nom_agent, projet_id, projets!inner(client_id)")
        .eq("projets.client_id", selectedClientId)
        .eq("actif", true);
      if (error) throw error;
      return data;
    },
    enabled: !!selectedClientId,
  });

  // Fetch crew agents
  const { data: crewAgents = [] } = useQuery({
    queryKey: ["crew-agents", selectedCrewId],
    queryFn: async () => {
      if (!selectedCrewId) return [];
      const { data, error } = await supabase
        .from("crew_agents")
        .select("*, agents_ia(id, nom_agent)")
        .eq("crew_id", selectedCrewId)
        .order("ordre");
      if (error) throw error;
      return data as CrewAgent[];
    },
    enabled: !!selectedCrewId,
  });

  // Fetch tasks for selected crew
  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks-crewai", selectedCrewId],
    queryFn: async () => {
      if (!selectedCrewId) return [];
      const { data, error } = await supabase
        .from("tasks_crewai")
        .select("*")
        .eq("crew_id", selectedCrewId)
        .order("ordre");
      if (error) throw error;
      return data as Task[];
    },
    enabled: !!selectedCrewId,
  });

  // Mutations
  const saveCrewMutation = useMutation({
    mutationFn: async (data: typeof crewForm & { id?: string }) => {
      if (data.id) {
        const { error } = await supabase
          .from("crews_crewai")
          .update({
            nom_crew: data.nom_crew,
            description: data.description || null,
            process: data.process,
            is_verbose: data.is_verbose,
            use_memory: data.use_memory,
            usage_type: data.usage_type,
            actif: data.actif,
          })
          .eq("id", data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("crews_crewai").insert({
          nom_crew: data.nom_crew,
          description: data.description || null,
          process: data.process,
          is_verbose: data.is_verbose,
          use_memory: data.use_memory,
          usage_type: data.usage_type,
          client_id: data.client_id,
          actif: data.actif,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crews-crewai"] });
      setIsCrewDialogOpen(false);
      resetCrewForm();
      toast.success(editingCrew ? "Crew mis à jour" : "Crew créé");
    },
    onError: (error) => {
      toast.error("Erreur: " + error.message);
    },
  });

  const deleteCrewMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("crews_crewai").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crews-crewai"] });
      toast.success("Crew supprimé");
    },
    onError: (error) => {
      toast.error("Erreur: " + error.message);
    },
  });

  const saveTaskMutation = useMutation({
    mutationFn: async (data: typeof taskForm & { id?: string; crew_id: string; ordre: number }) => {
      if (data.id) {
        const { error } = await supabase
          .from("tasks_crewai")
          .update({
            nom_task: data.nom_task,
            description: data.description,
            expected_output: data.expected_output || null,
            agent_id: data.agent_id || null,
            async_execution: data.async_execution,
            human_input: data.human_input,
          })
          .eq("id", data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("tasks_crewai").insert({
          crew_id: data.crew_id,
          nom_task: data.nom_task,
          description: data.description,
          expected_output: data.expected_output || null,
          agent_id: data.agent_id || null,
          async_execution: data.async_execution,
          human_input: data.human_input,
          ordre: data.ordre,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks-crewai", selectedCrewId] });
      setIsTaskDialogOpen(false);
      resetTaskForm();
      toast.success(editingTask ? "Tâche mise à jour" : "Tâche créée");
    },
    onError: (error) => {
      toast.error("Erreur: " + error.message);
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tasks_crewai").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks-crewai", selectedCrewId] });
      toast.success("Tâche supprimée");
    },
    onError: (error) => {
      toast.error("Erreur: " + error.message);
    },
  });

  const addAgentToCrewMutation = useMutation({
    mutationFn: async ({ agentId, crewId }: { agentId: string; crewId: string }) => {
      const maxOrdre = crewAgents.length > 0 ? Math.max(...crewAgents.map((ca) => ca.ordre)) + 1 : 0;
      const { error } = await supabase.from("crew_agents").insert({
        crew_id: crewId,
        agent_id: agentId,
        ordre: maxOrdre,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crew-agents", selectedCrewId] });
      toast.success("Agent ajouté au crew");
    },
    onError: (error) => {
      toast.error("Erreur: " + error.message);
    },
  });

  const removeAgentFromCrewMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("crew_agents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crew-agents", selectedCrewId] });
      toast.success("Agent retiré du crew");
    },
    onError: (error) => {
      toast.error("Erreur: " + error.message);
    },
  });

  const resetCrewForm = () => {
    setCrewForm({
      nom_crew: "",
      description: "",
      process: "sequential",
      is_verbose: false,
      use_memory: false,
      usage_type: "interne",
      client_id: "",
      actif: true,
    });
    setEditingCrew(null);
    setSelectedClientId("");
  };

  const resetTaskForm = () => {
    setTaskForm({
      nom_task: "",
      description: "",
      expected_output: "",
      agent_id: "",
      async_execution: false,
      human_input: false,
    });
    setEditingTask(null);
  };

  const openEditCrew = (crew: Crew) => {
    setEditingCrew(crew);
    setCrewForm({
      nom_crew: crew.nom_crew,
      description: crew.description || "",
      process: crew.process,
      is_verbose: crew.is_verbose,
      use_memory: crew.use_memory,
      usage_type: crew.usage_type || "interne",
      client_id: crew.client_id,
      actif: crew.actif,
    });
    setSelectedClientId(crew.client_id);
    setIsCrewDialogOpen(true);
  };

  const openEditTask = (task: Task) => {
    setEditingTask(task);
    setTaskForm({
      nom_task: task.nom_task,
      description: task.description,
      expected_output: task.expected_output || "",
      agent_id: task.agent_id || "",
      async_execution: task.async_execution,
      human_input: task.human_input ?? false,
    });
    setIsTaskDialogOpen(true);
  };

  const handleSaveCrew = () => {
    if (!crewForm.nom_crew || (!editingCrew && !crewForm.client_id)) {
      toast.error("Veuillez remplir tous les champs obligatoires");
      return;
    }
    saveCrewMutation.mutate({
      ...crewForm,
      id: editingCrew?.id,
    });
  };

  const handleSaveTask = () => {
    if (!taskForm.nom_task || !taskForm.description || !selectedCrewId) {
      toast.error("Veuillez remplir tous les champs obligatoires");
      return;
    }
    saveTaskMutation.mutate({
      ...taskForm,
      id: editingTask?.id,
      crew_id: selectedCrewId,
      ordre: editingTask?.ordre ?? tasks.length,
    });
  };

  const filteredCrews = crews.filter(
    (crew) =>
      crew.nom_crew.toLowerCase().includes(searchTerm.toLowerCase()) ||
      crew.clients?.nom_entreprise.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedCrew = crews.find((c) => c.id === selectedCrewId);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Crews CrewAI</h1>
          <p className="text-muted-foreground">Gérez les équipes d'agents IA orchestrées par CrewAI</p>
        </div>
        <Dialog open={isCrewDialogOpen} onOpenChange={setIsCrewDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={resetCrewForm}>
              <Plus className="mr-2 h-4 w-4" />
              Nouveau Crew
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingCrew ? "Modifier le Crew" : "Nouveau Crew"}</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              {!editingCrew && (
                <div className="grid gap-2">
                  <Label htmlFor="client">Client *</Label>
                  <Select
                    value={crewForm.client_id}
                    onValueChange={(value) => {
                      setCrewForm({ ...crewForm, client_id: value });
                      setSelectedClientId(value);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un client" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map((client) => (
                        <SelectItem key={client.id} value={client.id}>
                          {client.nom_entreprise}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid gap-2">
                <Label htmlFor="nom_crew">Nom du Crew *</Label>
                <Input
                  id="nom_crew"
                  value={crewForm.nom_crew}
                  onChange={(e) => setCrewForm({ ...crewForm, nom_crew: e.target.value })}
                  placeholder="Ex: Équipe Support Client"
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={crewForm.description}
                  onChange={(e) => setCrewForm({ ...crewForm, description: e.target.value })}
                  placeholder="Description du crew et de sa mission"
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="process">Process</Label>
                <Select
                  value={crewForm.process}
                  onValueChange={(value: "sequential" | "hierarchical") =>
                    setCrewForm({ ...crewForm, process: value })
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
                <p className="text-xs text-muted-foreground">
                  Séquentiel: les tâches s'exécutent dans l'ordre. Hiérarchique: un manager coordonne les agents.
                </p>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Mode Verbose</Label>
                  <p className="text-xs text-muted-foreground">Afficher les logs détaillés</p>
                </div>
                <Switch
                  checked={crewForm.is_verbose}
                  onCheckedChange={(checked) => setCrewForm({ ...crewForm, is_verbose: checked })}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Mémoire</Label>
                  <p className="text-xs text-muted-foreground">Activer la mémoire entre les exécutions</p>
                </div>
                <Switch
                  checked={crewForm.use_memory}
                  onCheckedChange={(checked) => setCrewForm({ ...crewForm, use_memory: checked })}
                />
              </div>

              <div className="grid gap-2">
                <Label>Type d'usage</Label>
                <Select
                  value={crewForm.usage_type}
                  onValueChange={(value: "interne" | "externe" | "mixte") =>
                    setCrewForm({ ...crewForm, usage_type: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="interne">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4" />
                        <span>Interne</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="externe">
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4" />
                        <span>Externe</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="mixte">
                      <div className="flex items-center gap-2">
                        <Shuffle className="w-4 h-4" />
                        <span>Mixte (les deux)</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Interne: usage IA Partners. Externe: usage client. Mixte: les deux.
                </p>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Actif</Label>
                  <p className="text-xs text-muted-foreground">Le crew peut être exécuté</p>
                </div>
                <Switch
                  checked={crewForm.actif}
                  onCheckedChange={(checked) => setCrewForm({ ...crewForm, actif: checked })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsCrewDialogOpen(false)}>
                Annuler
              </Button>
              <Button onClick={handleSaveCrew} disabled={saveCrewMutation.isPending}>
                {saveCrewMutation.isPending ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Liste des Crews */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Crews
            </CardTitle>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {crewsLoading ? (
              <div className="p-4 text-center text-muted-foreground">Chargement...</div>
            ) : filteredCrews.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground">Aucun crew trouvé</div>
            ) : (
              <div className="divide-y">
                {filteredCrews.map((crew) => (
                  <div
                    key={crew.id}
                    className={`p-4 cursor-pointer hover:bg-muted/50 transition-colors ${
                      selectedCrewId === crew.id ? "bg-muted" : ""
                    }`}
                    onClick={() => {
                      setSelectedCrewId(crew.id);
                      setSelectedClientId(crew.client_id);
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium">{crew.nom_crew}</p>
                        <p className="text-sm text-muted-foreground">{crew.clients?.nom_entreprise}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant={crew.actif ? "default" : "secondary"} className="text-xs">
                          {crew.actif ? "Actif" : "Inactif"}
                        </Badge>
                        <Badge variant="outline" className="text-xs">{crew.process}</Badge>
                        {crew.usage_type && (
                          <Badge 
                            variant="outline" 
                            className={`text-xs ${
                              crew.usage_type === 'interne' ? 'border-blue-500 text-blue-600' :
                              crew.usage_type === 'externe' ? 'border-green-500 text-green-600' :
                              'border-purple-500 text-purple-600'
                            }`}
                          >
                            {crew.usage_type === 'interne' && <Building2 className="w-3 h-3 mr-1" />}
                            {crew.usage_type === 'externe' && <Globe className="w-3 h-3 mr-1" />}
                            {crew.usage_type === 'mixte' && <Shuffle className="w-3 h-3 mr-1" />}
                            {crew.usage_type}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setViewingCrew(crew);
                          setCrewDetailOpen(true);
                        }}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        Équipe
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditCrew(crew);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm("Supprimer ce crew ?")) {
                            deleteCrewMutation.mutate(crew.id);
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Détail du Crew sélectionné */}
        <Card className="lg:col-span-2">
          {selectedCrew ? (
            <>
              <CardHeader>
                <CardTitle>{selectedCrew.nom_crew}</CardTitle>
                <CardDescription>{selectedCrew.description || "Aucune description"}</CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="agents">
                  <TabsList>
                    <TabsTrigger value="agents" className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      Agents ({crewAgents.length})
                    </TabsTrigger>
                    <TabsTrigger value="tasks" className="flex items-center gap-2">
                      <ListChecks className="h-4 w-4" />
                      Tâches ({tasks.length})
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="agents" className="space-y-4">
                    <div className="flex justify-between items-center">
                      <p className="text-sm text-muted-foreground">
                        Agents assignés à ce crew (ordre d'exécution)
                      </p>
                      <Select
                        onValueChange={(agentId) => {
                          if (selectedCrewId) {
                            addAgentToCrewMutation.mutate({ agentId, crewId: selectedCrewId });
                          }
                        }}
                      >
                        <SelectTrigger className="w-[200px]">
                          <SelectValue placeholder="Ajouter un agent" />
                        </SelectTrigger>
                        <SelectContent>
                          {clientAgents
                            .filter((a) => !crewAgents.some((ca) => ca.agent_id === a.id))
                            .map((agent) => (
                              <SelectItem key={agent.id} value={agent.id}>
                                {agent.nom_agent}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {crewAgents.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        Aucun agent assigné. Ajoutez des agents pour construire votre crew.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {crewAgents.map((ca, index) => (
                          <div
                            key={ca.id}
                            className="flex items-center gap-3 p-3 border rounded-lg bg-muted/30"
                          >
                            <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                            <span className="text-sm font-medium text-muted-foreground w-6">
                              #{index + 1}
                            </span>
                            <span className="flex-1">{ca.agents_ia?.nom_agent}</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeAgentFromCrewMutation.mutate(ca.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="tasks" className="space-y-4">
                    <div className="flex justify-between items-center">
                      <p className="text-sm text-muted-foreground">
                        Tâches exécutées par le crew (dans l'ordre)
                      </p>
                      <Dialog open={isTaskDialogOpen} onOpenChange={setIsTaskDialogOpen}>
                        <DialogTrigger asChild>
                          <Button size="sm" onClick={resetTaskForm}>
                            <Plus className="mr-2 h-4 w-4" />
                            Nouvelle Tâche
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>{editingTask ? "Modifier la Tâche" : "Nouvelle Tâche"}</DialogTitle>
                          </DialogHeader>
                          <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                              <Label htmlFor="nom_task">Nom de la tâche *</Label>
                              <Input
                                id="nom_task"
                                value={taskForm.nom_task}
                                onChange={(e) => setTaskForm({ ...taskForm, nom_task: e.target.value })}
                                placeholder="Ex: Analyser la demande client"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label htmlFor="task_description">Description *</Label>
                              <Textarea
                                id="task_description"
                                value={taskForm.description}
                                onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                                placeholder="Décrivez la tâche en détail..."
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label htmlFor="expected_output">Output attendu</Label>
                              <Textarea
                                id="expected_output"
                                value={taskForm.expected_output}
                                onChange={(e) => setTaskForm({ ...taskForm, expected_output: e.target.value })}
                                placeholder="Décrivez le résultat attendu..."
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label htmlFor="agent">Agent responsable</Label>
                              <Select
                                value={taskForm.agent_id}
                                onValueChange={(value) => setTaskForm({ ...taskForm, agent_id: value })}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Sélectionner un agent" />
                                </SelectTrigger>
                                <SelectContent>
                                  {crewAgents.map((ca) => (
                                    <SelectItem key={ca.agent_id} value={ca.agent_id}>
                                      {ca.agents_ia?.nom_agent}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="flex items-center justify-between">
                              <div className="space-y-0.5">
                                <Label>Exécution asynchrone</Label>
                                <p className="text-xs text-muted-foreground">
                                  Exécuter en parallèle avec d'autres tâches
                                </p>
                              </div>
                              <Switch
                                checked={taskForm.async_execution}
                                onCheckedChange={(checked) =>
                                  setTaskForm({ ...taskForm, async_execution: checked })
                                }
                              />
                            </div>
                            <div className="flex items-center justify-between">
                              <div className="space-y-0.5">
                                <Label>Validation humaine requise</Label>
                                <p className="text-xs text-muted-foreground">
                                  L'exécution attend une validation humaine avant de continuer
                                </p>
                              </div>
                              <Switch
                                checked={taskForm.human_input}
                                onCheckedChange={(checked) =>
                                  setTaskForm({ ...taskForm, human_input: checked })
                                }
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" onClick={() => setIsTaskDialogOpen(false)}>
                              Annuler
                            </Button>
                            <Button onClick={handleSaveTask} disabled={saveTaskMutation.isPending}>
                              {saveTaskMutation.isPending ? "Enregistrement..." : "Enregistrer"}
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>

                    {tasks.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        Aucune tâche définie. Ajoutez des tâches pour configurer le workflow du crew.
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[50px]">#</TableHead>
                            <TableHead>Tâche</TableHead>
                            <TableHead>Agent</TableHead>
                            <TableHead>Mode</TableHead>
                            <TableHead className="w-[100px]">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {tasks.map((task, index) => {
                            const agent = crewAgents.find((ca) => ca.agent_id === task.agent_id);
                            return (
                              <TableRow key={task.id}>
                                <TableCell>{index + 1}</TableCell>
                                <TableCell>
                                  <div>
                                    <p className="font-medium">{task.nom_task}</p>
                                    <p className="text-sm text-muted-foreground line-clamp-1">
                                      {task.description}
                                    </p>
                                  </div>
                                </TableCell>
                                <TableCell>{agent?.agents_ia?.nom_agent || "-"}</TableCell>
                                <TableCell>
                                  <div className="flex gap-1 flex-wrap">
                                    {task.async_execution ? (
                                      <Badge variant="outline">Async</Badge>
                                    ) : (
                                      <Badge variant="secondary">Sync</Badge>
                                    )}
                                    {task.human_input && (
                                      <Badge variant="default" className="bg-amber-500 hover:bg-amber-600">
                                        Humain
                                      </Badge>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="flex gap-1">
                                    <Button variant="ghost" size="sm" onClick={() => openEditTask(task)}>
                                      <Pencil className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        if (confirm("Supprimer cette tâche ?")) {
                                          deleteTaskMutation.mutate(task.id);
                                        }
                                      }}
                                    >
                                      <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </>
          ) : (
            <CardContent className="flex items-center justify-center h-[400px]">
              <div className="text-center text-muted-foreground">
                <Users className="mx-auto h-12 w-12 mb-4 opacity-50" />
                <p>Sélectionnez un crew pour voir ses détails</p>
              </div>
            </CardContent>
          )}
        </Card>
      </div>

      {/* Crew Detail Dialog */}
      <CrewDetailDialog
        open={crewDetailOpen}
        onOpenChange={setCrewDetailOpen}
        crew={viewingCrew}
      />
    </div>
  );
}
