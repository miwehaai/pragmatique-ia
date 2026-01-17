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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  Wrench,
  Plus,
  Loader2,
  Pencil,
  Trash2,
  Check,
  X,
  AlertCircle,
  Database,
  Mail,
  Globe,
  Users,
  Bot,
  CreditCard,
  Layers,
  Cloud,
  MessageSquare,
  BarChart,
} from "lucide-react";

interface ClientToolsManagerProps {
  clientId: string;
}

interface ToolTemplate {
  id: string;
  code: string;
  nom: string;
  categorie: string;
  description: string | null;
  required_secrets: string[];
  optional_secrets: string[];
  icon_name: string;
}

interface ClientTool {
  id: string;
  client_id: string;
  template_id: string | null;
  nom: string;
  categorie: string;
  description: string | null;
  endpoint_url: string | null;
  config_public: any;
  is_configured: boolean;
  actif: boolean;
  created_at: string;
  template?: ToolTemplate;
}

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  crm: Database,
  email: Mail,
  website: Globe,
  social: Users,
  ai: Bot,
  banking: CreditCard,
  erp: Layers,
  storage: Cloud,
  communication: MessageSquare,
  analytics: BarChart,
  other: Wrench,
};

const CATEGORY_LABELS: Record<string, string> = {
  crm: "CRM",
  email: "Email",
  website: "Site Web",
  social: "Réseaux Sociaux",
  ai: "Intelligence Artificielle",
  banking: "Banque / Paiement",
  erp: "ERP",
  storage: "Stockage",
  communication: "Communication",
  analytics: "Analytics",
  other: "Autre",
};

