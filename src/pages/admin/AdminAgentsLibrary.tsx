import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Bot,
  Plus,
  Loader2,
  Pencil,
  Trash2,
  Copy,
  Library,
  Sparkles,
  Users,
  BarChart,
  MessageSquare,
  Search,
  Building,
  Globe,
  Eye,
  Image as ImageIcon,
  UserCheck,
  Wand2,
  RefreshCw,
} from "lucide-react";
import { AIAgentDesignerDialog } from "@/components/admin/AIAgentDesignerDialog";
import { syncAgentToDeployments } from "@/hooks/useTemplateSyncToDeployments";

interface LibraryAgent {
  id: string;
  nom: string;
  nom_agent: string | null;
  prenom: string | null;
  description: string | null;
  categorie: string | null;
  mission: string | null;
  instructions: string | null;
  limites: string | null;
  sources_donnees: string | null;
  role_crewai: string | null;
  goal_crewai: string | null;
  backstory_crewai: string | null;
  tools_crewai: any;
  allow_delegation: boolean | null;
  max_iter: number | null;
  max_rpm: number | null;
  config_crewai: any;
  version: string | null;
  est_public: boolean | null;
  usage_type: string | null;
  icon_name: string | null;
  created_at: string;
  updated_at: string;
}

const AGENT_CATEGORIES = [
  { value: "assistant", label: "Assistant", icon: MessageSquare },
  { value: "analyste", label: "Analyste", icon: BarChart },
  { value: "commercial", label: "Commercial", icon: Users },
  { value: "support", label: "Support Client", icon: MessageSquare },
  { value: "rh", label: "Ressources Humaines", icon: Users },
  { value: "finance", label: "Finance", icon: BarChart },
  { value: "marketing", label: "Marketing", icon: Sparkles },
  { value: "technique", label: "Technique", icon: Bot },
  { value: "autre", label: "Autre", icon: Bot },
];

// Suggestions de ton pour l'IA
const TONE_SUGGESTIONS = [
  "Professionnel et courtois",
  "Amical et décontracté",
  "Expert et technique",
  "Empathique et patient",
  "Dynamique et enthousiaste",
  "Formel et précis",
];

// Suggestions de traits de personnalité
const PERSONALITY_SUGGESTIONS = [
  "Proactif - propose des solutions sans attendre",
  "Méthodique - structuré et organisé",
  "Créatif - pense différemment",
  "Analytique - basé sur les données",
  "Pragmatique - orienté résultats",
  "Pédagogue - explique clairement",
];

const DEFAULT_FORM = {
  nom_agent: "",
  prenom: "",
  description: "",
  categorie: "assistant",
  mission: "",
  instructions: "",
  limites: "",
  sources_donnees: "",
  role_crewai: "",
  goal_crewai: "",
  backstory_crewai: "",
  // Nouveaux champs pour la personnalité de l'IA
  tone: "",
  personality_traits: [] as string[],
  communication_style: "",
  expertise_domain: "",
  tools_crewai: [],
  allow_delegation: false,
  max_iter: 15,
  max_rpm: null as number | null,
  config_crewai: {},
  version: "1.0",
  est_public: true,
  usage_type: "both" as "internal" | "client" | "both",
  icon_name: "Bot",
  // Multimodal capabilities
  vision_enabled: false,
  vision_model: "blackllava:latest",
  vision_instructions: "",
  image_generation_enabled: false,
  comfyui_workflows: ["txt2img"] as string[],
  default_image_style: "",
  image_quality_preset: "balanced",
  requires_human_validation: false,
  validation_types: [] as string[],
};

const VISION_MODELS = [
  { value: "blackllava:latest", label: "BlackLLaVa (recommandé)" },
  { value: "llava:13b", label: "LLaVa 13B" },
  { value: "moondream", label: "Moondream (léger)" },
  { value: "bakllava", label: "BakLLaVa" },
];

const COMFYUI_WORKFLOWS = [
  { value: "txt2img", label: "Text to Image" },
  { value: "img2img", label: "Image to Image" },
  { value: "inpainting", label: "Inpainting" },
  { value: "upscale", label: "Upscale" },
];

const IMAGE_QUALITY_PRESETS = [
  { value: "draft", label: "Brouillon (rapide)" },
  { value: "balanced", label: "Équilibré" },
  { value: "high", label: "Haute qualité" },
  { value: "ultra", label: "Ultra (lent)" },
];

const VALIDATION_TYPES = [
  { value: "image_generation", label: "Images générées" },
  { value: "document_creation", label: "Documents" },
  { value: "external_action", label: "Actions externes" },
];

