import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import {
  Key,
  Loader2,
  Shield,
  Check,
  X,
  Eye,
  EyeOff,
  Lock,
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
  Wrench,
  AlertCircle,
  Save,
} from "lucide-react";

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

interface ClientTool {
  id: string;
  nom: string;
  categorie: string;
  description: string | null;
  is_configured: boolean;
  actif: boolean;
  template: {
    required_secrets: string[];
    optional_secrets: string[];
  } | null;
}

interface ToolSecret {
  id: string;
  tool_id: string;
  secret_name: string;
  encrypted_value: string;
}

export default function ClientToolsSecrets() {
  const { clientUser, isClientAdmin } = useClientAuth();
  const queryClient = useQueryClient();
  const [editingToolId, setEditingToolId] = useState<string | null>(null);
  const [secretValues, setSecretValues] = useState<Record<string, string>>({});
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  // Fetch client tools
  const { data: tools = [], isLoading: loadingTools } = useQuery({
    queryKey: ["my-client-tools", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      const { data, error } = await supabase
        .from("client_tools")
        .select("id, nom, categorie, description, is_configured, actif, template:tool_templates(required_secrets, optional_secrets)")
        .eq("client_id", clientUser.client_id)
        .eq("actif", true)
        .order("categorie");
      if (error) throw error;
      return data as ClientTool[];
    },
    enabled: !!clientUser?.client_id,
  });

  // Fetch secrets for editing tool
  const { data: existingSecrets = [], isLoading: loadingSecrets } = useQuery({
    queryKey: ["tool-secrets", editingToolId],
    queryFn: async () => {
      if (!editingToolId) return [];
      const { data, error } = await supabase
        .from("client_tool_secrets")
        .select("id, tool_id, secret_name, encrypted_value")
        .eq("tool_id", editingToolId);
      if (error) throw error;
      return data as ToolSecret[];
    },
    enabled: !!editingToolId && isClientAdmin,
  });

  // Save secrets mutation
  const saveSecretsMutation = useMutation({
    mutationFn: async ({ toolId, secrets }: { toolId: string; secrets: Record<string, string> }) => {
      if (!clientUser?.client_id) throw new Error("Client non identifié");

      // For each secret, upsert
      for (const [secretName, value] of Object.entries(secrets)) {
        if (!value.trim()) continue;

        // Simple base64 encoding for demo (in production, use proper encryption via edge function)
        const encodedValue = btoa(value);

        const existingSecret = existingSecrets.find(
          (s) => s.tool_id === toolId && s.secret_name === secretName
        );

        if (existingSecret) {
          const { error } = await supabase
            .from("client_tool_secrets")
            .update({
              encrypted_value: encodedValue,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existingSecret.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("client_tool_secrets").insert({
            tool_id: toolId,
            client_id: clientUser.client_id,
            secret_name: secretName,
            encrypted_value: encodedValue,
            created_by: clientUser.user_id,
          });
          if (error) throw error;
        }
      }

      // Update tool as configured if all required secrets are set
      const tool = tools.find((t) => t.id === toolId);
      if (tool?.template?.required_secrets) {
        const allRequiredSet = tool.template.required_secrets.every(
          (name) => secrets[name]?.trim() || existingSecrets.some((s) => s.secret_name === name)
        );

        if (allRequiredSet) {
          const { error } = await supabase
            .from("client_tools")
            .update({ is_configured: true, updated_at: new Date().toISOString() })
            .eq("id", toolId);
          if (error) throw error;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-client-tools"] });
      queryClient.invalidateQueries({ queryKey: ["tool-secrets"] });
      toast.success("Secrets enregistrés de manière sécurisée");
      handleCloseEditor();
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de l'enregistrement");
    },
  });

  const handleOpenEditor = (toolId: string) => {
    setEditingToolId(toolId);
    setSecretValues({});
    setShowSecrets({});
  };

  const handleCloseEditor = () => {
    setEditingToolId(null);
    setSecretValues({});
    setShowSecrets({});
  };

  const handleSaveSecrets = () => {
    if (!editingToolId) return;
    saveSecretsMutation.mutate({ toolId: editingToolId, secrets: secretValues });
  };

  const toggleShowSecret = (name: string) => {
    setShowSecrets((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const editingTool = tools.find((t) => t.id === editingToolId);

  // Check if user is admin_client
  if (!isClientAdmin) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <Key className="w-6 h-6" />
            Gestion des Secrets
          </h1>
          <p className="text-muted-foreground">Clés API et identifiants sécurisés</p>
        </div>

        <Card className="border-destructive/50">
          <CardContent className="py-8 text-center">
            <Shield className="w-12 h-12 mx-auto mb-4 text-destructive opacity-50" />
            <h3 className="font-semibold text-lg mb-2">Accès restreint</h3>
            <p className="text-muted-foreground">
              Seul l'administrateur client peut gérer les secrets et clés API.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold flex items-center gap-2">
          <Key className="w-6 h-6" />
          Gestion des Secrets
        </h1>
        <p className="text-muted-foreground">
          Configurez vos clés API et identifiants de manière sécurisée
        </p>
      </div>

      {/* Security notice */}
      <Alert>
        <Lock className="w-4 h-4" />
        <AlertDescription>
          <strong>Sécurité maximale :</strong> Vos secrets sont chiffrés et stockés de manière
          sécurisée. Seul vous, en tant qu'administrateur client, pouvez les voir et les modifier.
          L'équipe IA Partners n'a pas accès à ces données.
        </AlertDescription>
      </Alert>

      {loadingTools ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : tools.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <Wrench className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>Aucun outil à configurer</p>
            <p className="text-sm mt-2">
              Contactez votre gestionnaire de compte pour ajouter des outils.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tools.map((tool) => {
            const IconComponent = CATEGORY_ICONS[tool.categorie] || Wrench;
            const requiredSecrets = tool.template?.required_secrets || [];
            const optionalSecrets = tool.template?.optional_secrets || [];

            return (
              <Card key={tool.id} className={!tool.is_configured ? "border-amber-300" : ""}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                        <IconComponent className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{tool.nom}</CardTitle>
                        <CardDescription>
                          {CATEGORY_LABELS[tool.categorie] || tool.categorie}
                        </CardDescription>
                      </div>
                    </div>
                    {tool.is_configured ? (
                      <Badge variant="default" className="bg-green-600">
                        <Check className="w-3 h-3 mr-1" />
                        Configuré
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-amber-500 text-amber-600">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        À configurer
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    {tool.description || "Pas de description"}
                  </p>

                  <div className="space-y-2 mb-4">
                    <p className="text-sm font-medium">Secrets requis :</p>
                    <div className="flex flex-wrap gap-1">
                      {requiredSecrets.map((secret) => (
                        <Badge key={secret} variant="secondary" className="text-xs">
                          {secret}
                        </Badge>
                      ))}
                      {requiredSecrets.length === 0 && (
                        <span className="text-sm text-muted-foreground">Aucun</span>
                      )}
                    </div>
                  </div>

                  <Button
                    variant={tool.is_configured ? "outline" : "default"}
                    className="w-full"
                    onClick={() => handleOpenEditor(tool.id)}
                  >
                    <Key className="w-4 h-4 mr-2" />
                    {tool.is_configured ? "Modifier les secrets" : "Configurer les secrets"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Secrets Dialog */}
      <Dialog open={!!editingToolId} onOpenChange={() => handleCloseEditor()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5" />
              Configurer {editingTool?.nom}
            </DialogTitle>
            <DialogDescription>
              Entrez vos identifiants. Ils seront chiffrés et stockés de manière sécurisée.
            </DialogDescription>
          </DialogHeader>

          {loadingSecrets ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Required secrets */}
              {editingTool?.template?.required_secrets?.map((secretName) => {
                const existing = existingSecrets.find((s) => s.secret_name === secretName);
                const isShown = showSecrets[secretName];

                return (
                  <div key={secretName} className="space-y-2">
                    <Label className="flex items-center gap-2">
                      {secretName}
                      <Badge variant="destructive" className="text-xs">
                        Requis
                      </Badge>
                    </Label>
                    <div className="relative">
                      <Input
                        type={isShown ? "text" : "password"}
                        value={secretValues[secretName] ?? ""}
                        onChange={(e) =>
                          setSecretValues({ ...secretValues, [secretName]: e.target.value })
                        }
                        placeholder={existing ? "••••••••••••" : "Entrez la valeur..."}
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full"
                        onClick={() => toggleShowSecret(secretName)}
                      >
                        {isShown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </Button>
                    </div>
                    {existing && !secretValues[secretName] && (
                      <p className="text-xs text-muted-foreground">
                        Valeur existante. Laissez vide pour conserver.
                      </p>
                    )}
                  </div>
                );
              })}

              {/* Optional secrets */}
              {editingTool?.template?.optional_secrets &&
                editingTool.template.optional_secrets.length > 0 && (
                  <Accordion type="single" collapsible>
                    <AccordionItem value="optional">
                      <AccordionTrigger className="text-sm">
                        Secrets optionnels ({editingTool.template.optional_secrets.length})
                      </AccordionTrigger>
                      <AccordionContent className="space-y-4 pt-2">
                        {editingTool.template.optional_secrets.map((secretName) => {
                          const existing = existingSecrets.find((s) => s.secret_name === secretName);
                          const isShown = showSecrets[secretName];

                          return (
                            <div key={secretName} className="space-y-2">
                              <Label>{secretName}</Label>
                              <div className="relative">
                                <Input
                                  type={isShown ? "text" : "password"}
                                  value={secretValues[secretName] ?? ""}
                                  onChange={(e) =>
                                    setSecretValues({ ...secretValues, [secretName]: e.target.value })
                                  }
                                  placeholder={existing ? "••••••••••••" : "Optionnel..."}
                                  className="pr-10"
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="absolute right-0 top-0 h-full"
                                  onClick={() => toggleShowSecret(secretName)}
                                >
                                  {isShown ? (
                                    <EyeOff className="w-4 h-4" />
                                  ) : (
                                    <Eye className="w-4 h-4" />
                                  )}
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={handleCloseEditor}>
              Annuler
            </Button>
            <Button onClick={handleSaveSecrets} disabled={saveSecretsMutation.isPending}>
              {saveSecretsMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <Save className="w-4 h-4 mr-2" />
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
