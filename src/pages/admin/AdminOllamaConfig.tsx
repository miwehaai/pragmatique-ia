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
  Activity
} from "lucide-react";

interface OllamaConfig {
  ollama_central_endpoint: string;
  ollama_central_model: string;
  ollama_central_enabled: boolean;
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
        .select("ollama_central_endpoint, ollama_central_model, ollama_central_enabled")
        .limit(1)
        .single();
      
      if (error) throw error;
      return data as OllamaConfig;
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
        console.log("Idle check failed:", e);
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

  // Update idle minutes from server status
  useEffect(() => {
    if (serverStatus?.idle_minutes) {
      setIdleMinutesInput(serverStatus.idle_minutes);
    }
  }, [serverStatus?.idle_minutes]);

  // Update form when config loads
  useState(() => {
    if (config) {
      setFormData({
        ollama_central_endpoint: config.ollama_central_endpoint || "https://ollama.i-a.partners",
        ollama_central_model: config.ollama_central_model || "mistral",
        ollama_central_enabled: config.ollama_central_enabled ?? true,
      });
    }
  });

  // Save configuration mutation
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
      toast.success("Configuration sauvegardée");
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

  // Test connection via edge function proxy
  const testConnection = async () => {
    setIsTestingConnection(true);
    setConnectionStatus("idle");
    setConnectionMessage("");
    setAvailableModels([]);
    setLatencyMs(null);

    const startTime = Date.now();

    try {
      // Call the ollama-proxy edge function instead of direct call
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

      // Check if selected model exists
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

  // Update form data from loaded config
  if (config && !formData.ollama_central_endpoint && config.ollama_central_endpoint) {
    setFormData({
      ollama_central_endpoint: config.ollama_central_endpoint,
      ollama_central_model: config.ollama_central_model || "mistral",
      ollama_central_enabled: config.ollama_central_enabled ?? true,
    });
  }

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
        <h1 className="text-2xl font-bold">Configuration Ollama Central</h1>
        <p className="text-muted-foreground">
          Configurez le serveur Ollama central pour tous les services IA
        </p>
      </div>

      {/* Architecture Info */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Architecture 100% Ollama</AlertTitle>
        <AlertDescription>
          L'architecture utilise Ollama comme backend IA exclusif. Les requêtes sont routées vers le serveur client CrewAI s'il existe, sinon vers ce serveur central.
          Aucun fallback vers des services tiers n'est effectué.
        </AlertDescription>
      </Alert>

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
              <Label htmlFor="model">Modèle par défaut</Label>
              <Input
                id="model"
                placeholder="mistral"
                value={formData.ollama_central_model}
                onChange={(e) => 
                  setFormData(prev => ({ ...prev, ollama_central_model: e.target.value }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Nom du modèle à utiliser (ex: mistral, llama3.1, mixtral)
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

      {/* Usage Info */}
      <Card>
        <CardHeader>
          <CardTitle>Routage des requêtes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="p-4 border rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline">1</Badge>
                  <span className="font-medium">Serveur Client</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Si le client a son propre serveur CrewAI configuré, les requêtes y sont envoyées en priorité.
                </p>
              </div>
              <div className="p-4 border rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline">2</Badge>
                  <span className="font-medium">Serveur Central</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  En cas d'échec ou si le client n'a pas de serveur, ce serveur Ollama central est utilisé (avec auto-démarrage si activé).
                </p>
              </div>
              <div className="p-4 border rounded-lg border-destructive/50">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="destructive">Erreur</Badge>
                  <span className="font-medium">Pas de fallback</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Si aucun serveur n'est disponible, une erreur explicite est retournée. Aucun service tiers n'est utilisé.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
