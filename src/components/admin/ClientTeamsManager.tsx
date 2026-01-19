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

interface Team {
  id: string;
  nom: string;
  description: string | null;
  actif: boolean;
  created_at: string;
}

interface DeployedAgent {
  id: string;
  team_id: string;
  library_agent_id: string;
  nom_personnalise: string | null;
  instructions_supplementaires: string | null;
  tools_assignes: string[];
  ordre: number;
  actif: boolean;
  deployed_at: string | null;
  library_agent?: {
    nom_agent: string;
    description: string | null;
    categorie: string | null;
    mission: string | null;
  };
}

interface LibraryAgent {
  id: string;
  nom: string;
  nom_agent: string | null;
  description: string | null;
  categorie: string | null;
  mission: string | null;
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
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [editingAgent, setEditingAgent] = useState<DeployedAgent | null>(null);
  
  const [teamForm, setTeamForm] = useState({ nom: "", description: "", actif: true });
  const [agentForm, setAgentForm] = useState({
    library_agent_id: "",
    nom_personnalise: "",
    instructions_supplementaires: "",
    tools_assignes: [] as string[],
    actif: true,
  });

  // Fetch teams
  const { data: teams = [], isLoading: loadingTeams } = useQuery({
    queryKey: ["client-teams", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_agent_teams")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as Team[];
    },
  });

  // Fetch deployed agents for all teams
  const { data: deployedAgents = [] } = useQuery({
    queryKey: ["client-deployed-agents", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_deployed_agents")
        .select("*, library_agent:agents(nom, nom_agent, description, categorie, mission)")
        .eq("client_id", clientId)
        .order("ordre", { ascending: true });
      if (error) throw error;
      return (data || []).map(d => ({
        ...d,
        library_agent: d.library_agent ? {
          nom_agent: (d.library_agent as any).nom_agent || (d.library_agent as any).nom,
          description: (d.library_agent as any).description,
          categorie: (d.library_agent as any).categorie,
          mission: (d.library_agent as any).mission,
        } : undefined
      })) as DeployedAgent[];
    },
  });

