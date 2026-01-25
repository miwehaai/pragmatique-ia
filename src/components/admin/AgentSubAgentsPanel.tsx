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
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
  Info,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useSubAgents, useAgentSubAgents } from "@/hooks/useSubAgents";

const CAPABILITY_COLORS: Record<string, string> = {
  tool: "bg-blue-500",
  skill: "bg-purple-500",
  knowledge: "bg-green-500",
  action: "bg-orange-500",
};

const CAPABILITY_LABELS: Record<string, string> = {
  tool: "Outil",
  skill: "Compétence",
  knowledge: "Connaissance",
  action: "Action",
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
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    fetchSubAgents();
  }, [fetchSubAgents]);

  useEffect(() => {
    fetchLinkedSubAgents();
  }, [fetchLinkedSubAgents]);

  const availableSubAgents = subAgents.filter(
    (sa) => !linkedSubAgents.some((l) => l.sub_agent_id === sa.id)
  );

  const filteredAvailable = availableSubAgents.filter((sa) => {
    const matchesSearch = searchTerm === "" || 
      sa.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sa.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = !filterType || sa.capability_type === filterType;
    return matchesSearch && matchesType;
  });

  // Group linked sub-agents by type
  const groupedLinked = linkedSubAgents.reduce((acc, link) => {
    const type = link.sub_agent?.capability_type || "other";
    if (!acc[type]) acc[type] = [];
    acc[type].push(link);
    return acc;
  }, {} as Record<string, typeof linkedSubAgents>);

  const handleOpenAddDialog = () => {
    setSelectedToAdd([]);
    setSearchTerm("");
    setFilterType(null);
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

  const typeOrder = ["tool", "skill", "action", "knowledge"];

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="font-medium">
            Sous-agents de {agentName || "l'agent"}
          </h4>
          <p className="text-sm text-muted-foreground">
            {linkedSubAgents.length} capacité(s) assignée(s) sur {subAgents.length} disponibles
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
        <div className="space-y-4">
          {typeOrder.map((type) => {
            const links = groupedLinked[type];
            if (!links || links.length === 0) return null;

            return (
              <div key={type}>
                <div className="flex items-center gap-2 mb-2">
                  <Badge className={`${CAPABILITY_COLORS[type]} text-white text-xs`}>
                    {CAPABILITY_LABELS[type] || type}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {links.length} élément(s)
                  </span>
                </div>
                <div className="space-y-1.5">
                  {links.map((link) => {
                    const sa = link.sub_agent;
                    if (!sa) return null;

                    const IconComp = getIconComponent(sa.icon_name);
                    const bgColor = CAPABILITY_COLORS[sa.capability_type] || "bg-gray-500";
                    const isExpanded = expandedId === link.id;

                    return (
                      <Card
                        key={link.id}
                        className="hover:shadow-sm transition-shadow"
                      >
                        <CardContent className="p-2.5">
                          <div className="flex items-center gap-2.5">
                            <GripVertical className="w-3.5 h-3.5 text-muted-foreground cursor-move flex-shrink-0" />
                            <div className={`p-1.5 rounded-md ${bgColor}`}>
                              <IconComp className="w-3.5 h-3.5 text-white" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <span className="font-medium text-sm">{sa.nom}</span>
                              {sa.description && (
                                <p className="text-xs text-muted-foreground truncate">
                                  {sa.description}
                                </p>
                              )}
                            </div>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => setExpandedId(isExpanded ? null : link.id)}
                                >
                                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Voir les détails</TooltipContent>
                            </Tooltip>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-destructive hover:text-destructive"
                              onClick={() => handleRemove(link.id)}
                            >
                              <X className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                          
                          {isExpanded && (
                            <div className="mt-3 pt-3 border-t space-y-2">
                              {sa.instructions && (
                                <div>
                                  <span className="text-xs font-medium text-muted-foreground">Instructions:</span>
                                  <p className="text-xs mt-0.5">{sa.instructions}</p>
                                </div>
                              )}
                              {sa.tools_config && sa.tools_config.length > 0 && (
                                <div>
                                  <span className="text-xs font-medium text-muted-foreground">Outils:</span>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {sa.tools_config.map((tool, i) => (
                                      <Badge key={i} variant="secondary" className="text-xs">
                                        {tool}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dialog d'ajout avec recherche et filtres */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Ajouter des sous-agents</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8"
              />
            </div>
            
            <div className="flex gap-1.5 flex-wrap">
              <Badge
                variant={filterType === null ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setFilterType(null)}
              >
                Tous ({availableSubAgents.length})
              </Badge>
              {Object.entries(CAPABILITY_LABELS).map(([type, label]) => {
                const count = availableSubAgents.filter(sa => sa.capability_type === type).length;
                if (count === 0) return null;
                return (
                  <Badge
                    key={type}
                    variant={filterType === type ? "default" : "outline"}
                    className={`cursor-pointer ${filterType === type ? CAPABILITY_COLORS[type] : ""}`}
                    onClick={() => setFilterType(filterType === type ? null : type)}
                  >
                    {label} ({count})
                  </Badge>
                );
              })}
            </div>
          </div>

          <ScrollArea className="max-h-[350px]">
            {filteredAvailable.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                {availableSubAgents.length === 0 
                  ? "Tous les sous-agents sont déjà assignés."
                  : "Aucun résultat pour cette recherche."}
              </p>
            ) : (
              <div className="space-y-1.5">
                {filteredAvailable.map((sa) => {
                  const IconComp = getIconComponent(sa.icon_name);
                  const bgColor = CAPABILITY_COLORS[sa.capability_type] || "bg-gray-500";
                  const isSelected = selectedToAdd.includes(sa.id);

                  return (
                    <div
                      key={sa.id}
                      className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-primary/10 border-primary"
                          : "hover:bg-muted/50"
                      }`}
                      onClick={() => handleToggleSubAgent(sa.id)}
                    >
                      <Checkbox checked={isSelected} />
                      <div className={`p-1.5 rounded-md ${bgColor}`}>
                        <IconComp className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{sa.nom}</span>
                        </div>
                        {sa.description && (
                          <p className="text-xs text-muted-foreground truncate">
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
