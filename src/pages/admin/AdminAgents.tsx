import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Bot, Search, ExternalLink, Cpu, Users } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Agent = Tables<"agents_ia">;

const CREWAI_TOOLS = [
  { value: "search_tool", label: "Search Tool" },
  { value: "scrape_tool", label: "Scrape Tool" },
  { value: "file_read_tool", label: "File Read Tool" },
  { value: "file_write_tool", label: "File Write Tool" },
  { value: "directory_read_tool", label: "Directory Read Tool" },
  { value: "code_interpreter_tool", label: "Code Interpreter Tool" },
  { value: "json_search_tool", label: "JSON Search Tool" },
  { value: "csv_search_tool", label: "CSV Search Tool" },
  { value: "pdf_search_tool", label: "PDF Search Tool" },
  { value: "website_search_tool", label: "Website Search Tool" },
];

export default function AdminAgents() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("general");
  
  // CrewAI specific form state
  const [crewAIForm, setCrewAIForm] = useState({
    role_crewai: "",
    goal_crewai: "",
    backstory_crewai: "",
    tools_crewai: [] as string[],
    allow_delegation: false,
    max_iter: 15,
    max_rpm: 0,
  });
  
  const queryClient = useQueryClient();

  const { data: agents, isLoading } = useQuery({
    queryKey: ["admin-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents_ia")
        .select("*, projets(nom_projet, clients(nom_entreprise))")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Fetch crew_agents to know which agents are in crews
  const { data: crewAgents = [] } = useQuery({
    queryKey: ["all-crew-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crew_agents")
        .select("agent_id, crews_crewai(id, nom_crew)");
      if (error) throw error;
      return data;
    },
  });

  // Create a map of agent_id to crew names
  const agentCrewsMap = crewAgents.reduce((acc, ca) => {
    if (ca.agent_id && ca.crews_crewai) {
      if (!acc[ca.agent_id]) acc[ca.agent_id] = [];
      acc[ca.agent_id].push((ca.crews_crewai as any).nom_crew);
    }
    return acc;
  }, {} as Record<string, string[]>);

  const { data: projets } = useQuery({
    queryKey: ["projets-for-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("id, nom_projet, clients(nom_entreprise)")
        .order("nom_projet");
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (agent: Partial<Agent>) => {
      if (editingAgent) {
        const { error } = await supabase.from("agents_ia").update(agent).eq("id", editingAgent.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("agents_ia").insert([agent as any]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-agents"] });
      toast.success(editingAgent ? "Agent mis à jour" : "Agent créé");
      setIsDialogOpen(false);
      setEditingAgent(null);
      resetCrewAIForm();
    },
    onError: () => toast.error("Erreur lors de la sauvegarde"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agents_ia").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-agents"] });
      toast.success("Agent supprimé");
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  const toggleActivation = useMutation({
    mutationFn: async ({ id, actif }: { id: string; actif: boolean }) => {
      const { error } = await supabase.from("agents_ia").update({ actif }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-agents"] });
      toast.success("Statut mis à jour");
    },
  });

  const resetCrewAIForm = () => {
    setCrewAIForm({
      role_crewai: "",
      goal_crewai: "",
      backstory_crewai: "",
      tools_crewai: [],
      allow_delegation: false,
      max_iter: 15,
      max_rpm: 0,
    });
  };

  const handleEditAgent = (agent: Agent) => {
    setEditingAgent(agent);
    setCrewAIForm({
      role_crewai: agent.role_crewai || "",
      goal_crewai: agent.goal_crewai || "",
      backstory_crewai: agent.backstory_crewai || "",
      tools_crewai: (agent.tools_crewai as string[]) || [],
      allow_delegation: agent.allow_delegation || false,
      max_iter: agent.max_iter || 15,
      max_rpm: agent.max_rpm || 0,
    });
    setActiveTab("general");
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    saveMutation.mutate({
      prenom: formData.get("prenom") as string || null,
      nom_agent: formData.get("nom_agent") as string,
      projet_id: formData.get("projet_id") as string,
      mission: formData.get("mission") as string,
      instructions: formData.get("instructions") as string,
      sources_donnees: formData.get("sources_donnees") as string,
      limites: formData.get("limites") as string,
      utilisateurs_finaux: formData.get("utilisateurs_finaux") as string,
      variables: formData.get("variables") as string,
      version: formData.get("version") as string,
      lien_interface: formData.get("lien_interface") as string,
      date_mise_en_production: formData.get("date_mise_en_production") as string || null,
      actif: formData.get("actif") === "on",
      est_assistant_portail: formData.get("est_assistant_portail") === "on",
      // CrewAI fields
      role_crewai: crewAIForm.role_crewai || null,
      goal_crewai: crewAIForm.goal_crewai || null,
      backstory_crewai: crewAIForm.backstory_crewai || null,
      tools_crewai: crewAIForm.tools_crewai.length > 0 ? crewAIForm.tools_crewai : null,
      allow_delegation: crewAIForm.allow_delegation,
      max_iter: crewAIForm.max_iter,
      max_rpm: crewAIForm.max_rpm > 0 ? crewAIForm.max_rpm : null,
    });
  };

  const toggleTool = (tool: string) => {
    setCrewAIForm(prev => ({
      ...prev,
      tools_crewai: prev.tools_crewai.includes(tool)
        ? prev.tools_crewai.filter(t => t !== tool)
        : [...prev.tools_crewai, tool]
    }));
  };

  const filteredAgents = agents?.filter(
    (a) =>
      a.nom_agent.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.mission?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Agents IA</h1>
          <p className="text-muted-foreground">Gérez les agents IA des projets clients</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setEditingAgent(null);
            resetCrewAIForm();
            setActiveTab("general");
          }
        }}>
          <DialogTrigger asChild>
            <Button onClick={() => {
              setEditingAgent(null);
              resetCrewAIForm();
              setActiveTab("general");
            }}>
              <Plus className="w-4 h-4 mr-2" />
              Nouvel agent
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingAgent ? "Modifier l'agent" : "Nouvel agent"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="general">Général</TabsTrigger>
                  <TabsTrigger value="crewai" className="flex items-center gap-2">
                    <Cpu className="w-4 h-4" />
                    CrewAI
                  </TabsTrigger>
                </TabsList>

                {/* General Tab */}
                <TabsContent value="general" className="space-y-4 mt-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="prenom">Prénom de l'agent</Label>
                      <Input 
                        id="prenom" 
                        name="prenom" 
                        defaultValue={editingAgent?.prenom || ""} 
                        placeholder="Ex: Sophie, Max, Alex..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="nom_agent">Nom de l'agent *</Label>
                      <Input id="nom_agent" name="nom_agent" defaultValue={editingAgent?.nom_agent} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="projet_id">Projet *</Label>
                      <Select name="projet_id" defaultValue={editingAgent?.projet_id}>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner un projet" />
                        </SelectTrigger>
                        <SelectContent>
                          {projets?.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.nom_projet} - {(p.clients as any)?.nom_entreprise}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="mission">Mission</Label>
                    <Textarea id="mission" name="mission" defaultValue={editingAgent?.mission || ""} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="instructions">Instructions</Label>
                    <Textarea
                      id="instructions"
                      name="instructions"
                      defaultValue={editingAgent?.instructions || ""}
                      rows={4}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="sources_donnees">Sources de données</Label>
                      <Input
                        id="sources_donnees"
                        name="sources_donnees"
                        defaultValue={editingAgent?.sources_donnees || ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="limites">Limites</Label>
                      <Input id="limites" name="limites" defaultValue={editingAgent?.limites || ""} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="utilisateurs_finaux">Utilisateurs finaux</Label>
                      <Input
                        id="utilisateurs_finaux"
                        name="utilisateurs_finaux"
                        defaultValue={editingAgent?.utilisateurs_finaux || ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="variables">Variables</Label>
                      <Input id="variables" name="variables" defaultValue={editingAgent?.variables || ""} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="version">Version</Label>
                      <Input id="version" name="version" defaultValue={editingAgent?.version || ""} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lien_interface">Lien interface</Label>
                      <Input id="lien_interface" name="lien_interface" defaultValue={editingAgent?.lien_interface || ""} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="date_mise_en_production">Date de mise en production</Label>
                    <Input
                      id="date_mise_en_production"
                      name="date_mise_en_production"
                      type="date"
                      defaultValue={editingAgent?.date_mise_en_production || ""}
                    />
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                      <Switch id="actif" name="actif" defaultChecked={editingAgent?.actif ?? true} />
                      <Label htmlFor="actif">Actif</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        id="est_assistant_portail"
                        name="est_assistant_portail"
                        defaultChecked={editingAgent?.est_assistant_portail ?? false}
                      />
                      <Label htmlFor="est_assistant_portail">Assistant portail</Label>
                    </div>
                  </div>
                </TabsContent>

                {/* CrewAI Tab */}
                <TabsContent value="crewai" className="space-y-4 mt-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Cpu className="w-4 h-4" />
                        Configuration CrewAI
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="role_crewai">Rôle CrewAI</Label>
                        <Input
                          id="role_crewai"
                          value={crewAIForm.role_crewai}
                          onChange={(e) => setCrewAIForm({ ...crewAIForm, role_crewai: e.target.value })}
                          placeholder="Ex: Senior Data Analyst"
                        />
                        <p className="text-xs text-muted-foreground">Le rôle définit l'expertise et les responsabilités de l'agent</p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="goal_crewai">Objectif CrewAI</Label>
                        <Textarea
                          id="goal_crewai"
                          value={crewAIForm.goal_crewai}
                          onChange={(e) => setCrewAIForm({ ...crewAIForm, goal_crewai: e.target.value })}
                          placeholder="Ex: Analyser les données et fournir des insights exploitables"
                          rows={3}
                        />
                        <p className="text-xs text-muted-foreground">L'objectif principal que l'agent cherche à atteindre</p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="backstory_crewai">Backstory CrewAI</Label>
                        <Textarea
                          id="backstory_crewai"
                          value={crewAIForm.backstory_crewai}
                          onChange={(e) => setCrewAIForm({ ...crewAIForm, backstory_crewai: e.target.value })}
                          placeholder="Ex: Vous êtes un analyste expérimenté avec 10 ans d'expérience dans l'analyse de données financières..."
                          rows={4}
                        />
                        <p className="text-xs text-muted-foreground">Le contexte et l'histoire de l'agent pour guider son comportement</p>
                      </div>

                      <div className="space-y-2">
                        <Label>Outils disponibles</Label>
                        <div className="grid grid-cols-2 gap-2">
                          {CREWAI_TOOLS.map((tool) => (
                            <div
                              key={tool.value}
                              className={`flex items-center gap-2 p-2 rounded-md border cursor-pointer transition-colors ${
                                crewAIForm.tools_crewai.includes(tool.value)
                                  ? "bg-primary/10 border-primary"
                                  : "hover:bg-muted"
                              }`}
                              onClick={() => toggleTool(tool.value)}
                            >
                              <Switch
                                checked={crewAIForm.tools_crewai.includes(tool.value)}
                                onCheckedChange={() => toggleTool(tool.value)}
                              />
                              <span className="text-sm">{tool.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Switch
                          id="allow_delegation"
                          checked={crewAIForm.allow_delegation}
                          onCheckedChange={(checked) => setCrewAIForm({ ...crewAIForm, allow_delegation: checked })}
                        />
                        <Label htmlFor="allow_delegation">Autoriser la délégation</Label>
                        <p className="text-xs text-muted-foreground ml-2">Permet à l'agent de déléguer des tâches à d'autres agents</p>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <Label>Max Iterations: {crewAIForm.max_iter}</Label>
                        </div>
                        <Slider
                          value={[crewAIForm.max_iter]}
                          onValueChange={([value]) => setCrewAIForm({ ...crewAIForm, max_iter: value })}
                          min={1}
                          max={50}
                          step={1}
                        />
                        <p className="text-xs text-muted-foreground">Nombre maximum d'itérations pour accomplir une tâche</p>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <Label>Max RPM (Rate Limit): {crewAIForm.max_rpm || "Illimité"}</Label>
                        </div>
                        <Slider
                          value={[crewAIForm.max_rpm]}
                          onValueChange={([value]) => setCrewAIForm({ ...crewAIForm, max_rpm: value })}
                          min={0}
                          max={100}
                          step={1}
                        />
                        <p className="text-xs text-muted-foreground">Limite de requêtes par minute (0 = illimité)</p>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? "Enregistrement..." : "Enregistrer"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un agent..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center py-8 text-muted-foreground">Chargement...</p>
          ) : !filteredAgents?.length ? (
            <div className="text-center py-12">
              <Bot className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">Aucun agent trouvé</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Projet</TableHead>
                  <TableHead>Mission</TableHead>
                  <TableHead>Équipes</TableHead>
                  <TableHead>CrewAI</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Actif</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAgents.map((agent) => {
                  const crewNames = agentCrewsMap[agent.id] || [];
                  return (
                  <TableRow key={agent.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {agent.prenom && (
                          <span className="text-primary font-bold">{agent.prenom}</span>
                        )}
                        <span className={agent.prenom ? "text-muted-foreground" : ""}>
                          {agent.nom_agent}
                        </span>
                        {agent.est_assistant_portail && (
                          <Badge variant="outline" className="text-xs">
                            Portail
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {(agent as any).projets?.nom_projet}
                      <br />
                      <span className="text-xs text-muted-foreground">
                        {(agent as any).projets?.clients?.nom_entreprise}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-xs truncate">{agent.mission}</TableCell>
                    <TableCell>
                      {crewNames.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {crewNames.map((name, idx) => (
                            <Badge key={idx} variant="secondary" className="gap-1 text-xs">
                              <Users className="w-3 h-3" />
                              {name}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {agent.role_crewai ? (
                        <Badge variant="secondary" className="gap-1">
                          <Cpu className="w-3 h-3" />
                          Configuré
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </TableCell>
                    <TableCell>{agent.version || "-"}</TableCell>
                    <TableCell>
                      <Switch
                        checked={agent.actif}
                        onCheckedChange={(checked) => toggleActivation.mutate({ id: agent.id, actif: checked })}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      {agent.lien_interface && (
                        <Button variant="ghost" size="icon" asChild>
                          <a href={agent.lien_interface} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEditAgent(agent)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (confirm("Supprimer cet agent ?")) deleteMutation.mutate(agent.id);
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