  // Fetch library agents
  const { data: libraryAgents = [] } = useQuery({
    queryKey: ["agents-library-public"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select("id, nom, nom_agent, description, categorie, mission")
        .eq("est_public", true)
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

  // Create/Update team
  const saveTeamMutation = useMutation({
    mutationFn: async (data: typeof teamForm) => {
      if (editingTeam) {
        const { error } = await supabase
          .from("client_agent_teams")
          .update({ ...data, updated_at: new Date().toISOString() })
          .eq("id", editingTeam.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("client_agent_teams")
          .insert({ ...data, client_id: clientId });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-teams", clientId] });
      toast.success(editingTeam ? "Équipe mise à jour" : "Équipe créée");
      handleCloseTeamDialog();
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  // Delete team
  const deleteTeamMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("client_agent_teams").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-teams", clientId] });
      toast.success("Équipe supprimée");
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  // Create/Update deployed agent
  const saveAgentMutation = useMutation({
    mutationFn: async (data: typeof agentForm & { team_id: string }) => {
      if (editingAgent) {
        const { error } = await supabase
          .from("client_deployed_agents")
          .update({
            nom_personnalise: data.nom_personnalise || null,
            instructions_supplementaires: data.instructions_supplementaires || null,
            tools_assignes: data.tools_assignes,
            actif: data.actif,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingAgent.id);
        if (error) throw error;
      } else {
        // Get max ordre
        const existingAgents = deployedAgents.filter((a) => a.team_id === data.team_id);
        const maxOrdre = existingAgents.length > 0 ? Math.max(...existingAgents.map((a) => a.ordre)) : -1;
        
        const { error } = await supabase.from("client_deployed_agents").insert({
          team_id: data.team_id,
          client_id: clientId,
          library_agent_id: data.library_agent_id,
          nom_personnalise: data.nom_personnalise || null,
          instructions_supplementaires: data.instructions_supplementaires || null,
          tools_assignes: data.tools_assignes,
          actif: data.actif,
          ordre: maxOrdre + 1,
          deployed_at: new Date().toISOString(),
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-deployed-agents", clientId] });
      toast.success(editingAgent ? "Agent mis à jour" : "Agent déployé");
      handleCloseAgentDialog();
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  // Delete deployed agent
  const deleteAgentMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("client_deployed_agents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-deployed-agents", clientId] });
      toast.success("Agent retiré de l'équipe");
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const handleOpenTeamDialog = (team?: Team) => {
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

  const handleOpenAgentDialog = (teamId: string, agent?: DeployedAgent) => {
    setSelectedTeamId(teamId);
    if (agent) {
      setEditingAgent(agent);
      setAgentForm({
        library_agent_id: agent.library_agent_id,
        nom_personnalise: agent.nom_personnalise || "",
        instructions_supplementaires: agent.instructions_supplementaires || "",
        tools_assignes: agent.tools_assignes || [],
        actif: agent.actif,
      });
    } else {
      setEditingAgent(null);
      setAgentForm({
        library_agent_id: "",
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
      library_agent_id: "",
      nom_personnalise: "",
      instructions_supplementaires: "",
      tools_assignes: [],
      actif: true,
    });
  };

  const getTeamAgents = (teamId: string) => deployedAgents.filter((a) => a.team_id === teamId);

  const getCategoryLabel = (cat: string) => {
    const labels: Record<string, string> = {
      crm: "CRM",
      email: "Email",
      website: "Site Web",
      social: "Réseaux Sociaux",
      ai: "IA",
      banking: "Banque",
      erp: "ERP",
      storage: "Stockage",
      communication: "Communication",
      analytics: "Analytics",
      other: "Autre",
    };
    return labels[cat] || cat;
  };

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
          <h3 className="text-lg font-semibold">Équipes IA</h3>
          <p className="text-sm text-muted-foreground">
            Composez des équipes d'agents à partir de la bibliothèque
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
            <p>Aucune équipe IA configurée</p>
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
                        {teamAgents.map((agent, index) => (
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
                                {agent.nom_personnalise || agent.library_agent?.nom_agent}
                              </p>
                              <p className="text-sm text-muted-foreground truncate">
                                {agent.library_agent?.mission || agent.library_agent?.description}
                              </p>
                              {agent.tools_assignes?.length > 0 && (
                                <div className="flex gap-1 mt-1 flex-wrap">
                                  {agent.tools_assignes.slice(0, 3).map((toolId) => {
                                    const tool = clientTools.find((t) => t.id === toolId);
                                    return tool ? (
                                      <Badge key={toolId} variant="outline" className="text-xs">
                                        {tool.nom}
                                      </Badge>
                                    ) : null;
                                  })}
                                  {agent.tools_assignes.length > 3 && (
                                    <Badge variant="outline" className="text-xs">
                                      +{agent.tools_assignes.length - 3}
                                    </Badge>
                                  )}
                                </div>
                              )}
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
            <DialogTitle>{editingTeam ? "Modifier l'équipe" : "Créer une équipe"}</DialogTitle>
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
              disabled={saveTeamMutation.isPending || !teamForm.nom.trim()}
            >
              {saveTeamMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingTeam ? "Enregistrer" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Agent Dialog */}
      <Dialog open={showAgentDialog} onOpenChange={setShowAgentDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingAgent ? "Configurer l'agent" : "Ajouter un agent"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!editingAgent && (
              <div className="space-y-2">
                <Label>Agent de la bibliothèque *</Label>
                <Select
                  value={agentForm.library_agent_id}
                  onValueChange={(value) => setAgentForm({ ...agentForm, library_agent_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un agent" />
                  </SelectTrigger>
                  <SelectContent>
                    {libraryAgents.map((agent) => (
                      <SelectItem key={agent.id} value={agent.id}>
                        <div>
                          <span className="font-medium">{agent.nom_agent}</span>
                          {agent.categorie && (
                            <span className="text-muted-foreground ml-2">({agent.categorie})</span>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Nom personnalisé (optionnel)</Label>
              <Input
                value={agentForm.nom_personnalise}
                onChange={(e) => setAgentForm({ ...agentForm, nom_personnalise: e.target.value })}
                placeholder="Nom affiché pour ce client..."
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
                rows={3}
              />
            </div>

            {/* Tools selection */}
            <div className="space-y-2">
              <Label>Outils assignés</Label>
              {clientTools.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Aucun outil configuré pour ce client. Ajoutez des outils dans l'onglet "Outils Métier".
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 p-3 border rounded-lg max-h-48 overflow-y-auto">
                  {clientTools.map((tool) => (
                    <div key={tool.id} className="flex items-center gap-2">
                      <Checkbox
                        id={`tool-${tool.id}`}
                        checked={agentForm.tools_assignes.includes(tool.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setAgentForm({
                              ...agentForm,
                              tools_assignes: [...agentForm.tools_assignes, tool.id],
                            });
                          } else {
                            setAgentForm({
                              ...agentForm,
                              tools_assignes: agentForm.tools_assignes.filter((id) => id !== tool.id),
                            });
                          }
                        }}
                      />
                      <label htmlFor={`tool-${tool.id}`} className="text-sm cursor-pointer flex-1">
                        <span>{tool.nom}</span>
                        <Badge variant="outline" className="ml-2 text-xs">
                          {getCategoryLabel(tool.categorie)}
                        </Badge>
                        {!tool.is_configured && (
                          <Badge variant="destructive" className="ml-1 text-xs">
                            Non configuré
                          </Badge>
                        )}
                      </label>
                    </div>
                  ))}
                </div>
              )}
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
              onClick={() =>
                saveAgentMutation.mutate({ ...agentForm, team_id: selectedTeamId! })
              }
              disabled={
                saveAgentMutation.isPending ||
                (!editingAgent && !agentForm.library_agent_id)
              }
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
