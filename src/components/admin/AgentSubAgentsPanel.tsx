import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  X,
  Wrench,
  Sparkles,
  BookOpen,
  Zap,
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
  GripVertical,
} from "lucide-react";
import { useSubAgents, useAgentSubAgents, SubAgent } from "@/hooks/useSubAgents";

const CAPABILITY_COLORS: Record<string, string> = {
  tool: "bg-blue-500",
  skill: "bg-purple-500",
  knowledge: "bg-green-500",
  action: "bg-orange-500",
};

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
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

function getIconComponent(iconName: string | null) {
  return iconName && ICON_MAP[iconName] ? ICON_MAP[iconName] : Wrench;
}

interface AgentSubAgentsPanelProps {
  agentId: string | null;
  agentName?: string;
  className?: string;
}

export function AgentSubAgentsPanel({
  agentId,
  agentName,
  className,
}: AgentSubAgentsPanelProps) {
  const { subAgents, fetchSubAgents } = useSubAgents();
  const {
    linkedSubAgents,
    isLoading,
    fetchLinkedSubAgents,
    linkSubAgent,
    unlinkSubAgent,
  } = useAgentSubAgents(agentId);

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [selectedToAdd, setSelectedToAdd] = useState<string[]>([]);

  useEffect(() => {
    fetchSubAgents();
  }, [fetchSubAgents]);

  useEffect(() => {
    fetchLinkedSubAgents();
  }, [fetchLinkedSubAgents]);

  const availableSubAgents = subAgents.filter(
    (sa) => !linkedSubAgents.some((l) => l.sub_agent_id === sa.id)
  );

  const handleOpenAddDialog = () => {
    setSelectedToAdd([]);
    setIsAddDialogOpen(true);
  };

  const handleToggleSubAgent = (id: string) => {
    setSelectedToAdd((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleAddSelected = async () => {
    for (const subAgentId of selectedToAdd) {
      await linkSubAgent(subAgentId);
    }
    setIsAddDialogOpen(false);
  };

  const handleRemove = async (linkId: string) => {
    await unlinkSubAgent(linkId);
  };

  if (!agentId) {
    return (
      <div className={`text-center py-8 text-muted-foreground ${className}`}>
        Sélectionnez un agent pour gérer ses sous-agents
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="font-medium">
            Sous-agents de {agentName || "l'agent"}
          </h4>
          <p className="text-sm text-muted-foreground">
            {linkedSubAgents.length} capacité(s) assignée(s)
          </p>
        </div>
        <Button onClick={handleOpenAddDialog} size="sm" variant="outline">
          <Plus className="w-4 h-4 mr-2" />
          Ajouter
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-4 text-muted-foreground">
          Chargement...
        </div>
      ) : linkedSubAgents.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-8 text-center text-muted-foreground">
            <Wrench className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">
              Aucun sous-agent assigné.
              <br />
              Ajoutez des capacités pour enrichir cet agent.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {linkedSubAgents.map((link) => {
            const sa = link.sub_agent;
            if (!sa) return null;

            const IconComp = getIconComponent(sa.icon_name);
            const bgColor = CAPABILITY_COLORS[sa.capability_type] || "bg-gray-500";

            return (
              <Card
                key={link.id}
                className="hover:shadow-sm transition-shadow"
              >
                <CardContent className="p-3 flex items-center gap-3">
                  <GripVertical className="w-4 h-4 text-muted-foreground cursor-move" />
                  <div className={`p-2 rounded-lg ${bgColor}`}>
                    <IconComp className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{sa.nom}</span>
                      <Badge variant="outline" className="text-xs">
                        {sa.capability_type}
                      </Badge>
                    </div>
                    {sa.description && (
                      <p className="text-xs text-muted-foreground truncate">
                        {sa.description}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive"
                    onClick={() => handleRemove(link.id)}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog d'ajout */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ajouter des sous-agents</DialogTitle>
          </DialogHeader>

          <ScrollArea className="max-h-[400px]">
            {availableSubAgents.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                Tous les sous-agents sont déjà assignés.
              </p>
            ) : (
              <div className="space-y-2">
                {availableSubAgents.map((sa) => {
                  const IconComp = getIconComponent(sa.icon_name);
                  const bgColor =
                    CAPABILITY_COLORS[sa.capability_type] || "bg-gray-500";
                  const isSelected = selectedToAdd.includes(sa.id);

                  return (
                    <div
                      key={sa.id}
                      className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-primary/10 border-primary"
                          : "hover:bg-muted/50"
                      }`}
                      onClick={() => handleToggleSubAgent(sa.id)}
                    >
                      <Checkbox checked={isSelected} />
                      <div className={`p-2 rounded-lg ${bgColor}`}>
                        <IconComp className="w-4 h-4 text-white" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{sa.nom}</span>
                          <Badge variant="outline" className="text-xs">
                            {sa.capability_type}
                          </Badge>
                        </div>
                        {sa.description && (
                          <p className="text-xs text-muted-foreground">
                            {sa.description}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
              Annuler
            </Button>
            <Button
              onClick={handleAddSelected}
              disabled={selectedToAdd.length === 0}
            >
              Ajouter ({selectedToAdd.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
