import { useState } from "react";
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
  Info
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

export default function AdminOllamaConfig() {
  const queryClient = useQueryClient();
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<"idle" | "success" | "error">("idle");
  const [connectionMessage, setConnectionMessage] = useState("");
  const [availableModels, setAvailableModels] = useState<OllamaModel[]>([]);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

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

  const [formData, setFormData] = useState<OllamaConfig>({
    ollama_central_endpoint: "https://ollama.i-a.partners",
    ollama_central_model: "mistral",
    ollama_central_enabled: true,
  });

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
                  Vérifiez que :
                </p>
                <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1">
                  <li>Le serveur Ollama est démarré</li>
                  <li>L'URL est correcte</li>
                  <li>CORS est configuré pour autoriser les requêtes</li>
                  <li>Le port 11434 est accessible</li>
                </ul>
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
                  En cas d'échec ou si le client n'a pas de serveur, ce serveur Ollama central est utilisé.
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
