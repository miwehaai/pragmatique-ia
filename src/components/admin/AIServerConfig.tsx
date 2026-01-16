import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Server, Shield, TestTube, Loader2, CheckCircle, XCircle, Upload } from "lucide-react";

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

export function AIServerConfig({ clientId, client }: AIServerConfigProps) {
  const queryClient = useQueryClient();
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<"idle" | "success" | "error">("idle");
  
  const [formData, setFormData] = useState({
    crewai_endpoint: client.crewai_endpoint || "",
    crewai_cert_client: client.crewai_cert_client || "",
    crewai_cert_ca: client.crewai_cert_ca || "",
    crewai_key_client_secret: client.crewai_key_client_secret || "",
    ollama_model: client.ollama_model || "mistral",
  });

  const updateMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase
        .from("clients")
        .update({
          crewai_endpoint: data.crewai_endpoint || null,
          crewai_cert_client: data.crewai_cert_client || null,
          crewai_cert_ca: data.crewai_cert_ca || null,
          crewai_key_client_secret: data.crewai_key_client_secret || null,
          ollama_model: data.ollama_model || null,
        })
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Server className="w-5 h-5" />
          Configuration Serveur IA
        </CardTitle>
        <CardDescription>
          Configurez la connexion au serveur CrewAI/Ollama du client avec mTLS
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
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

          {/* mTLS Certificates Section */}
          <div className="space-y-4 p-4 border rounded-lg">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="w-4 h-4 text-primary" />
              <span className="font-medium">Certificats mTLS</span>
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

          {/* Actions */}
          <div className="flex justify-between items-center pt-4 border-t">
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
              Tester la connexion
            </Button>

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
  );
}
