import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Users,
  Bot,
  Plus,
  Trash2,
  Search,
  Building2,
  Globe,
  Shuffle,
  ArrowRight,
  Settings,
  GripVertical,
  Import,
} from "lucide-react";
import { toast } from "sonner";

interface CrewAgent {
  id: string;
  crew_id: string;
  agent_id: string;
  ordre: number;
  agents_ia?: {
    id: string;
    nom_agent: string;
    prenom?: string | null;
    mission?: string | null;
    role_crewai?: string | null;
  };
}

interface Crew {
  id: string;
  client_id: string;
  nom_crew: string;
  description: string | null;
  process: "sequential" | "hierarchical";
  is_verbose: boolean;
  use_memory: boolean;
  usage_type: "interne" | "externe" | "mixte" | null;
  actif: boolean;
  clients?: { nom_entreprise: string };
}

interface Task {
  id: string;
  crew_id: string;
  agent_id: string | null;
  nom_task: string;
  description: string;
  ordre: number;
}

interface AllAgent {
  id: string;
  nom_agent: string;
  prenom?: string | null;
  mission?: string | null;
  role_crewai?: string | null;
  projets?: {
    client_id: string;
    clients?: { nom_entreprise: string };
  };
}

interface CrewDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crew: Crew | null;
}

export function CrewDetailDialog({
  open,
  onOpenChange,
  crew,
}: CrewDetailDialogProps) {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedAgentToImport, setSelectedAgentToImport] = useState<string>("");

  // Fetch crew agents
  const { data: crewAgents = [], isLoading: agentsLoading } = useQuery({
    queryKey: ["crew-detail-agents", crew?.id],
    queryFn: async () => {
      if (!crew?.id) return [];
      const { data, error } = await supabase
        .from("crew_agents")
        .select("*, agents_ia(id, nom_agent, prenom, mission, role_crewai)")
        .eq("crew_id", crew.id)
        .order("ordre");
      if (error) throw error;
      return data as CrewAgent[];
    },
    enabled: !!crew?.id && open,
  });

  // Fetch tasks
  const { data: tasks = [] } = useQuery({
    queryKey: ["crew-detail-tasks", crew?.id],
    queryFn: async () => {
      if (!crew?.id) return [];
      const { data, error } = await supabase
        .from("tasks_crewai")
        .select("*")
        .eq("crew_id", crew.id)
        .order("ordre");
      if (error) throw error;
      return data as Task[];
    },
    enabled: !!crew?.id && open,
  });

  // Fetch ALL agents (from all clients) for import
  const { data: allAgents = [] } = useQuery({
    queryKey: ["all-agents-for-import"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents_ia")
        .select("id, nom_agent, prenom, mission, role_crewai, projets(client_id, clients(nom_entreprise))")
        .eq("actif", true)
        .order("nom_agent");
      if (error) throw error;
      return data as AllAgent[];
    },
    enabled: open,
  });

  // Agents not already in this crew
  const availableAgentsToImport = allAgents.filter(
    (agent) => !crewAgents.some((ca) => ca.agent_id === agent.id)
  );

  // Filter available agents by search
  const filteredAvailableAgents = availableAgentsToImport.filter(
    (agent) =>
      agent.nom_agent.toLowerCase().includes(searchTerm.toLowerCase()) ||
      agent.prenom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      agent.projets?.clients?.nom_entreprise
        ?.toLowerCase()
        .includes(searchTerm.toLowerCase())
  );

  // Add agent to crew mutation
  const addAgentMutation = useMutation({
    mutationFn: async (agentId: string) => {
      if (!crew?.id) throw new Error("No crew selected");
      const maxOrdre =
        crewAgents.length > 0
          ? Math.max(...crewAgents.map((ca) => ca.ordre)) + 1
          : 0;
      const { error } = await supabase.from("crew_agents").insert({
        crew_id: crew.id,
        agent_id: agentId,
        ordre: maxOrdre,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crew-detail-agents", crew?.id] });
      queryClient.invalidateQueries({ queryKey: ["crew-agents"] });
      toast.success("Agent importé dans l'équipe");
      setSelectedAgentToImport("");
    },
    onError: (error) => {
      toast.error("Erreur: " + error.message);
    },
  });

  // Remove agent mutation
  const removeAgentMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("crew_agents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["crew-detail-agents", crew?.id] });
      queryClient.invalidateQueries({ queryKey: ["crew-agents"] });
      toast.success("Agent retiré de l'équipe");
    },
    onError: (error) => {
      toast.error("Erreur: " + error.message);
    },
  });

  const handleImportAgent = () => {
    if (selectedAgentToImport) {
      addAgentMutation.mutate(selectedAgentToImport);
    }
  };

  if (!crew) return null;

  const getUsageIcon = () => {
    switch (crew.usage_type) {
      case "interne":
        return <Building2 className="w-4 h-4" />;
      case "externe":
        return <Globe className="w-4 h-4" />;
      case "mixte":
        return <Shuffle className="w-4 h-4" />;
      default:
        return null;
    }
  };

  const getUsageColor = () => {
    switch (crew.usage_type) {
      case "interne":
        return "border-blue-500 text-blue-600 bg-blue-50";
      case "externe":
        return "border-green-500 text-green-600 bg-green-50";
      case "mixte":
        return "border-purple-500 text-purple-600 bg-purple-50";
      default:
        return "";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <Users className="h-6 w-6 text-primary" />
            <span>{crew.nom_crew}</span>
            {crew.usage_type && (
              <Badge variant="outline" className={getUsageColor()}>
                {getUsageIcon()}
                <span className="ml-1 capitalize">{crew.usage_type}</span>
              </Badge>
            )}
            <Badge variant={crew.actif ? "default" : "secondary"}>
              {crew.actif ? "Actif" : "Inactif"}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          <Tabs defaultValue="overview" className="h-full flex flex-col">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="overview">Vue d'ensemble</TabsTrigger>
              <TabsTrigger value="agents">
                Agents ({crewAgents.length})
              </TabsTrigger>
              <TabsTrigger value="import">Importer un agent</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="flex-1 overflow-auto mt-4 space-y-4">
              {/* Crew Info Card */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Settings className="w-4 h-4" />
                    Configuration de l'équipe
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label className="text-muted-foreground text-xs">Client</Label>
                    <p className="font-medium">{crew.clients?.nom_entreprise || "-"}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs">Processus</Label>
                    <p className="font-medium capitalize">{crew.process}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs">Description</Label>
                    <p className="text-sm">{crew.description || "Aucune description"}</p>
                  </div>
                  <div className="flex gap-4">
                    <div>
                      <Label className="text-muted-foreground text-xs">Verbose</Label>
                      <p className="font-medium">{crew.is_verbose ? "Oui" : "Non"}</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground text-xs">Mémoire</Label>
                      <p className="font-medium">{crew.use_memory ? "Oui" : "Non"}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Workflow visualization */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Bot className="w-4 h-4" />
                    Workflow de l'équipe
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {crewAgents.length === 0 ? (
                    <p className="text-muted-foreground text-center py-4">
                      Aucun agent dans cette équipe
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {crewAgents.map((ca, index) => (
                        <div key={ca.id} className="flex items-center gap-2">
                          <div className="flex flex-col items-center p-3 rounded-lg border bg-muted/30 min-w-[120px]">
                            <Bot className="w-8 h-8 text-primary mb-2" />
                            <span className="font-medium text-sm text-center">
                              {ca.agents_ia?.prenom || ca.agents_ia?.nom_agent}
                            </span>
                            {ca.agents_ia?.prenom && (
                              <span className="text-xs text-muted-foreground">
                                {ca.agents_ia?.nom_agent}
                              </span>
                            )}
                            {ca.agents_ia?.role_crewai && (
                              <Badge variant="outline" className="mt-1 text-xs">
                                {ca.agents_ia.role_crewai}
                              </Badge>
                            )}
                          </div>
                          {index < crewAgents.length - 1 && (
                            <ArrowRight className="w-5 h-5 text-muted-foreground" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Tasks preview */}
              {tasks.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                      Tâches ({tasks.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {tasks.map((task, index) => {
                        const agent = crewAgents.find(
                          (ca) => ca.agent_id === task.agent_id
                        );
                        return (
                          <div
                            key={task.id}
                            className="flex items-center gap-3 p-2 rounded border"
                          >
                            <span className="text-sm font-medium text-muted-foreground w-6">
                              #{index + 1}
                            </span>
                            <div className="flex-1">
                              <p className="text-sm font-medium">{task.nom_task}</p>
                            </div>
                            {agent && (
                              <Badge variant="outline" className="text-xs">
                                {agent.agents_ia?.prenom || agent.agents_ia?.nom_agent}
                              </Badge>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="agents" className="flex-1 overflow-auto mt-4">
              <ScrollArea className="h-[400px]">
                {agentsLoading ? (
                  <div className="text-center py-8 text-muted-foreground">
                    Chargement...
                  </div>
                ) : crewAgents.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Bot className="mx-auto h-12 w-12 mb-4 opacity-50" />
                    <p>Aucun agent dans cette équipe</p>
                    <p className="text-sm mt-2">
                      Utilisez l'onglet "Importer un agent" pour ajouter des agents
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {crewAgents.map((ca, index) => (
                      <Card key={ca.id}>
                        <CardContent className="flex items-center gap-4 p-4">
                          <div className="flex items-center gap-2">
                            <GripVertical className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm font-bold text-muted-foreground w-6">
                              #{index + 1}
                            </span>
                          </div>
                          <Bot className="w-10 h-10 text-primary p-2 rounded-full bg-primary/10" />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              {ca.agents_ia?.prenom && (
                                <span className="font-bold text-lg">
                                  {ca.agents_ia.prenom}
                                </span>
                              )}
                              <span
                                className={
                                  ca.agents_ia?.prenom
                                    ? "text-muted-foreground"
                                    : "font-medium"
                                }
                              >
                                {ca.agents_ia?.nom_agent}
                              </span>
                            </div>
                            {ca.agents_ia?.role_crewai && (
                              <Badge variant="outline" className="mt-1">
                                {ca.agents_ia.role_crewai}
                              </Badge>
                            )}
                            {ca.agents_ia?.mission && (
                              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                                {ca.agents_ia.mission}
                              </p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeAgentMutation.mutate(ca.id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </TabsContent>

            <TabsContent value="import" className="flex-1 overflow-auto mt-4 space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Import className="w-4 h-4" />
                    Importer un agent existant
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Importez un agent existant depuis n'importe quel client/projet dans cette équipe.
                  </p>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Rechercher un agent..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Select
                      value={selectedAgentToImport}
                      onValueChange={setSelectedAgentToImport}
                    >
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Sélectionner un agent à importer" />
                      </SelectTrigger>
                      <SelectContent>
                        {filteredAvailableAgents.length === 0 ? (
                          <div className="p-2 text-sm text-muted-foreground text-center">
                            Aucun agent disponible
                          </div>
                        ) : (
                          filteredAvailableAgents.map((agent) => (
                            <SelectItem key={agent.id} value={agent.id}>
                              <div className="flex items-center gap-2">
                                <Bot className="w-4 h-4" />
                                <span>
                                  {agent.prenom
                                    ? `${agent.prenom} (${agent.nom_agent})`
                                    : agent.nom_agent}
                                </span>
                                {agent.projets?.clients?.nom_entreprise && (
                                  <span className="text-muted-foreground text-xs">
                                    - {agent.projets.clients.nom_entreprise}
                                  </span>
                                )}
                              </div>
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={handleImportAgent}
                      disabled={!selectedAgentToImport || addAgentMutation.isPending}
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Importer
                    </Button>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Agents disponibles</Label>
                    <ScrollArea className="h-[250px] border rounded-lg p-2">
                      {filteredAvailableAgents.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-8">
                          Aucun agent disponible à importer
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {filteredAvailableAgents.map((agent) => (
                            <div
                              key={agent.id}
                              className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors"
                              onClick={() => setSelectedAgentToImport(agent.id)}
                            >
                              <Bot className="w-8 h-8 text-primary p-1.5 rounded-full bg-primary/10" />
                              <div className="flex-1">
                                <p className="font-medium">
                                  {agent.prenom && (
                                    <span className="text-primary mr-1">
                                      {agent.prenom}
                                    </span>
                                  )}
                                  {agent.nom_agent}
                                </p>
                                {agent.projets?.clients?.nom_entreprise && (
                                  <p className="text-xs text-muted-foreground">
                                    Client: {agent.projets.clients.nom_entreprise}
                                  </p>
                                )}
                                {agent.role_crewai && (
                                  <Badge variant="outline" className="mt-1 text-xs">
                                    {agent.role_crewai}
                                  </Badge>
                                )}
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addAgentMutation.mutate(agent.id);
                                }}
                              >
                                <Plus className="w-4 h-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </ScrollArea>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
