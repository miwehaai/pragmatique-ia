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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Users,
  Plus,
  Loader2,
  Pencil,
  Trash2,
  Bot,
  Wrench,
  ChevronRight,
  GripVertical,
  Settings,
} from "lucide-react";

interface ClientTeamsManagerProps {
  clientId: string;
}

interface CrewDeployment {
  id: string;
  nom: string;
  description: string | null;
  actif: boolean;
  created_at: string;
  source_crew_id: string | null;
}

interface AgentDeployment {
  id: string;
  crew_deployment_id: string | null;
  source_agent_id: string;
  nom: string;
  prenom: string | null;
  description: string | null;
  mission: string | null;
  instructions: string | null;
  tools_crewai: unknown;
  ordre_dans_parent: number;
  actif: boolean;
  deployed_at: string | null;
}

interface LibraryAgent {
  id: string;
  nom: string;
  nom_agent: string | null;
  description: string | null;
  categorie: string | null;
  mission: string | null;
  parent_agent_id: string | null;
  niveau: number;
}

interface ClientTool {
  id: string;
  nom: string;
  categorie: string;
  is_configured: boolean;
  actif: boolean;
}

export function ClientTeamsManager({ clientId }: ClientTeamsManagerProps) {
  const queryClient = useQueryClient();
  const [showTeamDialog, setShowTeamDialog] = useState(false);
  const [showAgentDialog, setShowAgentDialog] = useState(false);
  const [editingTeam, setEditingTeam] = useState<CrewDeployment | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [editingAgent, setEditingAgent] = useState<AgentDeployment | null>(null);
  
  const [teamForm, setTeamForm] = useState({ nom: "", description: "", actif: true });
  const [agentForm, setAgentForm] = useState({
    source_agent_id: "",
    nom_personnalise: "",
    instructions_supplementaires: "",
    tools_assignes: [] as string[],
    actif: true,
  });

  // Fetch crew deployments for this client
  const { data: teams = [], isLoading: loadingTeams } = useQuery({
    queryKey: ["client-crew-deployments", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crew_deployments")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as CrewDeployment[];
    },
  });

  // Fetch agent deployments for this client
  const { data: deployedAgents = [] } = useQuery({
    queryKey: ["client-agent-deployments", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_deployments")
        .select("*")
        .eq("client_id", clientId)
        .order("ordre_dans_parent", { ascending: true });
      if (error) throw error;
      return data as AgentDeployment[];
    },
  });

  // Fetch library agents (templates)
  const { data: libraryAgents = [] } = useQuery({
    queryKey: ["agents-library-public"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select("id, nom, nom_agent, description, categorie, mission, parent_agent_id, niveau")
        .or("est_public.eq.true,usage_type.eq.client")
        .is("parent_agent_id", null) // Only root agents
        .order("nom");
      if (error) throw error;
      return (data || []).map(a => ({
        ...a,
        nom_agent: a.nom_agent || a.nom
      })) as LibraryAgent[];
    },
  });

  // Fetch client tools
  const { data: clientTools = [] } = useQuery({
    queryKey: ["client-tools", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_tools")
        .select("id, nom, categorie, is_configured, actif")
        .eq("client_id", clientId)
        .eq("actif", true)
        .order("nom");
      if (error) throw error;
      return data as ClientTool[];
    },
  });

  // Create/Update crew deployment
  const saveTeamMutation = useMutation({
    mutationFn: async (data: typeof teamForm) => {
      if (editingTeam) {
        const { error } = await supabase
          .from("crew_deployments")
          .update({ nom: data.nom, description: data.description, actif: data.actif })
          .eq("id", editingTeam.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("crew_deployments")
          .insert({ 
            nom: data.nom, 
            description: data.description, 
            actif: data.actif, 
            client_id: clientId,
            status: 'deployed',
            deployed_at: new Date().toISOString()
          });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-crew-deployments", clientId] });
      toast.success(editingTeam ? "Équipe mise à jour" : "Équipe créée");
      handleCloseTeamDialog();
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  // Delete crew deployment
  const deleteTeamMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("crew_deployments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-crew-deployments", clientId] });
      toast.success("Équipe supprimée");
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  // Create/Update agent deployment
  const saveAgentMutation = useMutation({
    mutationFn: async (data: typeof agentForm & { crew_deployment_id: string }) => {
      const sourceAgent = libraryAgents.find(a => a.id === data.source_agent_id);
      
      if (editingAgent) {
        const { error } = await supabase
          .from("agent_deployments")
          .update({
            nom: data.nom_personnalise || sourceAgent?.nom || "Agent",
            instructions: data.instructions_supplementaires || null,
            actif: data.actif,
          })
          .eq("id", editingAgent.id);
        if (error) throw error;
      } else {
        if (!sourceAgent) throw new Error("Agent source non trouvé");
        
        // Get max ordre
        const existingAgents = deployedAgents.filter((a) => a.crew_deployment_id === data.crew_deployment_id);
        const maxOrdre = existingAgents.length > 0 ? Math.max(...existingAgents.map((a) => a.ordre_dans_parent)) : -1;
        
        const { error } = await supabase.from("agent_deployments").insert({
          source_agent_id: data.source_agent_id,
          client_id: clientId,
          crew_deployment_id: data.crew_deployment_id,
          nom: data.nom_personnalise || sourceAgent.nom,
          prenom: null,
          description: sourceAgent.description,
          mission: sourceAgent.mission,
          instructions: data.instructions_supplementaires || null,
          actif: data.actif,
          ordre_dans_parent: maxOrdre + 1,
          deployed_at: new Date().toISOString(),
          status: 'deployed',
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-agent-deployments", clientId] });
      toast.success(editingAgent ? "Agent mis à jour" : "Agent déployé");
      handleCloseAgentDialog();
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  // Delete agent deployment
  const deleteAgentMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agent_deployments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-agent-deployments", clientId] });
      toast.success("Agent retiré de l'équipe");
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const handleOpenTeamDialog = (team?: CrewDeployment) => {
    if (team) {
      setEditingTeam(team);
      setTeamForm({ nom: team.nom, description: team.description || "", actif: team.actif });
    } else {
      setEditingTeam(null);
      setTeamForm({ nom: "", description: "", actif: true });
    }
    setShowTeamDialog(true);
  };

  const handleCloseTeamDialog = () => {
    setShowTeamDialog(false);
    setEditingTeam(null);
    setTeamForm({ nom: "", description: "", actif: true });
  };

  const handleOpenAgentDialog = (teamId: string, agent?: AgentDeployment) => {
    setSelectedTeamId(teamId);
    if (agent) {
      setEditingAgent(agent);
      setAgentForm({
        source_agent_id: agent.source_agent_id,
        nom_personnalise: agent.nom || "",
        instructions_supplementaires: agent.instructions || "",
        tools_assignes: [],
        actif: agent.actif,
      });
    } else {
      setEditingAgent(null);
      setAgentForm({
        source_agent_id: "",
        nom_personnalise: "",
        instructions_supplementaires: "",
        tools_assignes: [],
        actif: true,
      });
    }
    setShowAgentDialog(true);
  };

  const handleCloseAgentDialog = () => {
    setShowAgentDialog(false);
    setEditingAgent(null);
    setSelectedTeamId(null);
    setAgentForm({
      source_agent_id: "",
      nom_personnalise: "",
      instructions_supplementaires: "",
      tools_assignes: [],
      actif: true,
    });
  };

  const getTeamAgents = (teamId: string) => deployedAgents.filter((a) => a.crew_deployment_id === teamId);

  if (loadingTeams) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Équipes IA déployées</h3>
          <p className="text-sm text-muted-foreground">
            Gérez les équipes d'agents déployées pour ce client
          </p>
        </div>
        <Button onClick={() => handleOpenTeamDialog()}>
          <Plus className="w-4 h-4 mr-2" />
          Nouvelle équipe
        </Button>
      </div>

      {teams.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>Aucune équipe IA déployée</p>
            <Button variant="outline" className="mt-4" onClick={() => handleOpenTeamDialog()}>
              <Plus className="w-4 h-4 mr-2" />
              Créer une équipe
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Accordion type="multiple" className="space-y-4">
          {teams.map((team) => {
            const teamAgents = getTeamAgents(team.id);
            return (
              <AccordionItem key={team.id} value={team.id} className="border rounded-lg">
                <AccordionTrigger className="px-4 hover:no-underline">
                  <div className="flex items-center gap-3 flex-1">
                    <Users className="w-5 h-5 text-primary" />
                    <div className="text-left">
                      <p className="font-medium">{team.nom}</p>
                      <p className="text-sm text-muted-foreground">
                        {teamAgents.length} agent(s) • {team.description || "Pas de description"}
                      </p>
                    </div>
                    <Badge variant={team.actif ? "default" : "secondary"} className="ml-auto mr-4">
                      {team.actif ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4">
                  <div className="space-y-4">
                    {/* Team actions */}
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => handleOpenTeamDialog(team)}>
                        <Pencil className="w-4 h-4 mr-1" />
                        Modifier
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-destructive"
                        onClick={() => {
                          if (confirm("Supprimer cette équipe et tous ses agents ?")) {
                            deleteTeamMutation.mutate(team.id);
                          }
                        }}
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Supprimer
                      </Button>
                      <Button
                        variant="default"
                        size="sm"
                        className="ml-auto"
                        onClick={() => handleOpenAgentDialog(team.id)}
                      >
                        <Plus className="w-4 h-4 mr-1" />
                        Ajouter un agent
                      </Button>
                    </div>

                    {/* Agents list */}
                    {teamAgents.length === 0 ? (
                      <div className="text-center py-4 text-muted-foreground border rounded-lg bg-muted/20">
                        <Bot className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">Aucun agent dans cette équipe</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {teamAgents.map((agent) => (
                          <div
                            key={agent.id}
                            className="flex items-center gap-3 p-3 border rounded-lg bg-card"
                          >
                            <GripVertical className="w-4 h-4 text-muted-foreground cursor-grab" />
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                              <Bot className="w-4 h-4 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium">
                                {agent.prenom ? `${agent.prenom} - ` : ""}{agent.nom}
                              </p>
                              <p className="text-sm text-muted-foreground truncate">
                                {agent.mission || agent.description}
                              </p>
                            </div>
                            <Badge variant={agent.actif ? "default" : "secondary"}>
                              {agent.actif ? "Actif" : "Inactif"}
                            </Badge>
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleOpenAgentDialog(team.id, agent)}
                              >
                                <Settings className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive"
                                onClick={() => {
                                  if (confirm("Retirer cet agent de l'équipe ?")) {
                                    deleteAgentMutation.mutate(agent.id);
                                  }
                                }}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      )}

      {/* Team Dialog */}
      <Dialog open={showTeamDialog} onOpenChange={setShowTeamDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingTeam ? "Modifier l'équipe" : "Nouvelle équipe"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nom de l'équipe *</Label>
              <Input
                value={teamForm.nom}
                onChange={(e) => setTeamForm({ ...teamForm, nom: e.target.value })}
                placeholder="Ex: Équipe Support Client"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={teamForm.description}
                onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })}
                placeholder="Description de l'équipe..."
                rows={3}
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={teamForm.actif}
                onCheckedChange={(checked) => setTeamForm({ ...teamForm, actif: checked })}
              />
              <Label>Équipe active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseTeamDialog}>
              Annuler
            </Button>
            <Button
              onClick={() => saveTeamMutation.mutate(teamForm)}
              disabled={!teamForm.nom || saveTeamMutation.isPending}
            >
              {saveTeamMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingTeam ? "Enregistrer" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Agent Dialog */}
      <Dialog open={showAgentDialog} onOpenChange={setShowAgentDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingAgent ? "Configurer l'agent" : "Ajouter un agent"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!editingAgent && (
              <div className="space-y-2">
                <Label>Agent source (template) *</Label>
                <Select
                  value={agentForm.source_agent_id}
                  onValueChange={(value) => setAgentForm({ ...agentForm, source_agent_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un agent..." />
                  </SelectTrigger>
                  <SelectContent>
                    {libraryAgents.map((agent) => (
                      <SelectItem key={agent.id} value={agent.id}>
                        <div className="flex items-center gap-2">
                          <Bot className="w-4 h-4" />
                          <span>{agent.nom_agent || agent.nom}</span>
                          {agent.categorie && (
                            <Badge variant="outline" className="text-xs">
                              {agent.categorie}
                            </Badge>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label>Nom personnalisé</Label>
              <Input
                value={agentForm.nom_personnalise}
                onChange={(e) => setAgentForm({ ...agentForm, nom_personnalise: e.target.value })}
                placeholder="Laisser vide pour utiliser le nom par défaut"
              />
            </div>
            <div className="space-y-2">
              <Label>Instructions supplémentaires</Label>
              <Textarea
                value={agentForm.instructions_supplementaires}
                onChange={(e) =>
                  setAgentForm({ ...agentForm, instructions_supplementaires: e.target.value })
                }
                placeholder="Instructions spécifiques pour ce client..."
                rows={4}
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={agentForm.actif}
                onCheckedChange={(checked) => setAgentForm({ ...agentForm, actif: checked })}
              />
              <Label>Agent actif</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseAgentDialog}>
              Annuler
            </Button>
            <Button
              onClick={() => {
                if (selectedTeamId) {
                  saveAgentMutation.mutate({
                    ...agentForm,
                    crew_deployment_id: selectedTeamId,
                  });
                }
              }}
              disabled={(!editingAgent && !agentForm.source_agent_id) || saveAgentMutation.isPending}
            >
              {saveAgentMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingAgent ? "Enregistrer" : "Ajouter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