export function ClientToolsManager({ clientId }: ClientToolsManagerProps) {
  const queryClient = useQueryClient();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [customName, setCustomName] = useState("");
  const [customDescription, setCustomDescription] = useState("");

  // Fetch tool templates
  const { data: templates = [] } = useQuery({
    queryKey: ["tool-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tool_templates")
        .select("*")
        .eq("actif", true)
        .order("categorie", { ascending: true });
      if (error) throw error;
      return data as ToolTemplate[];
    },
  });

  // Fetch client tools
  const { data: clientTools = [], isLoading } = useQuery({
    queryKey: ["client-tools", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_tools")
        .select("*, template:tool_templates(*)")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as ClientTool[];
    },
  });

  // Add tool mutation
  const addToolMutation = useMutation({
    mutationFn: async () => {
      const template = templates.find((t) => t.id === selectedTemplateId);
      if (!template) throw new Error("Template non trouvé");

      const { error } = await supabase.from("client_tools").insert({
        client_id: clientId,
        template_id: template.id,
        nom: customName || template.nom,
        categorie: template.categorie as any,
        description: customDescription || template.description,
        is_configured: false,
        actif: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-tools", clientId] });
      toast.success("Outil ajouté. Le client doit configurer les secrets.");
      handleCloseDialog();
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  // Toggle tool status
  const toggleToolMutation = useMutation({
    mutationFn: async ({ id, actif }: { id: string; actif: boolean }) => {
      const { error } = await supabase
        .from("client_tools")
        .update({ actif, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-tools", clientId] });
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  // Delete tool mutation
  const deleteToolMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("client_tools").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-tools", clientId] });
      toast.success("Outil supprimé");
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  const handleCloseDialog = () => {
    setShowAddDialog(false);
    setSelectedTemplateId("");
    setCustomName("");
    setCustomDescription("");
  };

  // Group tools by category
  const toolsByCategory = clientTools.reduce((acc, tool) => {
    const cat = tool.categorie;
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(tool);
    return acc;
  }, {} as Record<string, ClientTool[]>);

  // Get already added template IDs
  const addedTemplateIds = new Set(clientTools.map((t) => t.template_id));

  // Available templates (not yet added)
  const availableTemplates = templates.filter((t) => !addedTemplateIds.has(t.id));

  // Group available templates by category
  const templatesByCategory = availableTemplates.reduce((acc, template) => {
    const cat = template.categorie;
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(template);
    return acc;
  }, {} as Record<string, ToolTemplate[]>);

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Outils Métier</h3>
          <p className="text-sm text-muted-foreground">
            Outils et intégrations disponibles pour ce client
          </p>
        </div>
        <Button onClick={() => setShowAddDialog(true)} disabled={availableTemplates.length === 0}>
          <Plus className="w-4 h-4 mr-2" />
          Ajouter un outil
        </Button>
      </div>

      {/* Info card about security */}
      <Card className="bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800">
        <CardContent className="pt-4">
          <div className="flex gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-amber-800 dark:text-amber-200">
                Sécurité des secrets
              </p>
              <p className="text-sm text-amber-700 dark:text-amber-300">
                Les clés API et mots de passe sont gérés exclusivement par l'administrateur client.
                Vous ne pouvez voir que le statut de configuration, pas les valeurs.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : clientTools.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <Wrench className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>Aucun outil configuré pour ce client</p>
            <Button variant="outline" className="mt-4" onClick={() => setShowAddDialog(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Ajouter le premier outil
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Outil</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Secrets requis</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Actif</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clientTools.map((tool) => {
                  const IconComponent = CATEGORY_ICONS[tool.categorie] || Wrench;
                  const requiredSecrets = tool.template?.required_secrets || [];
                  
                  return (
                    <TableRow key={tool.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                            <IconComponent className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">{tool.nom}</p>
                            <p className="text-sm text-muted-foreground line-clamp-1">
                              {tool.description || "Pas de description"}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {CATEGORY_LABELS[tool.categorie] || tool.categorie}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {requiredSecrets.slice(0, 2).map((secret) => (
                            <Badge key={secret} variant="secondary" className="text-xs">
                              {secret}
                            </Badge>
                          ))}
                          {requiredSecrets.length > 2 && (
                            <Badge variant="secondary" className="text-xs">
                              +{requiredSecrets.length - 2}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {tool.is_configured ? (
                          <Badge variant="default" className="bg-green-600">
                            <Check className="w-3 h-3 mr-1" />
                            Configuré
                          </Badge>
                        ) : (
                          <Badge variant="destructive">
                            <X className="w-3 h-3 mr-1" />
                            Non configuré
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={tool.actif}
                          onCheckedChange={(checked) =>
                            toggleToolMutation.mutate({ id: tool.id, actif: checked })
                          }
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          onClick={() => {
                            if (confirm("Supprimer cet outil ?")) {
                              deleteToolMutation.mutate(tool.id);
                            }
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
          </CardContent>
        </Card>
      )}

      {/* Add Tool Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ajouter un outil</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Sélectionner un outil</Label>
              <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choisir un outil..." />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(templatesByCategory).map(([category, catTemplates]) => (
                    <div key={category}>
                      <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase">
                        {CATEGORY_LABELS[category] || category}
                      </div>
                      {catTemplates.map((template) => {
                        const IconComponent = CATEGORY_ICONS[template.categorie] || Wrench;
                        return (
                          <SelectItem key={template.id} value={template.id}>
                            <div className="flex items-center gap-2">
                              <IconComponent className="w-4 h-4" />
                              <span>{template.nom}</span>
                            </div>
                          </SelectItem>
                        );
                      })}
                    </div>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedTemplate && (
              <>
                <div className="p-4 bg-muted/50 rounded-lg space-y-3">
                  <p className="text-sm">{selectedTemplate.description}</p>
                  <div>
                    <p className="text-sm font-medium mb-1">Secrets requis :</p>
                    <div className="flex flex-wrap gap-1">
                      {selectedTemplate.required_secrets.map((secret) => (
                        <Badge key={secret} variant="secondary">
                          {secret}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  {selectedTemplate.optional_secrets.length > 0 && (
                    <div>
                      <p className="text-sm font-medium mb-1">Secrets optionnels :</p>
                      <div className="flex flex-wrap gap-1">
                        {selectedTemplate.optional_secrets.map((secret) => (
                          <Badge key={secret} variant="outline">
                            {secret}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Nom personnalisé (optionnel)</Label>
                  <Input
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={selectedTemplate.nom}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Description personnalisée (optionnel)</Label>
                  <Textarea
                    value={customDescription}
                    onChange={(e) => setCustomDescription(e.target.value)}
                    placeholder={selectedTemplate.description || ""}
                    rows={2}
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>
              Annuler
            </Button>
            <Button
              onClick={() => addToolMutation.mutate()}
              disabled={addToolMutation.isPending || !selectedTemplateId}
            >
              {addToolMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Ajouter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
