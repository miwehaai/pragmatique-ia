import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Building2,
  Server,
  Shield,
  Bot,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Wifi,
  AlertTriangle,
  Sparkles,
  Cloud,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ClientCrewAIWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingClientId?: string;
  onComplete?: (clientId: string) => void;
}

type Step = "client" | "deployment" | "server" | "test" | "agent" | "complete";
type DeploymentMode = "central" | "client";

interface FormData {
  // Client selection
  selected_client_id: string;
  
  // Deployment mode
  deployment_mode: DeploymentMode;
  
  // Server config (only for client mode)
  crewai_endpoint: string;
  ollama_model: string;
  
  // First agent
  agent_nom: string;
  agent_role: string;
  agent_goal: string;
}

const STEPS_CENTRAL: { id: Step; label: string; icon: React.ElementType }[] = [
  { id: "client", label: "Client", icon: Building2 },
  { id: "deployment", label: "Mode", icon: Cloud },
  { id: "agent", label: "Agent", icon: Bot },
  { id: "complete", label: "Terminé", icon: CheckCircle2 },
];

const STEPS_CLIENT_SERVER: { id: Step; label: string; icon: React.ElementType }[] = [
  { id: "client", label: "Client", icon: Building2 },
  { id: "deployment", label: "Mode", icon: Cloud },
  { id: "server", label: "Serveur", icon: Server },
  { id: "test", label: "Test", icon: Shield },
  { id: "agent", label: "Agent", icon: Bot },
  { id: "complete", label: "Terminé", icon: CheckCircle2 },
];

const DEFAULT_FORM: FormData = {
  selected_client_id: "",
  deployment_mode: "central",
  crewai_endpoint: "",
  ollama_model: "llama3.2",
  agent_nom: "",
  agent_role: "",
  agent_goal: "",
};

