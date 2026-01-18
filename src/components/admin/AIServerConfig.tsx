import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { Server, Shield, TestTube, Loader2, CheckCircle, XCircle, RefreshCw, Clock, Wifi, WifiOff, Cloud, Building2 } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface AIServerConfigProps {
  clientId: string;
  client: {
    id: string;
    crewai_endpoint: string | null;
    crewai_cert_client: string | null;
    crewai_cert_ca: string | null;
    crewai_key_client_secret: string | null;
    ollama_model: string | null;
  };
}

const OLLAMA_MODELS = [
  { value: "mistral", label: "Mistral 7B" },
  { value: "mistral:instruct", label: "Mistral Instruct" },
  { value: "llama3.2", label: "Llama 3.2" },
  { value: "llama3.2:1b", label: "Llama 3.2 1B" },
  { value: "llama3.2:3b", label: "Llama 3.2 3B" },
  { value: "mixtral", label: "Mixtral 8x7B" },
  { value: "codellama", label: "Code Llama" },
  { value: "phi3", label: "Phi-3" },
  { value: "gemma2", label: "Gemma 2" },
  { value: "qwen2.5", label: "Qwen 2.5" },
];

type DeploymentMode = "central" | "client";

export function AIServerConfig({ clientId, client }: AIServerConfigProps) {
  const queryClient = useQueryClient();
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<"idle" | "success" | "error">("idle");
  
  // Determine initial deployment mode based on existing config
  const initialMode: DeploymentMode = client.crewai_endpoint ? "client" : "central";
  const [deploymentMode, setDeploymentMode] = useState<DeploymentMode>(initialMode);
  
  const [formData, setFormData] = useState({
    crewai_endpoint: client.crewai_endpoint || "",
    crewai_cert_client: client.crewai_cert_client || "",
    crewai_cert_ca: client.crewai_cert_ca || "",
    crewai_key_client_secret: client.crewai_key_client_secret || "",
    ollama_model: client.ollama_model || "mistral",
  });

  // Fetch sync logs
  const { data: syncLogs, isLoading: loadingSyncLogs } = useQuery({
    queryKey: ["sync-logs", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sync_logs")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data;
    },
  });

  // Fetch last deployment info
  const { data: deploymentInfo } = useQuery({
    queryKey: ["deployment-info", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_deployments")
        .select("config_hash, deployed_at, status")
        .eq("client_id", clientId)
        .eq("status", "deployed")
        .order("deployed_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0] || null;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: typeof formData & { mode: DeploymentMode }) => {
      // If mode is central, clear the client-specific config
      const updateData = data.mode === "central" ? {
        crewai_endpoint: null,
        crewai_cert_client: null,
        crewai_cert_ca: null,
        crewai_key_client_secret: null,
        ollama_model: data.ollama_model || null,
      } : {
        crewai_endpoint: data.crewai_endpoint || null,
        crewai_cert_client: data.crewai_cert_client || null,
        crewai_cert_ca: data.crewai_cert_ca || null,
        crewai_key_client_secret: data.crewai_key_client_secret || null,
        ollama_model: data.ollama_model || null,
      };

      const { error } = await supabase
        .from("clients")
        .update(updateData)
        .eq("id", clientId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client", clientId] });
      toast.success("Configuration serveur IA mise à jour");
    },
    onError: () => {
      toast.error("Erreur lors de la mise à jour");
    },
  });

  const handleFileUpload = (field: "crewai_cert_client" | "crewai_cert_ca") => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setFormData({ ...formData, [field]: content });
    };
    reader.readAsText(file);
  };

  const testConnection = async () => {
    if (!formData.crewai_endpoint) {
      toast.error("Veuillez configurer l'endpoint CrewAI");
      return;
    }

    setIsTestingConnection(true);
    setConnectionStatus("idle");

    try {
      const { data, error } = await supabase.functions.invoke("crewai-test-connection", {
        body: { clientId },
      });

      if (error) throw error;

      if (data?.success) {
        setConnectionStatus("success");
        toast.success("Connexion au serveur IA réussie");
      } else {
        setConnectionStatus("error");
        toast.error(data?.error || "Échec de la connexion");
      }
    } catch (err: any) {
      setConnectionStatus("error");
      toast.error(err.message || "Erreur lors du test de connexion");
    } finally {
      setIsTestingConnection(false);
    }
  };

  const syncConfiguration = async () => {
    if (!formData.crewai_endpoint) {
      toast.error("Veuillez configurer l'endpoint CrewAI");
      return;
    }

    setIsSyncing(true);

    try {
      const { data, error } = await supabase.functions.invoke("crewai-sync-config", {
        body: { clientId, syncType: "full" },
      });

      if (error) throw error;

      if (data?.success) {
        toast.success(`Synchronisation réussie : ${data.synced?.agents || 0} agents, ${data.synced?.crews || 0} crews`);
        queryClient.invalidateQueries({ queryKey: ["sync-logs", clientId] });
        queryClient.invalidateQueries({ queryKey: ["deployment-info", clientId] });
      } else {
        toast.error(data?.error || "Échec de la synchronisation");
      }
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de la synchronisation");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate({ ...formData, mode: deploymentMode });
  };

  const getSyncStatusBadge = (status: string) => {
    switch (status) {
      case "success":
        return <Badge variant="default" className="bg-green-600">Succès</Badge>;
      case "failed":
        return <Badge variant="destructive">Échec</Badge>;
      case "running":
        return <Badge variant="secondary">En cours</Badge>;
      default:
        return <Badge variant="outline">En attente</Badge>;
    }
  };

  const lastSync = syncLogs?.[0];
  const isConnected = connectionStatus === "success" || (lastSync?.status === "success" && formData.crewai_endpoint);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Server className="w-5 h-5" />
                Configuration Serveur IA
              </CardTitle>
              <CardDescription>
                Configurez où les agents IA de ce client seront exécutés
              </CardDescription>
            </div>
            {deploymentMode === "client" && formData.crewai_endpoint && (
              <div className="flex items-center gap-2">
                {isConnected ? (
                  <Badge variant="default" className="bg-green-600 flex items-center gap-1">
                    <Wifi className="w-3 h-3" />
                    Connecté
                  </Badge>
                ) : (
                  <Badge variant="outline" className="flex items-center gap-1">
                    <WifiOff className="w-3 h-3" />
                    Non connecté
                  </Badge>
                )}
              </div>
            )}
            {deploymentMode === "central" && (
              <Badge variant="default" className="bg-blue-600 flex items-center gap-1">
                <Cloud className="w-3 h-3" />
                Serveur Central
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Deployment Mode Selection */}
            <div className="space-y-4">
              <Label className="text-base font-medium">Mode de déploiement</Label>
              <RadioGroup
                value={deploymentMode}
                onValueChange={(value) => setDeploymentMode(value as DeploymentMode)}
                className="grid grid-cols-2 gap-4"
              >
                <div className="relative">
                  <RadioGroupItem
                    value="central"
                    id="mode-central"
                    className="peer sr-only"
                  />
                  <Label
                    htmlFor="mode-central"
                    className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer"
                  >
                    <Cloud className="mb-3 h-6 w-6" />
                    <span className="font-semibold">Serveur Central</span>
                    <span className="text-xs text-muted-foreground text-center mt-1">
                      Exécution sur notre infrastructure
                    </span>
                  </Label>
                </div>
                <div className="relative">
                  <RadioGroupItem
                    value="client"
                    id="mode-client"
                    className="peer sr-only"
                  />
                  <Label
                    htmlFor="mode-client"
                    className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer"
                  >
                    <Building2 className="mb-3 h-6 w-6" />
                    <span className="font-semibold">Serveur Client</span>
                    <span className="text-xs text-muted-foreground text-center mt-1">
                      Exécution sur l'infrastructure du client
                    </span>
                  </Label>
                </div>
              </RadioGroup>
            </div>

            {/* Central Mode Info */}
            {deploymentMode === "central" && (
              <Alert className="bg-blue-50 border-blue-200">
                <Cloud className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-800">
                  <strong>Mode Serveur Central sélectionné</strong>
                  <p className="mt-1 text-sm">
                    Les agents IA de ce client s'exécuteront sur notre serveur central avec authentification basique. 
                    Aucune configuration d'endpoint ou de certificats n'est nécessaire.
                  </p>
                </AlertDescription>
              </Alert>
            )}

            {/* Client Server Configuration - Only shown when mode is "client" */}
            {deploymentMode === "client" && (
              <>
                {/* Endpoint */}
                <div className="space-y-2">
                  <Label htmlFor="crewai_endpoint">Endpoint CrewAI (URL Flask)</Label>
                  <Input
                    id="crewai_endpoint"
                    value={formData.crewai_endpoint}
                    onChange={(e) => setFormData({ ...formData, crewai_endpoint: e.target.value })}
                    placeholder="https://crewai.client.local:5000"
                  />
                  <p className="text-xs text-muted-foreground">
                    L'URL du serveur Flask CrewAI sur l'infrastructure du client
                  </p>
                </div>

                {/* Ollama Model */}
                <div className="space-y-2">
                  <Label htmlFor="ollama_model">Modèle Ollama</Label>
                  <Select
                    value={formData.ollama_model}
                    onValueChange={(value) => setFormData({ ...formData, ollama_model: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un modèle" />
                    </SelectTrigger>
                    <SelectContent>
                      {OLLAMA_MODELS.map((model) => (
                        <SelectItem key={model.value} value={model.value}>
                          {model.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Le modèle LLM local utilisé par Ollama sur le serveur du client
                  </p>
                </div>
              </>
            )}

            {/* mTLS Certificates Section - Only shown when mode is "client" */}
            {deploymentMode === "client" && (
              <div className="space-y-4 p-4 border rounded-lg">
                <div className="flex items-center gap-2 mb-4">
                  <Shield className="w-4 h-4 text-primary" />
                  <span className="font-medium">Certificats mTLS (optionnel)</span>
                </div>

                {/* Client Certificate */}
                <div className="space-y-2">
                  <Label htmlFor="cert_client">Certificat Client (.pem)</Label>
                  <div className="flex gap-2">
                    <Input
                      id="cert_client_file"
                      type="file"
                      accept=".pem,.crt"
                      onChange={handleFileUpload("crewai_cert_client")}
                      className="flex-1"
                    />
                  </div>
                  {formData.crewai_cert_client && (
                    <div className="flex items-center gap-2 text-xs text-green-600">
                      <CheckCircle className="w-3 h-3" />
                      Certificat client chargé ({formData.crewai_cert_client.length} caractères)
                    </div>
                  )}
                  <Textarea
                    id="cert_client"
                    value={formData.crewai_cert_client}
                    onChange={(e) => setFormData({ ...formData, crewai_cert_client: e.target.value })}
                    placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
                    rows={4}
                    className="font-mono text-xs"
                  />
                </div>

                {/* CA Certificate */}
                <div className="space-y-2">
                  <Label htmlFor="cert_ca">Certificat CA (.pem)</Label>
                  <div className="flex gap-2">
                    <Input
                      id="cert_ca_file"
                      type="file"
                      accept=".pem,.crt"
                      onChange={handleFileUpload("crewai_cert_ca")}
                      className="flex-1"
                    />
                  </div>
                  {formData.crewai_cert_ca && (
                    <div className="flex items-center gap-2 text-xs text-green-600">
                      <CheckCircle className="w-3 h-3" />
                      Certificat CA chargé ({formData.crewai_cert_ca.length} caractères)
                    </div>
                  )}
                  <Textarea
                    id="cert_ca"
                    value={formData.crewai_cert_ca}
                    onChange={(e) => setFormData({ ...formData, crewai_cert_ca: e.target.value })}
                    placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
                    rows={4}
                    className="font-mono text-xs"
                  />
                </div>

                {/* Private Key Secret */}
                <div className="space-y-2">
                  <Label htmlFor="key_secret">Nom du secret (clé privée)</Label>
                  <Input
                    id="key_secret"
                    value={formData.crewai_key_client_secret}
                    onChange={(e) => setFormData({ ...formData, crewai_key_client_secret: e.target.value })}
                    placeholder="CREWAI_CLIENT_KEY_XXXX"
                  />
                  <p className="text-xs text-muted-foreground">
                    Le nom du secret Supabase contenant la clé privée du certificat client.
                    La clé privée ne doit jamais être stockée en clair dans la base de données.
                  </p>
                </div>
              </div>
            )}

            {/* Deployment Info - Only shown when mode is "client" */}
            {deploymentMode === "client" && deploymentInfo && (
              <div className="p-4 bg-muted/50 rounded-lg space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium">Dernière synchronisation :</span>
                  <span>{format(new Date(deploymentInfo.deployed_at), "dd MMM yyyy HH:mm", { locale: fr })}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium">Version déployée :</span>
                  <code className="text-xs bg-muted px-2 py-0.5 rounded">{deploymentInfo.config_hash}</code>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-between items-center pt-4 border-t">
              {deploymentMode === "client" ? (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={testConnection}
                    disabled={isTestingConnection || !formData.crewai_endpoint}
                  >
                    {isTestingConnection ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : connectionStatus === "success" ? (
                      <CheckCircle className="w-4 h-4 mr-2 text-green-600" />
                    ) : connectionStatus === "error" ? (
                      <XCircle className="w-4 h-4 mr-2 text-destructive" />
                    ) : (
                      <TestTube className="w-4 h-4 mr-2" />
                    )}
                    Tester
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={syncConfiguration}
                    disabled={isSyncing || !formData.crewai_endpoint}
                  >
                    {isSyncing ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4 mr-2" />
                    )}
                    Synchroniser
                  </Button>
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">
                  Configuration automatique sur serveur central
                </div>
              )}

              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : null}
                Enregistrer
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Sync Logs - Only shown when mode is "client" */}
      {deploymentMode === "client" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Historique des synchronisations</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingSyncLogs ? (
              <p className="text-center py-4 text-muted-foreground">Chargement...</p>
            ) : !syncLogs?.length ? (
              <p className="text-center py-4 text-muted-foreground">Aucune synchronisation effectuée</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Détails</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {syncLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-sm">
                        {format(new Date(log.created_at), "dd/MM/yyyy HH:mm", { locale: fr })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{log.sync_type}</Badge>
                      </TableCell>
                      <TableCell>{getSyncStatusBadge(log.status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-xs truncate">
                        {log.error_message || (log.response as any)?.latency_ms ? `${(log.response as any).latency_ms}ms` : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
