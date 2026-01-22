import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Bot,
  Users,
  Loader2,
  Search,
  Image,
  Eye,
  FileText,
  ArrowUpDown,
  GripVertical,
  Crown,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Agent {
  id: string;
  nom: string;
  prenom: string | null;
  agent_type: string;
  categorie: string | null;
  vision_enabled: boolean | null;
  image_generation_enabled: boolean | null;
  modalities: string[] | null;
  actif: boolean;
}

interface Delegation {
  id: string;
  orchestrator_id: string;
  specialist_id: string;
  enabled: boolean;
  priority: number;
  notes: string | null;
  specialists?: Agent;
}

interface OrchestratorDelegationsPanelProps {
  orchestratorId?: string;
  className?: string;
}

export function OrchestratorDelegationsPanel({
  orchestratorId,
  className,
}: OrchestratorDelegationsPanelProps) {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCapability, setFilterCapability] = useState<string>("all");

  // Fetch orchestrators
  const { data: orchestrators = [], isLoading: orchestratorsLoading } = useQuery({
    queryKey: ["orchestrators"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select("id, nom, prenom, agent_type, actif")
        .eq("agent_type", "orchestrator")
        .eq("actif", true)
        .order("nom");
      if (error) throw error;
      return data as Agent[];
    },
  });

  const [selectedOrchestrator, setSelectedOrchestrator] = useState<string>(
    orchestratorId || ""
  );

  // Set default orchestrator when loaded
  if (!selectedOrchestrator && orchestrators.length > 0 && !orchestratorsLoading) {
    setSelectedOrchestrator(orchestrators[0].id);
  }

  // Fetch delegations for selected orchestrator
  const { data: delegations = [], isLoading: delegationsLoading } = useQuery({
    queryKey: ["orchestrator-delegations", selectedOrchestrator],
    queryFn: async () => {
      if (!selectedOrchestrator) return [];
      // Fetch delegations
      const { data: delegData, error: delegError } = await supabase
        .from("orchestrator_delegations")
        .select("*")
        .eq("orchestrator_id", selectedOrchestrator)
        .order("priority");
      if (delegError) throw delegError;
      if (!delegData) return [];

      // Fetch specialists separately
      const specialistIds = delegData.map((d) => d.specialist_id);
      const { data: specialistsData, error: specError } = await supabase
        .from("agents")
        .select("id, nom, prenom, agent_type, categorie, vision_enabled, image_generation_enabled, modalities, actif")
        .in("id", specialistIds);
      if (specError) throw specError;

      const specialistsMap = new Map(specialistsData?.map((s) => [s.id, s]) || []);

      return delegData.map((d) => ({
        ...d,
        specialists: specialistsMap.get(d.specialist_id) as Agent | undefined,
      })) as Delegation[];
    },
    enabled: !!selectedOrchestrator,
  });

  // Fetch all specialists for adding new delegations
  const { data: allSpecialists = [] } = useQuery({
    queryKey: ["all-specialists"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select("id, nom, prenom, agent_type, categorie, vision_enabled, image_generation_enabled, modalities, actif")
        .eq("agent_type", "specialist")
        .eq("actif", true)
        .order("nom");
      if (error) throw error;
      return data as Agent[];
    },
  });

  // Toggle delegation mutation
  const toggleDelegationMutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const { error } = await supabase
        .from("orchestrator_delegations")
        .update({ enabled })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orchestrator-delegations"] });
      toast.success("Délégation mise à jour");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Update priority mutation
  const updatePriorityMutation = useMutation({
    mutationFn: async ({ id, priority }: { id: string; priority: number }) => {
      const { error } = await supabase
        .from("orchestrator_delegations")
        .update({ priority })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orchestrator-delegations"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Add new delegation mutation
  const addDelegationMutation = useMutation({
    mutationFn: async (specialistId: string) => {
      const maxPriority = delegations.reduce((max, d) => Math.max(max, d.priority), 0);
      const { error } = await supabase.from("orchestrator_delegations").insert({
        orchestrator_id: selectedOrchestrator,
        specialist_id: specialistId,
        enabled: true,
        priority: maxPriority + 1,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orchestrator-delegations"] });
      toast.success("Spécialiste ajouté");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Remove delegation mutation
  const removeDelegationMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("orchestrator_delegations")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orchestrator-delegations"] });
      toast.success("Spécialiste retiré");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Filter delegations
  const filteredDelegations = delegations.filter((d) => {
    if (!d.specialists) return false;
    const matchesSearch =
      d.specialists.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (d.specialists.prenom?.toLowerCase() || "").includes(searchTerm.toLowerCase());
    
    if (filterCapability === "all") return matchesSearch;
    if (filterCapability === "vision") return matchesSearch && d.specialists.vision_enabled;
    if (filterCapability === "image") return matchesSearch && d.specialists.image_generation_enabled;
    return matchesSearch;
  });

  // Available specialists (not yet delegated)
  const delegatedIds = new Set(delegations.map((d) => d.specialist_id));
  const availableSpecialists = allSpecialists.filter(
    (s) => !delegatedIds.has(s.id)
  );

  // Stats
  const enabledCount = delegations.filter((d) => d.enabled).length;
  const visionCount = delegations.filter((d) => d.specialists?.vision_enabled).length;
  const imageGenCount = delegations.filter((d) => d.specialists?.image_generation_enabled).length;

  const getCapabilityBadges = (agent: Agent) => (
    <div className="flex gap-1">
      {agent.vision_enabled && (
        <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
          <Eye className="w-3 h-3 mr-1" />
          Vision
        </Badge>
      )}
      {agent.image_generation_enabled && (
        <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200">
          <Image className="w-3 h-3 mr-1" />
          Image
        </Badge>
      )}
    </div>
  );

  if (orchestratorsLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Card className={cn("", className)}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Crown className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Délégations de l'Orchestrateur</CardTitle>
              <CardDescription>
                Configurez quels spécialistes l'orchestrateur peut appeler
              </CardDescription>
            </div>
          </div>
          {orchestrators.length > 1 && (
            <Select value={selectedOrchestrator} onValueChange={setSelectedOrchestrator}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Sélectionner un orchestrateur" />
              </SelectTrigger>
              <SelectContent>
                {orchestrators.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    <div className="flex items-center gap-2">
                      <Bot className="w-4 h-4" />
                      {o.prenom && `${o.prenom} • `}{o.nom}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-4 gap-3">
          <Card className="p-3 bg-muted/30">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Total</span>
            </div>
            <p className="text-2xl font-bold">{delegations.length}</p>
          </Card>
          <Card className="p-3 bg-green-50 border-green-200">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <span className="text-sm text-green-700">Actifs</span>
            </div>
            <p className="text-2xl font-bold text-green-700">{enabledCount}</p>
          </Card>
          <Card className="p-3 bg-blue-50 border-blue-200">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-600" />
              <span className="text-sm text-blue-700">Vision</span>
            </div>
            <p className="text-2xl font-bold text-blue-700">{visionCount}</p>
          </Card>
          <Card className="p-3 bg-purple-50 border-purple-200">
            <div className="flex items-center gap-2">
              <Image className="w-4 h-4 text-purple-600" />
              <span className="text-sm text-purple-700">Génération Image</span>
            </div>
            <p className="text-2xl font-bold text-purple-700">{imageGenCount}</p>
          </Card>
        </div>

        <Separator />

        {/* Filters */}
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher un spécialiste..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={filterCapability} onValueChange={setFilterCapability}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Filtrer par capacité" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les capacités</SelectItem>
              <SelectItem value="vision">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  Vision activée
                </div>
              </SelectItem>
              <SelectItem value="image">
                <div className="flex items-center gap-2">
                  <Image className="w-4 h-4" />
                  Génération d'images
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Delegations Table */}
        {delegationsLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <ScrollArea className="h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">Priorité</TableHead>
                  <TableHead>Spécialiste</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Capacités</TableHead>
                  <TableHead className="text-center">Actif</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDelegations.map((d) => (
                  <TableRow key={d.id} className={cn(!d.enabled && "opacity-50")}>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <GripVertical className="w-4 h-4 text-muted-foreground cursor-grab" />
                        <Input
                          type="number"
                          value={d.priority}
                          onChange={(e) =>
                            updatePriorityMutation.mutate({
                              id: d.id,
                              priority: parseInt(e.target.value) || 0,
                            })
                          }
                          className="w-16 h-8 text-center"
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Bot className="w-4 h-4 text-primary" />
                        <div>
                          <span className="font-medium">
                            {d.specialists?.prenom && (
                              <span className="text-muted-foreground">
                                {d.specialists.prenom} •{" "}
                              </span>
                            )}
                            {d.specialists?.nom}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {d.specialists?.categorie || "général"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {d.specialists && getCapabilityBadges(d.specialists)}
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch
                        checked={d.enabled}
                        onCheckedChange={(checked) =>
                          toggleDelegationMutation.mutate({ id: d.id, enabled: checked })
                        }
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => removeDelegationMutation.mutate(d.id)}
                      >
                        Retirer
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredDelegations.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Aucune délégation configurée
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        )}

        {/* Add Specialist */}
        {availableSpecialists.length > 0 && (
          <>
            <Separator />
            <div className="space-y-3">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                Ajouter un spécialiste
              </h4>
              <div className="grid grid-cols-2 gap-2 max-h-[200px] overflow-y-auto">
                {availableSpecialists.map((s) => (
                  <Button
                    key={s.id}
                    variant="outline"
                    className="justify-start h-auto py-2"
                    onClick={() => addDelegationMutation.mutate(s.id)}
                    disabled={addDelegationMutation.isPending}
                  >
                    <div className="flex items-center gap-2 w-full">
                      <Bot className="w-4 h-4 text-primary shrink-0" />
                      <div className="text-left flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {s.prenom && `${s.prenom} • `}{s.nom}
                        </p>
                        <p className="text-xs text-muted-foreground">{s.categorie}</p>
                      </div>
                      {(s.vision_enabled || s.image_generation_enabled) && (
                        <div className="flex gap-1 shrink-0">
                          {s.vision_enabled && <Eye className="w-3 h-3 text-blue-500" />}
                          {s.image_generation_enabled && <Image className="w-3 h-3 text-purple-500" />}
                        </div>
                      )}
                    </div>
                  </Button>
                ))}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
