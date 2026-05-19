import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { 
  Server, 
  CheckCircle, 
  XCircle, 
  Loader2, 
  RefreshCw, 
  Save,
  Cpu,
  Zap,
  Clock,
  AlertTriangle,
  Info,
  Power,
  PowerOff,
  Leaf,
  Activity,
  Image,
  Eye,
  GitBranch,
  Palette,
  Settings2
} from "lucide-react";
import { logger } from "@/lib/logger";

interface OllamaConfig {
  ollama_central_endpoint: string;
  ollama_central_model: string;
  ollama_central_enabled: boolean;
}

interface MultimodalConfig {
  comfyui_endpoint: string;
  comfyui_enabled: boolean;
  comfyui_workflow_default: string;
  blackllava_model: string;
  orchestrator_endpoint: string;
  orchestrator_enabled: boolean;
  multimodal_enabled: boolean;
}

interface OllamaModel {
  name: string;
  size: number;
  modified_at: string;
}

interface ServerControlStatus {
  ovh_status: string;
  ollama_ready: boolean;
  auto_enabled: boolean;
  idle_minutes: number;
  last_activity_at: string;
  starting: boolean;
  starting_until: string | null;
  error?: string;
}

export default function AdminOllamaConfig() {
  const queryClient = useQueryClient();
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<"idle" | "success" | "error">("idle");
  const [connectionMessage, setConnectionMessage] = useState("");
  const [availableModels, setAvailableModels] = useState<OllamaModel[]>([]);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  
  // Multimodal connection tests
  const [isTestingComfyUI, setIsTestingComfyUI] = useState(false);
  const [comfyUIStatus, setComfyUIStatus] = useState<"idle" | "success" | "error">("idle");
  const [isTestingOrchestrator, setIsTestingOrchestrator] = useState(false);
  const [orchestratorStatus, setOrchestratorStatus] = useState<"idle" | "success" | "error">("idle");
  
  // Server control state
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [idleMinutesInput, setIdleMinutesInput] = useState(15);

  // Fetch current configuration
  const { data: config, isLoading } = useQuery({
    queryKey: ["ollama-central-config"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_settings")
        .select(`
          ollama_central_endpoint, 
          ollama_central_model, 
          ollama_central_enabled,
          comfyui_endpoint,
          comfyui_enabled,
          comfyui_workflow_default,
          blackllava_model,
          orchestrator_endpoint,
          orchestrator_enabled,
          multimodal_enabled
        `)
        .limit(1)
        .single();
      
      if (error) throw error;
      return data as OllamaConfig & MultimodalConfig;
    },
  });

  // Fetch server control status AND trigger idle check
  const { data: serverStatus, isLoading: isLoadingStatus, refetch: refetchStatus } = useQuery({
    queryKey: ["server-control-status"],
    queryFn: async () => {
      // First, trigger idle check if auto mode is enabled (this is what actually stops the server)
      try {
        await supabase.functions.invoke("ovh-server-control/check-idle", {
          method: "POST",
        });
      } catch (e) {
        logger.debug("Idle check failed:", e);
      }
      
      // Then get the current status
      const { data, error } = await supabase.functions.invoke("ovh-server-control/status", {
        method: "GET",
      });
      if (error) throw error;
      return data as ServerControlStatus;
    },
    refetchInterval: 60000, // Check every minute (for idle detection)
  });

  const [formData, setFormData] = useState<OllamaConfig>({
    ollama_central_endpoint: "https://ollama.i-a.partners",
    ollama_central_model: "mistral",
    ollama_central_enabled: true,
  });

  const [multimodalData, setMultimodalData] = useState<MultimodalConfig>({
    comfyui_endpoint: "https://comfyui.miweha.ai",
    comfyui_enabled: true,
    comfyui_workflow_default: "txt2img",
    blackllava_model: "blackllava:latest",
    orchestrator_endpoint: "https://orchestrator.miweha.ai",
    orchestrator_enabled: true,
    multimodal_enabled: true,
  });

  // Update idle minutes from server status
  useEffect(() => {
    if (serverStatus?.idle_minutes) {
      setIdleMinutesInput(serverStatus.idle_minutes);
    }
  }, [serverStatus?.idle_minutes]);

  // Update form when config loads
  useEffect(() => {
    if (config) {
      setFormData({
        ollama_central_endpoint: config.ollama_central_endpoint || "https://ollama.i-a.partners",
        ollama_central_model: config.ollama_central_model || "mistral",
        ollama_central_enabled: config.ollama_central_enabled ?? true,
      });
      setMultimodalData({
        comfyui_endpoint: config.comfyui_endpoint || "https://comfyui.miweha.ai",
        comfyui_enabled: config.comfyui_enabled ?? true,
        comfyui_workflow_default: config.comfyui_workflow_default || "txt2img",
        blackllava_model: config.blackllava_model || "blackllava:latest",
        orchestrator_endpoint: config.orchestrator_endpoint || "https://orchestrator.miweha.ai",
        orchestrator_enabled: config.orchestrator_enabled ?? true,
        multimodal_enabled: config.multimodal_enabled ?? true,
      });
    }
  }, [config]);

  // Save Ollama configuration mutation
  const saveMutation = useMutation({
    mutationFn: async (data: OllamaConfig) => {
      const { error } = await supabase
        .from("company_settings")
        .update({
          ollama_central_endpoint: data.ollama_central_endpoint,
          ollama_central_model: data.ollama_central_model,
          ollama_central_enabled: data.ollama_central_enabled,
          updated_at: new Date().toISOString(),
        })
        .eq("id", (await supabase.from("company_settings").select("id").limit(1).single()).data?.id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ollama-central-config"] });
      toast.success("Configuration Ollama sauvegardée");
    },
    onError: (error) => {
      toast.error("Erreur lors de la sauvegarde", { description: String(error) });
    },
  });

  // Save Multimodal configuration mutation
  const saveMultimodalMutation = useMutation({
    mutationFn: async (data: MultimodalConfig) => {
      const { error } = await supabase
        .from("company_settings")
        .update({
          comfyui_endpoint: data.comfyui_endpoint,
          comfyui_enabled: data.comfyui_enabled,
          comfyui_workflow_default: data.comfyui_workflow_default,
          blackllava_model: data.blackllava_model,
          orchestrator_endpoint: data.orchestrator_endpoint,
          orchestrator_enabled: data.orchestrator_enabled,
          multimodal_enabled: data.multimodal_enabled,
          updated_at: new Date().toISOString(),
        })
        .eq("id", (await supabase.from("company_settings").select("id").limit(1).single()).data?.id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ollama-central-config"] });
      toast.success("Configuration multimodale sauvegardée");
    },
    onError: (error) => {
      toast.error("Erreur lors de la sauvegarde", { description: String(error) });
    },
  });

  // Toggle auto mode
  const toggleAutoMode = async (enabled: boolean) => {
    try {
      const { error } = await supabase.functions.invoke("ovh-server-control/config", {
        method: "POST",
        body: { auto_enabled: enabled },
      });
      if (error) throw error;
      toast.success(enabled ? "Mode économique activé" : "Mode économique désactivé");
      refetchStatus();
    } catch (error) {
      toast.error("Erreur lors du changement de mode", { description: String(error) });
    }
  };

  // Update idle minutes
  const updateIdleMinutes = async () => {
    try {
      const { error } = await supabase.functions.invoke("ovh-server-control/config", {
        method: "POST",
        body: { idle_minutes: idleMinutesInput },
      });
      if (error) throw error;
      toast.success(`Délai d'inactivité mis à jour : ${idleMinutesInput} minutes`);
      refetchStatus();
    } catch (error) {
      toast.error("Erreur lors de la mise à jour", { description: String(error) });
    }
  };

  // Start server
  const startServer = async () => {
    setIsStarting(true);
    try {
      const { data, error } = await supabase.functions.invoke("ovh-server-control/start", {
        method: "POST",
      });
      if (error) throw error;
      if (data?.success) {
        toast.success("Démarrage du serveur en cours...");
        refetchStatus();
      } else {
        throw new Error(data?.error || "Erreur inconnue");
      }
    } catch (error) {
      toast.error("Erreur lors du démarrage", { description: String(error) });
    } finally {
      setIsStarting(false);
    }
  };

  // Stop server
  const stopServer = async () => {
    setIsStopping(true);
    try {
      const { data, error } = await supabase.functions.invoke("ovh-server-control/stop", {
        method: "POST",
      });
      if (error) throw error;
      if (data?.success) {
        toast.success("Arrêt du serveur en cours...");
        refetchStatus();
      } else {
        throw new Error(data?.error || "Erreur inconnue");
      }
    } catch (error) {
      toast.error("Erreur lors de l'arrêt", { description: String(error) });
    } finally {
      setIsStopping(false);
    }
  };

  // Test Ollama connection via edge function proxy
  const testConnection = async () => {
    setIsTestingConnection(true);
    setConnectionStatus("idle");
    setConnectionMessage("");
    setAvailableModels([]);
    setLatencyMs(null);

    const startTime = Date.now();

    try {
      const { data, error } = await supabase.functions.invoke("ollama-proxy", {
        method: "GET",
      });

      const endTime = Date.now();
      setLatencyMs(data?.latencyMs || (endTime - startTime));

      if (error) {
        throw new Error(error.message || "Erreur de connexion au proxy");
      }

      if (data?.error) {
        throw new Error(data.details || data.error);
      }

      const models = data?.models || [];
      setAvailableModels(models);

      const modelExists = models.some((m: OllamaModel) => m.name === formData.ollama_central_model || m.name.startsWith(formData.ollama_central_model + ":"));
      
      if (modelExists) {
        setConnectionStatus("success");
        setConnectionMessage(`Connexion réussie ! ${models.length} modèle(s) disponible(s).`);
      } else if (models.length > 0) {
        setConnectionStatus("success");
        setConnectionMessage(`Connexion réussie mais le modèle "${formData.ollama_central_model}" n'est pas installé.`);
      } else {
        setConnectionStatus("success");
        setConnectionMessage("Connexion réussie ! Aucun modèle installé.");
      }
    } catch (error: any) {
      setConnectionStatus("error");
      setConnectionMessage(error.message || "Impossible de joindre le serveur");
    } finally {
      setIsTestingConnection(false);
    }
  };

  // Test ComfyUI connection
  const testComfyUIConnection = async () => {
    setIsTestingComfyUI(true);
    setComfyUIStatus("idle");
    
    try {
      const response = await fetch(`${multimodalData.comfyui_endpoint}/system_stats`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      
      if (response.ok) {
        setComfyUIStatus("success");
        toast.success("ComfyUI connecté avec succès !");
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error: any) {
      setComfyUIStatus("error");
      toast.error("Échec de connexion à ComfyUI", { description: error.message });
    } finally {
      setIsTestingComfyUI(false);
    }
  };

  // Test Orchestrator connection
  const testOrchestratorConnection = async () => {
    setIsTestingOrchestrator(true);
    setOrchestratorStatus("idle");
    
    try {
      const response = await fetch(`${multimodalData.orchestrator_endpoint}/health`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      
      if (response.ok) {
        setOrchestratorStatus("success");
        toast.success("Orchestrateur connecté avec succès !");
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error: any) {
      setOrchestratorStatus("error");
      toast.error("Échec de connexion à l'orchestrateur", { description: error.message });
    } finally {
      setIsTestingOrchestrator(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const getStatusBadge = (status: string, ollamaReady: boolean) => {
    if (status === "ACTIVE" && ollamaReady) {
      return <Badge className="bg-green-500 hover:bg-green-600"><Power className="w-3 h-3 mr-1" />En ligne</Badge>;
    }
    if (status === "ACTIVE" && !ollamaReady) {
      return <Badge className="bg-yellow-500 hover:bg-yellow-600"><Loader2 className="w-3 h-3 mr-1 animate-spin" />Démarrage Ollama...</Badge>;
    }
    if (status === "STARTING" || status === "BUILD" || status === "BUILDING") {
      return <Badge className="bg-yellow-500 hover:bg-yellow-600"><Loader2 className="w-3 h-3 mr-1 animate-spin" />Démarrage...</Badge>;
    }
    if (status === "STOPPING") {
      return <Badge className="bg-orange-500 hover:bg-orange-600"><Loader2 className="w-3 h-3 mr-1 animate-spin" />Arrêt...</Badge>;
    }
    if (status === "STOPPED" || status === "SHUTOFF") {
      return <Badge variant="secondary"><PowerOff className="w-3 h-3 mr-1" />Arrêté</Badge>;
    }
    if (status === "error") {
      return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />Erreur</Badge>;
    }
    return <Badge variant="outline">{status}</Badge>;
  };

  const formatLastActivity = (isoDate: string) => {
    const date = new Date(isoDate);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return "À l'instant";
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configuration Serveurs IA</h1>
        <p className="text-muted-foreground">
          Configurez Ollama, ComfyUI, BlackLLaVa et l'orchestrateur multimodal
        </p>
      </div>

      {/* Architecture Info */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Architecture Multimodale</AlertTitle>
        <AlertDescription>
          <ul className="list-disc list-inside mt-2 space-y-1">
            <li><strong>Ollama/Mistral</strong> : Conversations textuelles</li>
            <li><strong>BlackLLaVa</strong> : Analyse et compréhension d'images</li>
            <li><strong>ComfyUI</strong> : Génération d'images via workflows</li>
            <li><strong>Orchestrateur</strong> : Coordination des services</li>
          </ul>
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="ollama" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="ollama" className="flex items-center gap-2">
            <Server className="w-4 h-4" />
            Ollama
          </TabsTrigger>
          <TabsTrigger value="comfyui" className="flex items-center gap-2">
            <Image className="w-4 h-4" />
            ComfyUI
          </TabsTrigger>
          <TabsTrigger value="vision" className="flex items-center gap-2">
            <Eye className="w-4 h-4" />
            Vision
          </TabsTrigger>
          <TabsTrigger value="orchestrator" className="flex items-center gap-2">
            <GitBranch className="w-4 h-4" />
            Orchestrateur
          </TabsTrigger>
        </TabsList>

        {/* Ollama Tab */}
        <TabsContent value="ollama" className="space-y-6">
          {/* Economic Mode Card */}
          <Card className="border-green-200 dark:border-green-900">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-green-700 dark:text-green-400">
                <Leaf className="w-5 h-5" />
                Mode Économique (Auto ON/OFF)
              </CardTitle>
              <CardDescription>
                Le serveur OVH démarre automatiquement à la demande et s'arrête après une période d'inactivité pour réduire les coûts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                {/* Status Section */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-medium">Statut du serveur</Label>
                    <Button variant="ghost" size="sm" onClick={() => refetchStatus()} disabled={isLoadingStatus}>
                      <RefreshCw className={`w-4 h-4 ${isLoadingStatus ? 'animate-spin' : ''}`} />
                    </Button>
                  </div>
                  
                  {serverStatus ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        {getStatusBadge(serverStatus.ovh_status, serverStatus.ollama_ready)}
                        {serverStatus.starting && (
                          <span className="text-xs text-muted-foreground">
                            (Démarrage demandé par une requête)
                          </span>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Activity className="w-4 h-4" />
                        <span>Dernière activité : {formatLastActivity(serverStatus.last_activity_at)}</span>
                      </div>

                      <div className="space-y-2 pt-2">
                        <div className="flex gap-2">
                          <Button 
                            size="sm" 
                            onClick={startServer}
                            disabled={isStarting || serverStatus.ovh_status === "ACTIVE" || serverStatus.starting || serverStatus.ovh_status === "STARTING"}
                          >
                            {isStarting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Power className="w-4 h-4 mr-1" />}
                            Démarrer
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={stopServer}
                            disabled={isStopping || serverStatus.ovh_status === "STOPPED" || serverStatus.ovh_status === "SHUTOFF" || serverStatus.ovh_status === "STOPPING"}
                          >
                            {isStopping ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <PowerOff className="w-4 h-4 mr-1" />}
                            Arrêter
                          </Button>
                        </div>
                        {serverStatus.auto_enabled && (
                          <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Contrôle manuel disponible même en mode économique
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground">
                      {isLoadingStatus ? "Chargement..." : "Statut non disponible"}
                    </div>
                  )}
                </div>

                {/* Configuration Section */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="auto-mode" className="text-base font-medium">Mode automatique</Label>
                      <p className="text-sm text-muted-foreground">
                        Démarre/arrête le serveur automatiquement
                      </p>
                    </div>
                    <Switch
                      id="auto-mode"
                      checked={serverStatus?.auto_enabled ?? true}
                      onCheckedChange={toggleAutoMode}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="idle-minutes">Délai d'inactivité (minutes)</Label>
                    <div className="flex gap-2">
                      <Input
                        id="idle-minutes"
                        type="number"
                        min={1}
                        max={120}
                        value={idleMinutesInput}
                        onChange={(e) => setIdleMinutesInput(parseInt(e.target.value) || 15)}
                        className="w-24"
                      />
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={updateIdleMinutes}
                        disabled={idleMinutesInput === serverStatus?.idle_minutes}
                      >
                        <Save className="w-4 h-4" />
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Le serveur s'arrêtera automatiquement après {idleMinutesInput} minutes sans requête
                    </p>
                  </div>
                </div>
              </div>

              {serverStatus?.error && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>{serverStatus.error}</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Configuration Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Server className="w-5 h-5" />
                  Serveur Ollama Central
                </CardTitle>
                <CardDescription>
                  Ce serveur est utilisé comme fallback lorsque les clients n'ont pas leur propre serveur CrewAI
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="enabled">Serveur actif</Label>
                    <p className="text-sm text-muted-foreground">
                      Désactiver retournera une erreur explicite aux utilisateurs
                    </p>
                  </div>
                  <Switch
                    id="enabled"
                    checked={formData.ollama_central_enabled}
                    onCheckedChange={(checked) => 
                      setFormData(prev => ({ ...prev, ollama_central_enabled: checked }))
                    }
                  />
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label htmlFor="endpoint">URL du serveur</Label>
                  <Input
                    id="endpoint"
                    placeholder="https://ollama.example.com"
                    value={formData.ollama_central_endpoint}
                    onChange={(e) => 
                      setFormData(prev => ({ ...prev, ollama_central_endpoint: e.target.value }))
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    URL complète du serveur Ollama (ex: https://ollama.i-a.partners)
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="model">Modèle texte par défaut</Label>
                  <Input
                    id="model"
                    placeholder="mistral:latest"
                    value={formData.ollama_central_model}
                    onChange={(e) => 
                      setFormData(prev => ({ ...prev, ollama_central_model: e.target.value }))
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Modèle principal pour les conversations (ex: mistral:latest)
                  </p>
                </div>

                <Separator />

                {/* Models Summary */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Modèles configurés sur ce serveur</Label>
                  <div className="grid gap-2">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800">
                      <div className="flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-blue-600" />
                        <span className="font-medium text-sm">Texte (LLM)</span>
                      </div>
                      <Badge variant="secondary" className="font-mono text-xs">
                        {formData.ollama_central_model || "mistral:latest"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800">
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4 text-purple-600" />
                        <span className="font-medium text-sm">Vision (Analyse)</span>
                      </div>
                      <Badge variant="secondary" className="font-mono text-xs">
                        {multimodalData.blackllava_model || "blackllava:latest"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg bg-pink-50 dark:bg-pink-950/20 border border-pink-200 dark:border-pink-800">
                      <div className="flex items-center gap-2">
                        <Palette className="w-4 h-4 text-pink-600" />
                        <span className="font-medium text-sm">Génération Images</span>
                      </div>
                      <Badge variant="secondary" className="font-mono text-xs">
                        ComfyUI ({multimodalData.comfyui_workflow_default || "txt2img"})
                      </Badge>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Les modèles Vision et Génération sont configurés dans leurs onglets respectifs
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button 
                    onClick={() => saveMutation.mutate(formData)}
                    disabled={saveMutation.isPending}
                  >
                    {saveMutation.isPending ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    Sauvegarder
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={testConnection}
                    disabled={isTestingConnection}
                  >
                    {isTestingConnection ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4 mr-2" />
                    )}
                    Tester la connexion
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Status Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="w-5 h-5" />
                  État du serveur
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {connectionStatus === "idle" && !isTestingConnection && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Server className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>Cliquez sur "Tester la connexion" pour vérifier l'état du serveur</p>
                  </div>
                )}

                {isTestingConnection && (
                  <div className="text-center py-8">
                    <Loader2 className="w-12 h-12 mx-auto mb-2 animate-spin text-primary" />
                    <p className="text-muted-foreground">Test en cours...</p>
                  </div>
                )}

                {connectionStatus === "success" && !isTestingConnection && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-green-600">
                      <CheckCircle className="w-5 h-5" />
                      <span className="font-medium">{connectionMessage}</span>
                    </div>

                    {latencyMs !== null && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Clock className="w-4 h-4" />
                        <span>Latence: {latencyMs} ms</span>
                      </div>
                    )}

                    {availableModels.length > 0 && (
                      <div className="space-y-2">
                        <Label>Modèles installés</Label>
                        <div className="flex flex-wrap gap-2">
                          {availableModels.map((model) => (
                            <Badge 
                              key={model.name}
                              variant={model.name === formData.ollama_central_model || model.name.startsWith(formData.ollama_central_model + ":") ? "default" : "secondary"}
                              className="cursor-pointer"
                              onClick={() => setFormData(prev => ({ ...prev, ollama_central_model: model.name.split(":")[0] }))}
                            >
                              <Cpu className="w-3 h-3 mr-1" />
                              {model.name} ({formatBytes(model.size)})
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {connectionStatus === "error" && !isTestingConnection && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-destructive">
                      <XCircle className="w-5 h-5" />
                      <span className="font-medium">Échec de connexion</span>
                    </div>
                    <Alert variant="destructive">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>{connectionMessage}</AlertDescription>
                    </Alert>
                    <p className="text-sm text-muted-foreground">
                      Le serveur est peut-être arrêté. Utilisez le mode économique pour le démarrer.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ComfyUI Tab */}
        <TabsContent value="comfyui" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="w-5 h-5" />
                ComfyUI - Génération d'Images
              </CardTitle>
              <CardDescription>
                Serveur ComfyUI pour la génération d'images via workflows (txt2img, img2img, inpainting...)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Service actif</Label>
                  <p className="text-sm text-muted-foreground">
                    Active la génération d'images via ComfyUI
                  </p>
                </div>
                <Switch
                  checked={multimodalData.comfyui_enabled}
                  onCheckedChange={(checked) => 
                    setMultimodalData(prev => ({ ...prev, comfyui_enabled: checked }))
                  }
                />
              </div>

              <Separator />

              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="comfyui-endpoint">URL du serveur ComfyUI</Label>
                  <Input
                    id="comfyui-endpoint"
                    placeholder="https://comfyui.miweha.ai"
                    value={multimodalData.comfyui_endpoint}
                    onChange={(e) => 
                      setMultimodalData(prev => ({ ...prev, comfyui_endpoint: e.target.value }))
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    URL du serveur ComfyUI protégé par nginx
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="comfyui-workflow">Workflow par défaut</Label>
                  <Select 
                    value={multimodalData.comfyui_workflow_default}
                    onValueChange={(value) => 
                      setMultimodalData(prev => ({ ...prev, comfyui_workflow_default: value }))
                    }
                  >
                    <SelectTrigger id="comfyui-workflow">
                      <SelectValue placeholder="Sélectionnez un workflow" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="txt2img">Text to Image</SelectItem>
                      <SelectItem value="img2img">Image to Image</SelectItem>
                      <SelectItem value="inpainting">Inpainting</SelectItem>
                      <SelectItem value="upscale">Upscale</SelectItem>
                      <SelectItem value="controlnet">ControlNet</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Workflow utilisé par défaut pour la génération
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <Button 
                  onClick={() => saveMultimodalMutation.mutate(multimodalData)}
                  disabled={saveMultimodalMutation.isPending}
                >
                  {saveMultimodalMutation.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Sauvegarder
                </Button>
                <Button 
                  variant="outline"
                  onClick={testComfyUIConnection}
                  disabled={isTestingComfyUI}
                >
                  {isTestingComfyUI ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mr-2" />
                  )}
                  Tester la connexion
                </Button>
                {comfyUIStatus === "success" && (
                  <Badge className="bg-green-500">
                    <CheckCircle className="w-3 h-3 mr-1" />
                    Connecté
                  </Badge>
                )}
                {comfyUIStatus === "error" && (
                  <Badge variant="destructive">
                    <XCircle className="w-3 h-3 mr-1" />
                    Erreur
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Workflows disponibles */}
          <Card>
            <CardHeader>
              <CardTitle>Workflows disponibles</CardTitle>
              <CardDescription>
                Workflows ComfyUI configurés et disponibles pour la génération
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="p-4 border rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge>txt2img</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Génère une image à partir d'un texte descriptif
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="secondary">img2img</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Transforme une image existante selon un prompt
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="secondary">inpainting</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Retouche une zone spécifique d'une image
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Vision Tab */}
        <TabsContent value="vision" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="w-5 h-5" />
                BlackLLaVa - Vision IA
              </CardTitle>
              <CardDescription>
                Modèle de vision pour l'analyse et la compréhension d'images (tourne sur Ollama)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  BlackLLaVa utilise le serveur Ollama configuré dans l'onglet "Ollama". 
                  Assurez-vous que le modèle est installé sur le serveur.
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Label htmlFor="blackllava-model">Modèle de vision</Label>
                <Input
                  id="blackllava-model"
                  placeholder="blackllava:latest"
                  value={multimodalData.blackllava_model}
                  onChange={(e) => 
                    setMultimodalData(prev => ({ ...prev, blackllava_model: e.target.value }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Modèle Ollama pour l'analyse d'images (ex: blackllava, llava, moondream, bakllava)
                </p>
              </div>

              <Button 
                onClick={() => saveMultimodalMutation.mutate(multimodalData)}
                disabled={saveMultimodalMutation.isPending}
              >
                {saveMultimodalMutation.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                Sauvegarder
              </Button>
            </CardContent>
          </Card>

          {/* Capacités du modèle */}
          <Card>
            <CardHeader>
              <CardTitle>Capacités du modèle de vision</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium mb-2">Analyse d'images</h4>
                  <p className="text-sm text-muted-foreground">
                    Décrit le contenu d'une image, identifie les objets, personnes et scènes
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium mb-2">Extraction de texte (OCR)</h4>
                  <p className="text-sm text-muted-foreground">
                    Lit et extrait le texte présent dans les images et documents
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium mb-2">Questions visuelles</h4>
                  <p className="text-sm text-muted-foreground">
                    Répond à des questions spécifiques sur le contenu visuel
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium mb-2">Analyse de documents</h4>
                  <p className="text-sm text-muted-foreground">
                    Interprète graphiques, tableaux et documents visuels
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Orchestrator Tab */}
        <TabsContent value="orchestrator" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GitBranch className="w-5 h-5" />
                Orchestrateur Multimodal
              </CardTitle>
              <CardDescription>
                Service central qui coordonne Ollama, ComfyUI et BlackLLaVa pour les tâches complexes
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Orchestrateur actif</Label>
                  <p className="text-sm text-muted-foreground">
                    Utilise l'orchestrateur pour router les requêtes multimodales
                  </p>
                </div>
                <Switch
                  checked={multimodalData.orchestrator_enabled}
                  onCheckedChange={(checked) => 
                    setMultimodalData(prev => ({ ...prev, orchestrator_enabled: checked }))
                  }
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="orchestrator-endpoint">URL de l'orchestrateur</Label>
                <Input
                  id="orchestrator-endpoint"
                  placeholder="https://orchestrator.miweha.ai"
                  value={multimodalData.orchestrator_endpoint}
                  onChange={(e) => 
                    setMultimodalData(prev => ({ ...prev, orchestrator_endpoint: e.target.value }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  URL du service orchestrateur protégé par nginx
                </p>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Mode multimodal global</Label>
                  <p className="text-sm text-muted-foreground">
                    Active toutes les fonctionnalités multimodales (vision + génération)
                  </p>
                </div>
                <Switch
                  checked={multimodalData.multimodal_enabled}
                  onCheckedChange={(checked) => 
                    setMultimodalData(prev => ({ ...prev, multimodal_enabled: checked }))
                  }
                />
              </div>

              <div className="flex gap-2">
                <Button 
                  onClick={() => saveMultimodalMutation.mutate(multimodalData)}
                  disabled={saveMultimodalMutation.isPending}
                >
                  {saveMultimodalMutation.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Sauvegarder
                </Button>
                <Button 
                  variant="outline"
                  onClick={testOrchestratorConnection}
                  disabled={isTestingOrchestrator}
                >
                  {isTestingOrchestrator ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mr-2" />
                  )}
                  Tester la connexion
                </Button>
                {orchestratorStatus === "success" && (
                  <Badge className="bg-green-500">
                    <CheckCircle className="w-3 h-3 mr-1" />
                    Connecté
                  </Badge>
                )}
                {orchestratorStatus === "error" && (
                  <Badge variant="destructive">
                    <XCircle className="w-3 h-3 mr-1" />
                    Erreur
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Architecture visuelle */}
          <Card>
            <CardHeader>
              <CardTitle>Routage Multimodal</CardTitle>
              <CardDescription>
                Comment les requêtes sont distribuées entre les services
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-4">
                <div className="p-4 border rounded-lg text-center">
                  <Badge className="mb-2">Texte</Badge>
                  <p className="text-sm text-muted-foreground">Ollama/Mistral</p>
                </div>
                <div className="p-4 border rounded-lg text-center">
                  <Badge className="mb-2 bg-purple-500">Vision</Badge>
                  <p className="text-sm text-muted-foreground">BlackLLaVa</p>
                </div>
                <div className="p-4 border rounded-lg text-center">
                  <Badge className="mb-2 bg-pink-500">Génération</Badge>
                  <p className="text-sm text-muted-foreground">ComfyUI</p>
                </div>
                <div className="p-4 border rounded-lg text-center">
                  <Badge className="mb-2 bg-blue-500">Coordination</Badge>
                  <p className="text-sm text-muted-foreground">Orchestrateur</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