export default function AdminAgentsLibrary() {
  const queryClient = useQueryClient();
  const [showEditor, setShowEditor] = useState(false);
  const [showAIDesigner, setShowAIDesigner] = useState(false);
  const [editingAgent, setEditingAgent] = useState<LibraryAgent | null>(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [usageFilter, setUsageFilter] = useState<string>("all");
  const [isSyncing, setIsSyncing] = useState(false);

  // Open AI Designer for editing
  const handleOpenAIDesigner = (agent?: LibraryAgent) => {
    setEditingAgent(agent || null);
    setShowAIDesigner(true);
  };

  // Handle agent created/updated from AI Designer
  const handleAgentFromDesigner = async (agentDesign: any) => {
    const agentName = agentDesign.nom_agent || agentDesign.nom;
    if (!agentName?.trim()) {
      toast.error("Le nom de l'agent est requis");
      return;
    }
    
    const dataToSave = {
      nom: agentName,
      nom_agent: agentName,
      prenom: agentDesign.prenom || null,
      description: agentDesign.description || null,
      categorie: agentDesign.categorie || "assistant",
      mission: agentDesign.mission || null,
      instructions: agentDesign.instructions || null,
      limites: agentDesign.limites || null,
      sources_donnees: agentDesign.sources_donnees || null,
      role_crewai: agentDesign.role_crewai || null,
      goal_crewai: agentDesign.goal_crewai || null,
      backstory_crewai: agentDesign.backstory_crewai || null,
      allow_delegation: agentDesign.allow_delegation || false,
      max_iter: agentDesign.max_iter || 15,
      max_rpm: agentDesign.max_rpm || null,
      version: agentDesign.version || "1.0",
      usage_type: agentDesign.usage_type || "both",
      config_crewai: agentDesign.personality || {},
      tools_crewai: agentDesign.tools?.map((t: any) => t.id || t) || [],
      // Nouveaux champs JSONB pour cohérence avec AgentUnifiedEditor
      agent_type: "specialist",
      use_memory: true,
      memory_type: "hybrid",
      memory_config: { max_context_tokens: 8000, retention_days: 90, type: "hybrid" },
      memory_sharing: "private",
      learning_enabled: true,
      learning_config: { auto_improve: true, track_success_patterns: true },
      modalities: ["text"],
      workflow_config: {
        process_type: "sequential",
        steps: ["planification", "execution", "verification", "refinement", "output"],
        allow_loops: true,
        max_iterations: 3,
        human_in_the_loop: false,
        delegation_enabled: agentDesign.allow_delegation || false,
      },
      deployment_config: {
        environment: "sovereign",
        concurrency_limit: 2,
        auto_scaling: false,
        versioning_enabled: true,
        rollback_enabled: true,
      },
      guardrails_config: {
        forbidden_actions: [],
        confidence_threshold: 0.8,
        require_human_validation: false,
        mandatory_logs: true,
        max_autonomous_actions: 5,
      },
    };

    try {
      if (agentDesign.id) {
        const { error } = await supabase.from("agents").update({ ...dataToSave, updated_at: new Date().toISOString() }).eq("id", agentDesign.id);
        if (error) throw error;
        
        // Sync template changes to all active deployments
        await syncAgentToDeployments(agentDesign.id, dataToSave, { silent: false });
        toast.success("Agent mis à jour");
      } else {
        const { error } = await supabase.from("agents").insert(dataToSave);
        if (error) throw error;
        toast.success("Agent créé avec succès !");
      }
      queryClient.invalidateQueries({ queryKey: ["agents-library"] });
    } catch (error: any) {
      console.error("Erreur sauvegarde agent:", error);
      toast.error(error.message || "Erreur lors de la sauvegarde");
    }
  };

  // Fetch library agents
  const { data: agents = [], isLoading } = useQuery({
    queryKey: ["agents-library"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as LibraryAgent[];
    },
  });

  // Create/Update mutation with sync to deployments
  const saveMutation = useMutation({
    mutationFn: async (data: Omit<typeof form, 'tone' | 'personality_traits' | 'communication_style' | 'expertise_domain'> & { nom?: string }) => {
      const saveData = { ...data, nom: data.nom_agent, nom_agent: data.nom_agent };
      if (editingAgent) {
        const { error } = await supabase
          .from("agents")
          .update({
            ...saveData,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingAgent.id);
        if (error) throw error;
        
        // Sync template changes to all active deployments
        await syncAgentToDeployments(editingAgent.id, saveData, { silent: false });
      } else {
        const { error } = await supabase.from("agents").insert(saveData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents-library"] });
      toast.success(editingAgent ? "Agent mis à jour" : "Agent créé dans la bibliothèque");
      handleCloseEditor();
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de la sauvegarde");
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents-library"] });
      toast.success("Agent supprimé de la bibliothèque");
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de la suppression");
    },
  });

  // Duplicate mutation
  const duplicateMutation = useMutation({
    mutationFn: async (agent: LibraryAgent) => {
      const { id, created_at, updated_at, ...rest } = agent;
      const agentName = agent.nom_agent || agent.nom;
      const { error } = await supabase.from("agents").insert({
        ...rest,
        nom: `${agentName} (copie)`,
        nom_agent: `${agentName} (copie)`,
        version: "1.0",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents-library"] });
      toast.success("Agent dupliqué");
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de la duplication");
    },
  });

  const handleOpenEditor = (agent?: LibraryAgent) => {
    if (agent) {
      setEditingAgent(agent);
      // Extraire les infos de personnalité du config_crewai si présentes
      const configData = agent.config_crewai || {};
      const agentName = agent.nom_agent || agent.nom;
      setForm({
        nom_agent: agentName,
        prenom: agent.prenom || "",
        description: agent.description || "",
        categorie: agent.categorie || "assistant",
        mission: agent.mission || "",
        instructions: agent.instructions || "",
        limites: agent.limites || "",
        sources_donnees: agent.sources_donnees || "",
        role_crewai: agent.role_crewai || "",
        goal_crewai: agent.goal_crewai || "",
        backstory_crewai: agent.backstory_crewai || "",
        tone: configData.tone || "",
        personality_traits: configData.personality_traits || [],
        communication_style: configData.communication_style || "",
        expertise_domain: configData.expertise_domain || "",
        tools_crewai: agent.tools_crewai || [],
        allow_delegation: agent.allow_delegation ?? false,
        max_iter: agent.max_iter ?? 15,
        max_rpm: agent.max_rpm,
        config_crewai: agent.config_crewai || {},
        version: agent.version || "1.0",
        est_public: agent.est_public ?? true,
        usage_type: (agent.usage_type as "internal" | "client" | "both") || "both",
        icon_name: agent.icon_name || "Bot",
        // Multimodal fields - extract from agent or config
        vision_enabled: (agent as any).vision_enabled ?? false,
        vision_model: (agent as any).vision_model || "blackllava:latest",
        vision_instructions: (agent as any).vision_instructions || "",
        image_generation_enabled: (agent as any).image_generation_enabled ?? false,
        comfyui_workflows: (agent as any).comfyui_workflows || ["txt2img"],
        default_image_style: (agent as any).default_image_style || "",
        image_quality_preset: (agent as any).image_quality_preset || "balanced",
        requires_human_validation: (agent as any).requires_human_validation ?? false,
        validation_types: (agent as any).validation_types || [],
      });
    } else {
      setEditingAgent(null);
      setForm(DEFAULT_FORM);
    }
    setShowEditor(true);
  };

  const handleCloseEditor = () => {
    setShowEditor(false);
    setEditingAgent(null);
    setForm(DEFAULT_FORM);
  };

  const handleSubmit = () => {
    if (!form.nom_agent.trim()) {
      toast.error("Le nom de l'agent est requis");
      return;
    }
    // Fusionner les infos de personnalité dans config_crewai
    const dataToSave = {
      nom_agent: form.nom_agent,
      prenom: form.prenom,
      description: form.description,
      categorie: form.categorie,
      mission: form.mission,
      instructions: form.instructions,
      limites: form.limites,
      sources_donnees: form.sources_donnees,
      role_crewai: form.role_crewai,
      goal_crewai: form.goal_crewai,
      backstory_crewai: form.backstory_crewai,
      tools_crewai: form.tools_crewai,
      allow_delegation: form.allow_delegation,
      max_iter: form.max_iter,
      max_rpm: form.max_rpm,
      config_crewai: {
        ...form.config_crewai,
        tone: form.tone,
        personality_traits: form.personality_traits,
        communication_style: form.communication_style,
        expertise_domain: form.expertise_domain,
      },
      version: form.version,
      est_public: form.est_public,
      usage_type: form.usage_type,
      icon_name: form.icon_name,
      // Multimodal fields
      vision_enabled: form.vision_enabled,
      vision_model: form.vision_model,
      vision_instructions: form.vision_instructions,
      image_generation_enabled: form.image_generation_enabled,
      comfyui_workflows: form.comfyui_workflows,
      default_image_style: form.default_image_style,
      image_quality_preset: form.image_quality_preset,
      requires_human_validation: form.requires_human_validation,
      validation_types: form.validation_types,
    };
    saveMutation.mutate(dataToSave as any);
  };

  // Filtered agents
  const filteredAgents = agents.filter((agent) => {
    const agentName = agent.nom_agent || agent.nom || "";
    const matchesSearch =
      agentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      agent.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === "all" || agent.categorie === categoryFilter;
    const matchesUsage = usageFilter === "all" || agent.usage_type === usageFilter;
    return matchesSearch && matchesCategory && matchesUsage;
  });

  const getCategoryBadge = (categorie: string | null) => {
    const cat = AGENT_CATEGORIES.find((c) => c.value === categorie);
    return (
      <Badge variant="outline" className="gap-1">
        {cat?.icon && <cat.icon className="w-3 h-3" />}
        {cat?.label || categorie || "Non défini"}
      </Badge>
    );
  };

  const getUsageBadge = (usage_type: string | null) => {
    switch (usage_type) {
      case "internal":
        return (
          <Badge variant="outline" className="gap-1 bg-purple-50 text-purple-700 border-purple-200">
            <Building className="w-3 h-3" />
            Interne
          </Badge>
        );
      case "client":
        return (
          <Badge variant="outline" className="gap-1 bg-blue-50 text-blue-700 border-blue-200">
            <Users className="w-3 h-3" />
            Clients
          </Badge>
        );
      case "both":
      default:
        return (
          <Badge variant="default" className="gap-1">
            <Globe className="w-3 h-3" />
            Tous
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <Library className="w-6 h-6" />
            Bibliothèque d'Agents IA
          </h1>
          <p className="text-muted-foreground">
            Créez et gérez vos modèles d'agents réutilisables
          </p>
        </div>
        <Button onClick={() => handleOpenEditor()}>
          <Plus className="w-4 h-4 mr-2" />
          Nouvel agent
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Total agents</span>
            </div>
            <p className="text-2xl font-bold">{agents.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Building className="w-4 h-4 text-purple-500" />
              <span className="text-sm text-muted-foreground">Internes</span>
            </div>
            <p className="text-2xl font-bold">
              {agents.filter((a) => a.usage_type === "internal" || a.usage_type === "both").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-500" />
              <span className="text-sm text-muted-foreground">Clients</span>
            </div>
            <p className="text-2xl font-bold">
              {agents.filter((a) => a.usage_type === "client" || a.usage_type === "both").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-green-500" />
              <span className="text-sm text-muted-foreground">Partagés</span>
            </div>
            <p className="text-2xl font-bold">
              {agents.filter((a) => a.usage_type === "both").length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un agent..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="Catégorie" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes catégories</SelectItem>
                {AGENT_CATEGORIES.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value}>
                    {cat.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={usageFilter} onValueChange={setUsageFilter}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="Usage" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous usages</SelectItem>
                <SelectItem value="internal">
                  <div className="flex items-center gap-2">
                    <Building className="w-3 h-3" />
                    Interne
                  </div>
                </SelectItem>
                <SelectItem value="client">
                  <div className="flex items-center gap-2">
                    <Users className="w-3 h-3" />
                    Clients
                  </div>
                </SelectItem>
                <SelectItem value="both">
                  <div className="flex items-center gap-2">
                    <Globe className="w-3 h-3" />
                    Interne + Clients
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Agents List */}
      <Card>
        <CardHeader>
          <CardTitle>Agents disponibles ({filteredAgents.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : filteredAgents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Library className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Aucun agent dans la bibliothèque</p>
              <Button variant="outline" className="mt-4" onClick={() => handleOpenEditor()}>
                <Plus className="w-4 h-4 mr-2" />
                Créer le premier agent
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Usage</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Créé le</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAgents.map((agent) => (
                  <TableRow key={agent.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <Bot className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{agent.nom_agent}</p>
                          <p className="text-sm text-muted-foreground line-clamp-1">
                            {agent.description || agent.mission || "Pas de description"}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{getCategoryBadge(agent.categorie)}</TableCell>
                    <TableCell>{getUsageBadge(agent.usage_type)}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">v{agent.version}</Badge>
                    </TableCell>
                    <TableCell>
                      {format(new Date(agent.created_at), "dd/MM/yyyy", { locale: fr })}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenAIDesigner(agent)}
                          title="Modifier avec l'IA"
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => duplicateMutation.mutate(agent)}
                          title="Dupliquer"
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (confirm("Supprimer cet agent de la bibliothèque ?")) {
                              deleteMutation.mutate(agent.id);
                            }
                          }}
                          title="Supprimer"
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Editor Dialog */}
      <Dialog open={showEditor} onOpenChange={setShowEditor}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingAgent ? "Modifier l'agent" : "Créer un agent dans la bibliothèque"}
            </DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="general" className="mt-4">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="general">Général</TabsTrigger>
              <TabsTrigger value="personality">Personnalité IA</TabsTrigger>
              <TabsTrigger value="multimodal" className="gap-1">
                <Wand2 className="w-3 h-3" />
                Multimodal
              </TabsTrigger>
              <TabsTrigger value="crewai">CrewAI</TabsTrigger>
              <TabsTrigger value="advanced">Avancé</TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="space-y-4 mt-4">
              <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Prénom de l'agent</Label>
                  <Input
                    value={form.prenom}
                    onChange={(e) => setForm({ ...form, prenom: e.target.value })}
                    placeholder="Ex: Sophie, Max..."
                  />
                  <p className="text-xs text-muted-foreground">Donne une identité à l'agent</p>
                </div>
                <div className="space-y-2">
                  <Label>Nom / Fonction *</Label>
                  <Input
                    value={form.nom_agent}
                    onChange={(e) => setForm({ ...form, nom_agent: e.target.value })}
                    placeholder="Ex: Assistant Commercial"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Catégorie</Label>
                  <Select
                    value={form.categorie}
                    onValueChange={(value) => setForm({ ...form, categorie: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {AGENT_CATEGORIES.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Description courte de l'agent..."
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label>Mission</Label>
                <Textarea
                  value={form.mission}
                  onChange={(e) => setForm({ ...form, mission: e.target.value })}
                  placeholder="Quelle est la mission principale de cet agent ?"
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label>Instructions</Label>
                <Textarea
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                  placeholder="Instructions détaillées pour l'agent..."
                  rows={4}
                />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Limites</Label>
                  <Textarea
                    value={form.limites}
                    onChange={(e) => setForm({ ...form, limites: e.target.value })}
                    placeholder="Ce que l'agent ne doit PAS faire..."
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Sources de données</Label>
                  <Textarea
                    value={form.sources_donnees}
                    onChange={(e) => setForm({ ...form, sources_donnees: e.target.value })}
                    placeholder="Données auxquelles l'agent a accès..."
                    rows={3}
                  />
                </div>
              </div>
            </TabsContent>

            {/* Nouvel onglet Personnalité IA */}
            <TabsContent value="personality" className="space-y-4 mt-4">
              <div className="bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-950/30 dark:to-blue-950/30 p-4 rounded-lg border border-purple-100 dark:border-purple-900">
                <h3 className="font-medium flex items-center gap-2 mb-2">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  Personnalité de l'Agent IA
                </h3>
                <p className="text-sm text-muted-foreground">
                  Définissez le caractère et le style de communication de votre agent pour des interactions plus naturelles et cohérentes.
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Ton de communication</Label>
                  <Select
                    value={form.tone}
                    onValueChange={(value) => setForm({ ...form, tone: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un ton" />
                    </SelectTrigger>
                    <SelectContent>
                      {TONE_SUGGESTIONS.map((tone) => (
                        <SelectItem key={tone} value={tone}>
                          {tone}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Comment l'agent s'exprime-t-il ?
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Domaine d'expertise</Label>
                  <Input
                    value={form.expertise_domain}
                    onChange={(e) => setForm({ ...form, expertise_domain: e.target.value })}
                    placeholder="Ex: Marketing digital, Finance, RH..."
                  />
                  <p className="text-xs text-muted-foreground">
                    Dans quel domaine l'agent est-il spécialisé ?
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Traits de personnalité</Label>
                <div className="flex flex-wrap gap-2">
                  {PERSONALITY_SUGGESTIONS.map((trait) => {
                    const isSelected = form.personality_traits.includes(trait);
                    return (
                      <Badge
                        key={trait}
                        variant={isSelected ? "default" : "outline"}
                        className={`cursor-pointer transition-all ${
                          isSelected 
                            ? "bg-primary text-primary-foreground" 
                            : "hover:bg-primary/10"
                        }`}
                        onClick={() => {
                          if (isSelected) {
                            setForm({
                              ...form,
                              personality_traits: form.personality_traits.filter((t) => t !== trait),
                            });
                          } else {
                            setForm({
                              ...form,
                              personality_traits: [...form.personality_traits, trait],
                            });
                          }
                        }}
                      >
                        {isSelected && "✓ "}
                        {trait}
                      </Badge>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  Cliquez pour sélectionner les traits qui caractérisent l'agent
                </p>
              </div>

              <div className="space-y-2">
                <Label>Style de communication</Label>
                <Textarea
                  value={form.communication_style}
                  onChange={(e) => setForm({ ...form, communication_style: e.target.value })}
                  placeholder="Ex: Utilise des exemples concrets, pose des questions de clarification, structure ses réponses en points..."
                  rows={3}
                />
                <p className="text-xs text-muted-foreground">
                  Décrivez comment l'agent structure et présente ses réponses
                </p>
              </div>

              <div className="space-y-2">
                <Label>Backstory / Histoire de l'agent</Label>
                <Textarea
                  value={form.backstory_crewai}
                  onChange={(e) => setForm({ ...form, backstory_crewai: e.target.value })}
                  placeholder="Ex: Vous êtes un expert en marketing digital avec 15 ans d'expérience dans le secteur B2B. Vous avez travaillé avec des startups et des grandes entreprises..."
                  rows={4}
                />
                <p className="text-xs text-muted-foreground">
                  Le contexte et l'histoire qui définissent l'identité de l'agent
                </p>
              </div>

              {/* Aperçu de la personnalité */}
              {(form.tone || form.personality_traits.length > 0 || form.communication_style) && (
                <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                  <h4 className="text-sm font-medium">Aperçu de la personnalité</h4>
                  <div className="text-sm space-y-1">
                    {form.prenom && <p>👤 <strong>{form.prenom}</strong> - {form.nom_agent}</p>}
                    {form.tone && <p>🗣️ Ton : {form.tone}</p>}
                    {form.expertise_domain && <p>🎯 Expertise : {form.expertise_domain}</p>}
                    {form.personality_traits.length > 0 && (
                      <p>✨ Traits : {form.personality_traits.join(", ")}</p>
                    )}
                    {form.communication_style && <p>💬 Style : {form.communication_style}</p>}
                  </div>
                </div>
              )}
            </TabsContent>

            {/* Nouvel onglet Multimodal */}
            <TabsContent value="multimodal" className="space-y-4 mt-4">
              <div className="bg-gradient-to-r from-pink-50 to-purple-50 dark:from-pink-950/30 dark:to-purple-950/30 p-4 rounded-lg border border-pink-100 dark:border-pink-900">
                <h3 className="font-medium flex items-center gap-2 mb-2">
                  <Wand2 className="w-4 h-4 text-pink-600" />
                  Capacités Multimodales
                </h3>
                <p className="text-sm text-muted-foreground">
                  Activez l'analyse d'images (vision) et la génération d'images pour cet agent.
                </p>
              </div>

              {/* Vision / Analyse d'images */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Eye className="w-4 h-4 text-blue-500" />
                    Analyse d'images (Vision)
                  </CardTitle>
                  <CardDescription>
                    Permet à l'agent d'analyser et comprendre les images
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label>Activer la vision</Label>
                    <Switch
                      checked={form.vision_enabled}
                      onCheckedChange={(checked) => setForm({ ...form, vision_enabled: checked })}
                    />
                  </div>

                  {form.vision_enabled && (
                    <>
                      <div className="space-y-2">
                        <Label>Modèle de vision</Label>
                        <Select
                          value={form.vision_model}
                          onValueChange={(value) => setForm({ ...form, vision_model: value })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {VISION_MODELS.map((model) => (
                              <SelectItem key={model.value} value={model.value}>
                                {model.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label>Instructions spécifiques pour la vision</Label>
                        <Textarea
                          value={form.vision_instructions}
                          onChange={(e) => setForm({ ...form, vision_instructions: e.target.value })}
                          placeholder="Ex: Analyse les graphiques et extrais les données clés, identifie les éléments visuels importants..."
                          rows={3}
                        />
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Génération d'images */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-pink-500" />
                    Génération d'images
                  </CardTitle>
                  <CardDescription>
                    Permet à l'agent de créer des images via ComfyUI
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label>Activer la génération</Label>
                    <Switch
                      checked={form.image_generation_enabled}
                      onCheckedChange={(checked) => setForm({ ...form, image_generation_enabled: checked })}
                    />
                  </div>

                  {form.image_generation_enabled && (
                    <>
                      <div className="space-y-2">
                        <Label>Workflows disponibles</Label>
                        <div className="flex flex-wrap gap-2">
                          {COMFYUI_WORKFLOWS.map((wf) => {
                            const isSelected = form.comfyui_workflows.includes(wf.value);
                            return (
                              <Badge
                                key={wf.value}
                                variant={isSelected ? "default" : "outline"}
                                className="cursor-pointer"
                                onClick={() => {
                                  if (isSelected) {
                                    setForm({
                                      ...form,
                                      comfyui_workflows: form.comfyui_workflows.filter((w) => w !== wf.value),
                                    });
                                  } else {
                                    setForm({
                                      ...form,
                                      comfyui_workflows: [...form.comfyui_workflows, wf.value],
                                    });
                                  }
                                }}
                              >
                                {isSelected && "✓ "}
                                {wf.label}
                              </Badge>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Style par défaut</Label>
                          <Input
                            value={form.default_image_style}
                            onChange={(e) => setForm({ ...form, default_image_style: e.target.value })}
                            placeholder="Ex: style professionnel, minimaliste..."
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Qualité</Label>
                          <Select
                            value={form.image_quality_preset}
                            onValueChange={(value) => setForm({ ...form, image_quality_preset: value })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {IMAGE_QUALITY_PRESETS.map((preset) => (
                                <SelectItem key={preset.value} value={preset.value}>
                                  {preset.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Validation humaine */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-green-500" />
                    Validation humaine
                  </CardTitle>
                  <CardDescription>
                    Requiert une approbation avant l'envoi du contenu généré
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Requiert validation</Label>
                      <p className="text-xs text-muted-foreground">
                        Les contenus générés devront être approuvés
                      </p>
                    </div>
                    <Switch
                      checked={form.requires_human_validation}
                      onCheckedChange={(checked) => setForm({ ...form, requires_human_validation: checked })}
                    />
                  </div>

                  {form.requires_human_validation && (
                    <div className="space-y-2">
                      <Label>Types à valider</Label>
                      <div className="flex flex-wrap gap-2">
                        {VALIDATION_TYPES.map((type) => {
                          const isSelected = form.validation_types.includes(type.value);
                          return (
                            <Badge
                              key={type.value}
                              variant={isSelected ? "default" : "outline"}
                              className="cursor-pointer"
                              onClick={() => {
                                if (isSelected) {
                                  setForm({
                                    ...form,
                                    validation_types: form.validation_types.filter((t) => t !== type.value),
                                  });
                                } else {
                                  setForm({
                                    ...form,
                                    validation_types: [...form.validation_types, type.value],
                                  });
                                }
                              }}
                            >
                              {isSelected && "✓ "}
                              {type.label}
                            </Badge>
                          );
                        })}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Si aucun type n'est sélectionné, tous seront validés
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Aperçu des capacités */}
              {(form.vision_enabled || form.image_generation_enabled) && (
                <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                  <h4 className="text-sm font-medium">Capacités multimodales actives</h4>
                  <div className="flex flex-wrap gap-2">
                    {form.vision_enabled && (
                      <Badge variant="secondary" className="gap-1">
                        <Eye className="w-3 h-3" />
                        Vision ({form.vision_model.split(":")[0]})
                      </Badge>
                    )}
                    {form.image_generation_enabled && (
                      <Badge variant="secondary" className="gap-1">
                        <ImageIcon className="w-3 h-3" />
                        Génération ({form.comfyui_workflows.join(", ")})
                      </Badge>
                    )}
                    {form.requires_human_validation && (
                      <Badge variant="secondary" className="gap-1">
                        <UserCheck className="w-3 h-3" />
                        Validation requise
                      </Badge>
                    )}
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="crewai" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Rôle (CrewAI)</Label>
                <Input
                  value={form.role_crewai}
                  onChange={(e) => setForm({ ...form, role_crewai: e.target.value })}
                  placeholder="Ex: Senior Research Analyst"
                />
              </div>

              <div className="space-y-2">
                <Label>Objectif / Goal (CrewAI)</Label>
                <Textarea
                  value={form.goal_crewai}
                  onChange={(e) => setForm({ ...form, goal_crewai: e.target.value })}
                  placeholder="Ex: Uncover cutting-edge developments in AI and data science"
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label>Backstory (CrewAI)</Label>
                <Textarea
                  value={form.backstory_crewai}
                  onChange={(e) => setForm({ ...form, backstory_crewai: e.target.value })}
                  placeholder="L'histoire et le contexte de l'agent..."
                  rows={4}
                />
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Max Iterations</Label>
                  <Input
                    type="number"
                    value={form.max_iter}
                    onChange={(e) => setForm({ ...form, max_iter: parseInt(e.target.value) || 15 })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Max RPM (optionnel)</Label>
                  <Input
                    type="number"
                    value={form.max_rpm || ""}
                    onChange={(e) =>
                      setForm({ ...form, max_rpm: e.target.value ? parseInt(e.target.value) : null })
                    }
                    placeholder="Requêtes par minute"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Délégation</Label>
                  <div className="flex items-center gap-2 h-10">
                    <Switch
                      checked={form.allow_delegation}
                      onCheckedChange={(checked) => setForm({ ...form, allow_delegation: checked })}
                    />
                    <span className="text-sm text-muted-foreground">
                      {form.allow_delegation ? "Activée" : "Désactivée"}
                    </span>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="advanced" className="space-y-4 mt-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Version</Label>
                  <Input
                    value={form.version}
                    onChange={(e) => setForm({ ...form, version: e.target.value })}
                    placeholder="1.0"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Usage de l'agent</Label>
                  <Select
                    value={form.usage_type}
                    onValueChange={(value: "internal" | "client" | "both") => 
                      setForm({ ...form, usage_type: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="internal">
                        <div className="flex items-center gap-2">
                          <Building className="w-4 h-4" />
                          Interne uniquement
                        </div>
                      </SelectItem>
                      <SelectItem value="client">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4" />
                          Clients uniquement
                        </div>
                      </SelectItem>
                      <SelectItem value="both">
                        <div className="flex items-center gap-2">
                          <Globe className="w-4 h-4" />
                          Interne et Clients
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="bg-muted/50 p-4 rounded-lg">
                <h4 className="font-medium mb-2">Configuration JSON (avancé)</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  Configuration personnalisée pour CrewAI. Laissez vide pour utiliser les valeurs par défaut.
                </p>
                <Textarea
                  value={JSON.stringify(form.config_crewai, null, 2)}
                  onChange={(e) => {
                    try {
                      setForm({ ...form, config_crewai: JSON.parse(e.target.value) });
                    } catch {
                      // Invalid JSON, ignore
                    }
                  }}
                  rows={6}
                  className="font-mono text-sm"
                  placeholder="{}"
                />
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter className="mt-6 flex-wrap gap-2">
            <div className="flex gap-2 w-full sm:w-auto">
              <Button variant="outline" onClick={handleCloseEditor}>
                Annuler
              </Button>
              {editingAgent && (
                <Button 
                  variant="secondary" 
                  onClick={async () => {
                    if (!editingAgent) return;
                    setIsSyncing(true);
                    try {
                      // Build template data from current form
                      const templateData = {
                        nom: form.nom_agent,
                        prenom: form.prenom,
                        description: form.description,
                        mission: form.mission,
                        instructions: form.instructions,
                        limites: form.limites,
                        sources_donnees: form.sources_donnees,
                        role_crewai: form.role_crewai,
                        goal_crewai: form.goal_crewai,
                        backstory_crewai: form.backstory_crewai,
                        tools_crewai: form.tools_crewai,
                        allow_delegation: form.allow_delegation,
                        max_iter: form.max_iter,
                        max_rpm: form.max_rpm,
                        config_crewai: {
                          ...form.config_crewai,
                          tone: form.tone,
                          personality_traits: form.personality_traits,
                          communication_style: form.communication_style,
                          expertise_domain: form.expertise_domain,
                        },
                        version: form.version,
                        vision_enabled: form.vision_enabled,
                        vision_model: form.vision_model,
                        vision_instructions: form.vision_instructions,
                        image_generation_enabled: form.image_generation_enabled,
                        comfyui_workflows: form.comfyui_workflows,
                        default_image_style: form.default_image_style,
                        image_quality_preset: form.image_quality_preset,
                        requires_human_validation: form.requires_human_validation,
                        validation_types: form.validation_types,
                      };
                      const result = await syncAgentToDeployments(editingAgent.id, templateData, { silent: false });
                      if (!result.success) {
                        toast.error(result.error || "Erreur de synchronisation");
                      } else if (result.syncedCount === 0) {
                        toast.info("Aucun déploiement actif à mettre à jour");
                      }
                    } catch (error: any) {
                      toast.error(error.message || "Erreur lors de la synchronisation");
                    } finally {
                      setIsSyncing(false);
                    }
                  }}
                  disabled={isSyncing}
                  title="Propager les modifications vers tous les agents déployés"
                >
                  {isSyncing ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mr-2" />
                  )}
                  Mettre à jour les déploiements
                </Button>
              )}
            </div>
            <Button onClick={handleSubmit} disabled={saveMutation.isPending}>
              {saveMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingAgent ? "Enregistrer" : "Créer l'agent"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Agent Designer Dialog */}
      <AIAgentDesignerDialog
        open={showAIDesigner}
        onOpenChange={setShowAIDesigner}
        onAgentCreated={handleAgentFromDesigner}
        teams={[]}
        editingAgent={editingAgent ? {
          ...editingAgent,
          nom_agent: editingAgent.nom_agent || editingAgent.nom,
          usage_type: (editingAgent.usage_type as "internal" | "client" | "both") || "both"
        } : null}
      />
    </div>
  );
}
