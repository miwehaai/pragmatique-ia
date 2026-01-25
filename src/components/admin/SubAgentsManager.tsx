import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  Plus,
  Pencil,
  Trash2,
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
} from "lucide-react";
import { useSubAgents, SubAgent } from "@/hooks/useSubAgents";

const CAPABILITY_TYPES = [
  { value: "tool", label: "Outil", icon: Wrench, color: "bg-blue-500" },
  { value: "skill", label: "Compétence", icon: Sparkles, color: "bg-purple-500" },
  { value: "knowledge", label: "Connaissance", icon: BookOpen, color: "bg-green-500" },
  { value: "action", label: "Action", icon: Zap, color: "bg-orange-500" },
];

const ICON_OPTIONS = [
  { value: "Search", icon: Search },
  { value: "FileText", icon: FileText },
  { value: "Image", icon: Image },
  { value: "Eye", icon: Eye },
  { value: "Calculator", icon: Calculator },
  { value: "TrendingUp", icon: TrendingUp },
  { value: "Mail", icon: Mail },
  { value: "Database", icon: Database },
  { value: "Calendar", icon: Calendar },
  { value: "CheckCircle", icon: CheckCircle },
  { value: "Wrench", icon: Wrench },
  { value: "Sparkles", icon: Sparkles },
];

function getIconComponent(iconName: string | null) {
  const found = ICON_OPTIONS.find((i) => i.value === iconName);
  return found ? found.icon : Wrench;
}

interface SubAgentsManagerProps {
  className?: string;
}

export function SubAgentsManager({ className }: SubAgentsManagerProps) {
  const { subAgents, isLoading, fetchSubAgents, createSubAgent, updateSubAgent, deleteSubAgent } = useSubAgents();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSubAgent, setEditingSubAgent] = useState<SubAgent | null>(null);
  const [form, setForm] = useState({
    nom: "",
    description: "",
    capability_type: "tool" as SubAgent["capability_type"],
    icon_name: "Wrench",
    instructions: "",
    tools_config: "",
  });

  useEffect(() => {
    fetchSubAgents();
  }, [fetchSubAgents]);

  const handleOpenCreate = () => {
    setEditingSubAgent(null);
    setForm({
      nom: "",
      description: "",
      capability_type: "tool",
      icon_name: "Wrench",
      instructions: "",
      tools_config: "",
    });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (subAgent: SubAgent) => {
    setEditingSubAgent(subAgent);
    setForm({
      nom: subAgent.nom,
      description: subAgent.description || "",
      capability_type: subAgent.capability_type,
      icon_name: subAgent.icon_name || "Wrench",
      instructions: subAgent.instructions || "",
      tools_config: subAgent.tools_config.join(", "),
    });
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.nom.trim()) return;

    const toolsArray = form.tools_config
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const data = {
      nom: form.nom,
      description: form.description || null,
      capability_type: form.capability_type,
      icon_name: form.icon_name,
      instructions: form.instructions || null,
      tools_config: toolsArray,
      is_active: true,
    };

    if (editingSubAgent) {
      await updateSubAgent(editingSubAgent.id, data);
    } else {
      await createSubAgent(data);
    }

    setIsDialogOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Supprimer ce sous-agent ?")) {
      await deleteSubAgent(id);
    }
  };

  const groupedSubAgents = CAPABILITY_TYPES.map((type) => ({
    ...type,
    items: subAgents.filter((sa) => sa.capability_type === type.value),
  }));

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Bibliothèque de Sous-Agents</h3>
        <Button onClick={handleOpenCreate} size="sm">
          <Plus className="w-4 h-4 mr-2" />
          Nouveau sous-agent
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">Chargement...</div>
      ) : (
        <div className="space-y-6">
          {groupedSubAgents.map((group) => (
            <div key={group.value}>
              <div className="flex items-center gap-2 mb-3">
                <Badge className={`${group.color} text-white`}>
                  <group.icon className="w-3 h-3 mr-1" />
                  {group.label}s
                </Badge>
                <span className="text-sm text-muted-foreground">
                  ({group.items.length})
                </span>
              </div>
              {group.items.length === 0 ? (
                <p className="text-sm text-muted-foreground italic ml-4">
                  Aucun sous-agent de type "{group.label}"
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {group.items.map((sa) => {
                    const IconComp = getIconComponent(sa.icon_name);
                    return (
                      <Card key={sa.id} className="hover:shadow-md transition-shadow">
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-2">
                              <div className={`p-2 rounded-lg ${group.color}`}>
                                <IconComp className="w-4 h-4 text-white" />
                              </div>
                              <CardTitle className="text-sm font-medium">
                                {sa.nom}
                              </CardTitle>
                            </div>
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => handleOpenEdit(sa)}
                              >
                                <Pencil className="w-3 h-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive"
                                onClick={() => handleDelete(sa.id)}
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="pt-0">
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {sa.description || "Pas de description"}
                          </p>
                          {sa.tools_config.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {sa.tools_config.slice(0, 3).map((tool, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {tool}
                                </Badge>
                              ))}
                              {sa.tools_config.length > 3 && (
                                <Badge variant="outline" className="text-xs">
                                  +{sa.tools_config.length - 3}
                                </Badge>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Dialog créer/éditer */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingSubAgent ? "Modifier le sous-agent" : "Nouveau sous-agent"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Nom</Label>
                <Input
                  value={form.nom}
                  onChange={(e) => setForm({ ...form, nom: e.target.value })}
                  placeholder="Ex: Recherche Web"
                />
              </div>
              <div>
                <Label>Type</Label>
                <Select
                  value={form.capability_type}
                  onValueChange={(v) =>
                    setForm({ ...form, capability_type: v as SubAgent["capability_type"] })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CAPABILITY_TYPES.map((ct) => (
                      <SelectItem key={ct.value} value={ct.value}>
                        <div className="flex items-center gap-2">
                          <ct.icon className="w-4 h-4" />
                          {ct.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Icône</Label>
              <Select
                value={form.icon_name}
                onValueChange={(v) => setForm({ ...form, icon_name: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ICON_OPTIONS.map((ico) => (
                    <SelectItem key={ico.value} value={ico.value}>
                      <div className="flex items-center gap-2">
                        <ico.icon className="w-4 h-4" />
                        {ico.value}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Description courte de la capacité"
                rows={2}
              />
            </div>

            <div>
              <Label>Instructions</Label>
              <Textarea
                value={form.instructions}
                onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                placeholder="Instructions détaillées pour utiliser cette capacité"
                rows={3}
              />
            </div>

            <div>
              <Label>Outils/Tools (séparés par virgule)</Label>
              <Input
                value={form.tools_config}
                onChange={(e) => setForm({ ...form, tools_config: e.target.value })}
                placeholder="web_search, scrape_website"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Annuler
            </Button>
            <Button onClick={handleSave} disabled={!form.nom.trim()}>
              {editingSubAgent ? "Enregistrer" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
