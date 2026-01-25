import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  Wrench,
  Sparkles,
  BookOpen,
  Zap,
  Plus,
  Trash2,
  Search,
  FileText,
  Image,
  Eye,
  Calculator,
  TrendingUp,
  Mail,
  Database,
  Calendar,
  CheckCircle,
  Loader2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

const CAPABILITY_COLORS: Record<string, string> = {
  tool: "bg-blue-500",
  skill: "bg-purple-500",
  knowledge: "bg-green-500",
  action: "bg-orange-500",
};

const ICON_MAP: Record<string, React.ElementType> = {
  Search,
  FileText,
  Image,
  Eye,
  Calculator,
  TrendingUp,
  Mail,
  Database,
  Calendar,
  CheckCircle,
  Wrench,
  Sparkles,
  BookOpen,
  Zap,
};

interface DeploymentSubAgentsPanelProps {
  deploymentId: string;
  deploymentName: string;
}

export function DeploymentSubAgentsPanel({
  deploymentId,
  deploymentName,
}: DeploymentSubAgentsPanelProps) {
  const queryClient = useQueryClient();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [selectedToAdd, setSelectedToAdd] = useState<string[]>([]);

  // Fetch linked sub-agents for this deployment
  const { data: linkedSubAgents = [], isLoading } = useQuery({
    queryKey: ["deployment-sub-agents", deploymentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("deployment_sub_agents")
        .select(`
          *,
          sub_agent:sub_agents(*)
        `)
        .eq("deployment_id", deploymentId)
        .eq("is_active", true)
        .order("priority");

      if (error) throw error;
      return data || [];
    },
  });

  // Fetch all available sub-agents for adding
  const { data: allSubAgents = [] } = useQuery({
    queryKey: ["all-sub-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sub_agents")
        .select("*")
        .eq("is_active", true)
        .order("capability_type")
        .order("nom");

      if (error) throw error;
      return data || [];
    },
  });

  // Mutation to add sub-agents
  const addMutation = useMutation({
    mutationFn: async (subAgentIds: string[]) => {
      const inserts = subAgentIds.map((subAgentId) => ({
        deployment_id: deploymentId,
        sub_agent_id: subAgentId,
        is_active: true,
        priority: linkedSubAgents.length + 1,
      }));

      const { error } = await supabase
        .from("deployment_sub_agents")
        .insert(inserts);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Sous-agents ajoutés");
      queryClient.invalidateQueries({ queryKey: ["deployment-sub-agents", deploymentId] });
      setShowAddDialog(false);
      setSelectedToAdd([]);
    },
    onError: () => {
      toast.error("Erreur lors de l'ajout");
    },
  });

  // Mutation to remove a sub-agent
  const removeMutation = useMutation({
    mutationFn: async (linkId: string) => {
      const { error } = await supabase
        .from("deployment_sub_agents")
        .delete()
        .eq("id", linkId);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Sous-agent retiré");
      queryClient.invalidateQueries({ queryKey: ["deployment-sub-agents", deploymentId] });
    },
    onError: () => {
      toast.error("Erreur lors du retrait");
    },
  });

  // Filter out already linked sub-agents
  const linkedIds = new Set(linkedSubAgents.map((l: any) => l.sub_agent_id));
  const availableSubAgents = allSubAgents.filter((sa) => !linkedIds.has(sa.id));

  const getIcon = (iconName: string | null) => {
    const Icon = ICON_MAP[iconName || "Wrench"] || Wrench;
    return Icon;
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-medium">Sous-agents du déploiement</h4>
          <p className="text-sm text-muted-foreground">
            {linkedSubAgents.length} capacités liées à "{deploymentName}"
          </p>
        </div>
        <Button size="sm" onClick={() => setShowAddDialog(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Ajouter
        </Button>
      </div>

      {linkedSubAgents.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          Aucun sous-agent lié à ce déploiement
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {linkedSubAgents.map((link: any) => {
            const subAgent = Array.isArray(link.sub_agent) ? link.sub_agent[0] : link.sub_agent;
            if (!subAgent) return null;

            const IconComp = getIcon(subAgent.icon_name);
            const color = CAPABILITY_COLORS[subAgent.capability_type] || "bg-gray-500";

            return (
              <Card key={link.id} className="group hover:shadow-md transition-shadow">
                <CardContent className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-lg ${color}`}>
                        <IconComp className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{subAgent.nom}</p>
                        <Badge variant="outline" className="text-xs mt-0.5">
                          {subAgent.capability_type}
                        </Badge>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 opacity-0 group-hover:opacity-100 text-destructive"
                      onClick={() => removeMutation.mutate(link.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                  {subAgent.description && (
                    <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                      {subAgent.description}
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Ajouter des sous-agents</DialogTitle>
          </DialogHeader>

          <ScrollArea className="h-[400px] pr-4">
            <div className="space-y-2">
              {availableSubAgents.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">
                  Tous les sous-agents sont déjà liés
                </p>
              ) : (
                availableSubAgents.map((sa) => {
                  const IconComp = getIcon(sa.icon_name);
                  const color = CAPABILITY_COLORS[sa.capability_type] || "bg-gray-500";
                  const isSelected = selectedToAdd.includes(sa.id);

                  return (
                    <div
                      key={sa.id}
                      onClick={() => {
                        setSelectedToAdd((prev) =>
                          isSelected
                            ? prev.filter((id) => id !== sa.id)
                            : [...prev, sa.id]
                        );
                      }}
                      className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        isSelected ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                      }`}
                    >
                      <Checkbox checked={isSelected} />
                      <div className={`p-1.5 rounded-lg ${color}`}>
                        <IconComp className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-sm">{sa.nom}</p>
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          {sa.description || "Pas de description"}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {sa.capability_type}
                      </Badge>
                    </div>
                  );
                })
              )}
            </div>
          </ScrollArea>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => addMutation.mutate(selectedToAdd)}
              disabled={selectedToAdd.length === 0 || addMutation.isPending}
            >
              {addMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Plus className="w-4 h-4 mr-2" />
              )}
              Ajouter ({selectedToAdd.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