export function ClientCrewAIWizard({ 
  open, 
  onOpenChange, 
  existingClientId,
  onComplete 
}: ClientCrewAIWizardProps) {
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState<Step>("client");
  const [formData, setFormData] = useState<FormData>({
    ...DEFAULT_FORM,
    selected_client_id: existingClientId || "",
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [connectionTest, setConnectionTest] = useState<{
    status: "idle" | "testing" | "success" | "error";
    message?: string;
    latency?: number;
  }>({ status: "idle" });

  // Fetch all clients
  const { data: clients = [], isLoading: isLoadingClients } = useQuery({
    queryKey: ["all-clients-wizard"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, nom_entreprise, email_contact, crewai_endpoint")
        .order("nom_entreprise");
      if (error) throw error;
      return data;
    },
    enabled: open,
  });

  // Filtered clients based on search
  const filteredClients = clients.filter(client =>
    client.nom_entreprise.toLowerCase().includes(searchQuery.toLowerCase()) ||
    client.email_contact.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Get selected client info
  const selectedClient = clients.find(c => c.id === formData.selected_client_id);

  // Dynamic steps based on deployment mode
  const STEPS = formData.deployment_mode === "central" ? STEPS_CENTRAL : STEPS_CLIENT_SERVER;
  const currentStepIndex = STEPS.findIndex(s => s.id === currentStep);
  const progress = ((currentStepIndex + 1) / STEPS.length) * 100;

  // Update client with server config
  const updateServerConfigMutation = useMutation({
    mutationFn: async () => {
      if (!formData.selected_client_id) throw new Error("Client non sélectionné");
      
      const { error } = await supabase
        .from("clients")
        .update({
          crewai_endpoint: formData.crewai_endpoint,
          ollama_model: formData.ollama_model,
        })
        .eq("id", formData.selected_client_id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      setCurrentStep("test");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  // Test connection
  const testConnection = async () => {
    if (!formData.crewai_endpoint) {
      toast.error("Veuillez entrer l'endpoint");
      return;
    }

    setConnectionTest({ status: "testing" });
    const startTime = Date.now();

    try {
      const { data, error } = await supabase.functions.invoke("crewai-test-connection", {
        body: { endpoint: formData.crewai_endpoint },
      });

      const latency = Date.now() - startTime;

      if (error || data?.error) {
        setConnectionTest({
          status: "error",
          message: error?.message || data?.error || "Connexion échouée",
        });
      } else {
        setConnectionTest({
          status: "success",
          message: "Connexion réussie",
          latency,
        });
      }
    } catch (err) {
      setConnectionTest({
        status: "error",
        message: err instanceof Error ? err.message : "Erreur inconnue",
      });
    }
  };

  // Create first agent
  const createAgentMutation = useMutation({
    mutationFn: async () => {
      if (!formData.selected_client_id) throw new Error("Client non sélectionné");
      
      // First create a project
      const { data: projet, error: projetError } = await supabase
        .from("projets")
        .insert({
          client_id: formData.selected_client_id,
          nom_projet: "Projet IA Principal",
          statut: "en_cours",
        })
        .select()
        .single();
      
      if (projetError) throw projetError;

      // Then create the agent
      const { error: agentError } = await supabase
        .from("agents_ia")
        .insert({
          projet_id: projet.id,
          nom_agent: formData.agent_nom,
          role_crewai: formData.agent_role,
          goal_crewai: formData.agent_goal,
          actif: true,
        });
      
      if (agentError) throw agentError;
    },
    onSuccess: () => {
      setCurrentStep("complete");
      queryClient.invalidateQueries({ queryKey: ["crewai-clients-monitoring"] });
      queryClient.invalidateQueries({ queryKey: ["all-clients"] });
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const handleNext = () => {
    switch (currentStep) {
      case "client":
        setCurrentStep("deployment");
        break;
      case "deployment":
        if (formData.deployment_mode === "central") {
          // Skip server config for central mode
          setCurrentStep("agent");
        } else {
          setCurrentStep("server");
        }
        break;
      case "server":
        updateServerConfigMutation.mutate();
        break;
      case "test":
        setCurrentStep("agent");
        break;
      case "agent":
        if (formData.agent_nom && formData.agent_role) {
          createAgentMutation.mutate();
        } else {
          setCurrentStep("complete");
        }
        break;
      case "complete":
        onComplete?.(formData.selected_client_id);
        onOpenChange(false);
        resetWizard();
        break;
    }
  };

  const handleBack = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStep(STEPS[prevIndex].id);
    }
  };

  const resetWizard = () => {
    setCurrentStep("client");
    setFormData({
      ...DEFAULT_FORM,
      selected_client_id: existingClientId || "",
    });
    setSearchQuery("");
    setConnectionTest({ status: "idle" });
  };

  const canProceed = () => {
    switch (currentStep) {
      case "client":
        return !!formData.selected_client_id;
      case "deployment":
        return true; // Always can proceed, just choosing mode
      case "server":
        return formData.crewai_endpoint;
      case "test":
        return connectionTest.status === "success";
      case "agent":
        return true; // Optional step
      case "complete":
        return true;
    }
  };

  const isLoading = updateServerConfigMutation.isPending || createAgentMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Assistant de configuration CrewAI
          </DialogTitle>
        </DialogHeader>

        {/* Progress */}
        <div className="space-y-4">
          <Progress value={progress} className="h-2" />
          
          <div className="flex justify-between">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              const isActive = step.id === currentStep;
              const isCompleted = index < currentStepIndex;
              
              return (
                <div
                  key={step.id}
                  className={cn(
                    "flex flex-col items-center gap-1",
                    isActive && "text-primary",
                    isCompleted && "text-green-600",
                    !isActive && !isCompleted && "text-muted-foreground"
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center border-2",
                    isActive && "border-primary bg-primary/10",
                    isCompleted && "border-green-500 bg-green-100",
                    !isActive && !isCompleted && "border-muted"
                  )}>
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Icon className="w-4 h-4" />
                    )}
                  </div>
                  <span className="text-xs font-medium">{step.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Content */}
        <div className="min-h-[300px] py-4">
          {currentStep === "client" && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <Building2 className="w-12 h-12 mx-auto text-primary mb-2" />
                <h3 className="text-lg font-semibold">Sélectionner un client</h3>
                <p className="text-sm text-muted-foreground">
                  Choisissez le client à configurer
                </p>
              </div>
              
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher un client..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              {/* Client list */}
              <div className="border rounded-lg max-h-[200px] overflow-y-auto">
                {isLoadingClients ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredClients.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    Aucun client trouvé
                  </div>
                ) : (
                  filteredClients.map((client) => (
                    <div
                      key={client.id}
                      onClick={() => setFormData({ ...formData, selected_client_id: client.id })}
                      className={cn(
                        "flex items-center justify-between p-3 cursor-pointer hover:bg-muted/50 border-b last:border-b-0",
                        formData.selected_client_id === client.id && "bg-primary/10 border-l-4 border-l-primary"
                      )}
                    >
                      <div>
                        <p className="font-medium">{client.nom_entreprise}</p>
                        <p className="text-sm text-muted-foreground">{client.email_contact}</p>
                      </div>
                      {client.crewai_endpoint ? (
                        <Badge variant="outline" className="text-green-600 border-green-600">
                          <Server className="w-3 h-3 mr-1" />
                          Configuré
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          <Cloud className="w-3 h-3 mr-1" />
                          Central
                        </Badge>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Selected client info */}
              {selectedClient && (
                <div className="bg-muted/50 rounded-lg p-3 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                  <div>
                    <p className="font-medium">{selectedClient.nom_entreprise}</p>
                    <p className="text-xs text-muted-foreground">
                      {selectedClient.crewai_endpoint || "Serveur central"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {currentStep === "deployment" && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <Cloud className="w-12 h-12 mx-auto text-primary mb-2" />
                <h3 className="text-lg font-semibold">Mode de déploiement</h3>
                <p className="text-sm text-muted-foreground">
                  Choisissez où les agents IA seront exécutés
                </p>
              </div>
              
              <RadioGroup
                value={formData.deployment_mode}
                onValueChange={(value) => setFormData({ ...formData, deployment_mode: value as DeploymentMode })}
                className="grid grid-cols-2 gap-4"
              >
                <div className="relative">
                  <RadioGroupItem value="central" id="wizard-mode-central" className="peer sr-only" />
                  <Label
                    htmlFor="wizard-mode-central"
                    className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-6 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary cursor-pointer"
                  >
                    <Cloud className="mb-3 h-8 w-8" />
                    <span className="font-semibold">Serveur Central</span>
                    <span className="text-xs text-muted-foreground text-center mt-2">
                      Exécution sur notre infrastructure. Aucune configuration requise.
                    </span>
                  </Label>
                </div>
                <div className="relative">
                  <RadioGroupItem value="client" id="wizard-mode-client" className="peer sr-only" />
                  <Label
                    htmlFor="wizard-mode-client"
                    className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-6 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary cursor-pointer"
                  >
                    <Building2 className="mb-3 h-8 w-8" />
                    <span className="font-semibold">Serveur Client</span>
                    <span className="text-xs text-muted-foreground text-center mt-2">
                      Exécution sur l'infrastructure du client avec mTLS.
                    </span>
                  </Label>
                </div>
              </RadioGroup>
            </div>
          )}

          {currentStep === "server" && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <Server className="w-12 h-12 mx-auto text-primary mb-2" />
                <h3 className="text-lg font-semibold">Configuration du serveur CrewAI</h3>
                <p className="text-sm text-muted-foreground">
                  Configurez l'endpoint et le modèle IA pour ce client
                </p>
              </div>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="crewai_endpoint">Endpoint CrewAI *</Label>
                  <Input
                    id="crewai_endpoint"
                    value={formData.crewai_endpoint}
                    onChange={(e) => setFormData({ ...formData, crewai_endpoint: e.target.value })}
                    placeholder="https://crewai.client.com:8000"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    URL du serveur Flask CrewAI du client
                  </p>
                </div>
                
                <div>
                  <Label htmlFor="ollama_model">Modèle Ollama</Label>
                  <Input
                    id="ollama_model"
                    value={formData.ollama_model}
                    onChange={(e) => setFormData({ ...formData, ollama_model: e.target.value })}
                    placeholder="llama3.2"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Modèle par défaut utilisé par ce client
                  </p>
                </div>
              </div>
            </div>
          )}

          {currentStep === "test" && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <Shield className="w-12 h-12 mx-auto text-primary mb-2" />
                <h3 className="text-lg font-semibold">Test de connexion</h3>
                <p className="text-sm text-muted-foreground">
                  Vérifiez que le serveur CrewAI est accessible
                </p>
              </div>
              
              <div className="space-y-4">
                <div className="p-4 bg-muted rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Endpoint</span>
                    <code className="text-xs bg-background px-2 py-1 rounded">
                      {formData.crewai_endpoint}
                    </code>
                  </div>
                </div>
                
                <div className="flex justify-center">
                  <Button 
                    onClick={testConnection}
                    disabled={connectionTest.status === "testing"}
                    size="lg"
                    className="gap-2"
                  >
                    {connectionTest.status === "testing" ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Test en cours...
                      </>
                    ) : (
                      <>
                        <Wifi className="w-4 h-4" />
                        Tester la connexion
                      </>
                    )}
                  </Button>
                </div>
                
                {connectionTest.status !== "idle" && connectionTest.status !== "testing" && (
                  <div className={cn(
                    "p-4 rounded-lg flex items-center gap-3",
                    connectionTest.status === "success" && "bg-green-50 border border-green-200",
                    connectionTest.status === "error" && "bg-red-50 border border-red-200"
                  )}>
                    {connectionTest.status === "success" ? (
                      <>
                        <CheckCircle2 className="w-6 h-6 text-green-600" />
                        <div>
                          <p className="font-medium text-green-800">Connexion réussie !</p>
                          <p className="text-sm text-green-600">
                            Latence : {connectionTest.latency}ms
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-6 h-6 text-red-600" />
                        <div>
                          <p className="font-medium text-red-800">Échec de la connexion</p>
                          <p className="text-sm text-red-600">{connectionTest.message}</p>
                        </div>
                      </>
                    )}
                  </div>
                )}
                
                {connectionTest.status === "error" && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-sm text-amber-800">
                      <p className="font-medium">Vérifiez les points suivants :</p>
                      <ul className="list-disc list-inside mt-1 space-y-1">
                        <li>Le serveur CrewAI est démarré</li>
                        <li>L'URL est correcte et accessible</li>
                        <li>Les certificats sont valides</li>
                        <li>Le pare-feu autorise les connexions</li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {currentStep === "agent" && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <Bot className="w-12 h-12 mx-auto text-primary mb-2" />
                <h3 className="text-lg font-semibold">Premier agent IA (optionnel)</h3>
                <p className="text-sm text-muted-foreground">
                  Créez un premier agent pour démarrer rapidement
                </p>
              </div>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="agent_nom">Nom de l'agent</Label>
                  <Input
                    id="agent_nom"
                    value={formData.agent_nom}
                    onChange={(e) => setFormData({ ...formData, agent_nom: e.target.value })}
                    placeholder="Assistant Commercial"
                  />
                </div>
                
                <div>
                  <Label htmlFor="agent_role">Rôle</Label>
                  <Input
                    id="agent_role"
                    value={formData.agent_role}
                    onChange={(e) => setFormData({ ...formData, agent_role: e.target.value })}
                    placeholder="Expert en vente et relation client"
                  />
                </div>
                
                <div>
                  <Label htmlFor="agent_goal">Objectif</Label>
                  <Textarea
                    id="agent_goal"
                    value={formData.agent_goal}
                    onChange={(e) => setFormData({ ...formData, agent_goal: e.target.value })}
                    placeholder="Aider les clients à trouver les produits adaptés à leurs besoins..."
                    rows={3}
                  />
                </div>
                
                <p className="text-xs text-muted-foreground text-center">
                  Vous pouvez ignorer cette étape et créer des agents plus tard depuis AI Studio
                </p>
              </div>
            </div>
          )}

          {currentStep === "complete" && (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Configuration terminée !</h3>
              <p className="text-muted-foreground mb-6">
                Le client est maintenant configuré avec son serveur CrewAI.
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                <Badge variant="secondary" className="gap-1">
                  <Building2 className="w-3 h-3" />
                  {selectedClient?.nom_entreprise || "Client"}
                </Badge>
                <Badge variant="secondary" className="gap-1">
                  <Server className="w-3 h-3" />
                  Endpoint configuré
                </Badge>
                {formData.agent_nom && (
                  <Badge variant="secondary" className="gap-1">
                    <Bot className="w-3 h-3" />
                    1 agent créé
                  </Badge>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex justify-between">
          <Button
            variant="outline"
            onClick={handleBack}
            disabled={currentStepIndex === 0 || isLoading}
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            Retour
          </Button>
          
          <Button
            onClick={handleNext}
            disabled={!canProceed() || isLoading}
          >
            {isLoading && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
            {currentStep === "complete" ? (
              "Terminer"
            ) : currentStep === "agent" ? (
              formData.agent_nom ? "Créer l'agent" : "Ignorer"
            ) : (
              <>
                Suivant
                <ArrowRight className="w-4 h-4 ml-1" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
