import { useState, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Bot,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Server,
  Cloud,
  Settings,
  Wrench,
  User,
  Zap,
  Shield,
  Play,
  FileCheck,
  Rocket,
  Target,
  Building,
  Eye,
  RefreshCw,
} from "lucide-react";

interface Agent {
  id: string;
  nom: string;
  prenom?: string;
  description?: string;
  mission?: string;
  instructions?: string;
  agent_type: string;
  role_crewai?: string;
  goal_crewai?: string;
  backstory_crewai?: string;
  tools_crewai?: any;
  config_crewai?: any;
  actif?: boolean;
  usage_type?: string;
  categorie?: string;
  max_iter?: number;
  max_rpm?: number;
  allow_delegation?: boolean;
}

interface Client {
  id: string;
  nom_entreprise: string;
}

interface ValidationResult {
  valid: boolean;
  message: string;
  severity: "success" | "warning" | "error";
}

interface StepValidation {
  step: number;
  title: string;
  checks: {
    label: string;
    result: ValidationResult;
  }[];
  isComplete: boolean;
}

interface AgentDeploymentWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agent: Agent | null;
  onDeploymentComplete?: (deploymentId: string) => void;
}

const STEPS = [
  { id: 1, title: "Vérification", icon: FileCheck, description: "Configuration de base" },
  { id: 2, title: "CrewAI", icon: Settings, description: "Paramètres IA" },
  { id: 3, title: "Cible", icon: Target, description: "Destination de déploiement" },
  { id: 4, title: "Déploiement", icon: Rocket, description: "Lancement et tests" },
];

export function AgentDeploymentWizard({
  open,
  onOpenChange,
  agent,
  onDeploymentComplete,
}: AgentDeploymentWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isDeploying, setIsDeploying] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isDeployed, setIsDeployed] = useState(false);
  const [deployedId, setDeployedId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    status: string;
    latencyMs?: number;
    message?: string;
    pingOk?: boolean;
    modelLoaded?: boolean;
    functionalTest?: boolean;
  } | null>(null);

  // Deployment config
  const [deploymentTarget, setDeploymentTarget] = useState<"central" | "external">("central");
  const [externalEndpoint, setExternalEndpoint] = useState("");
  const [usageType, setUsageType] = useState<"internal" | "client">("internal");
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [autoActivate, setAutoActivate] = useState(true);

  // Fetch clients for client deployment
  const [clients, setClients] = useState<Client[]>([]);
  
  useEffect(() => {
    const fetchClients = async () => {
      if (open && usageType === "client") {
        const { data } = await (supabase.from("clients") as any)
          .select("id, nom_entreprise")
          .eq("actif", true)
          .order("nom_entreprise");
        if (data) {
          setClients(data.map((c: { id: string; nom_entreprise: string }) => ({ 
            id: c.id, 
            nom_entreprise: c.nom_entreprise 
          })));
        }
      }
    };
    fetchClients();
  }, [open, usageType]);

  // Reset state when dialog opens
  useEffect(() => {
    if (open && agent) {
      setCurrentStep(1);
      setTestResult(null);
      setIsDeployed(false);
      setDeployedId(null);
      setUsageType(agent.usage_type === "client" ? "client" : "internal");
      setDeploymentTarget("central");
      setExternalEndpoint("");
      setSelectedClientId("");
      setAutoActivate(true);
    }
  }, [open, agent]);

  // Validation functions
  const validateBasicConfig = useCallback((): StepValidation => {
    if (!agent) return { step: 1, title: "Configuration de base", checks: [], isComplete: false };

    const checks: StepValidation["checks"] = [];

    // Name check
    checks.push({
      label: "Nom de l'agent",
      result: agent.nom?.trim()
        ? { valid: true, message: "Nom défini", severity: "success" }
        : { valid: false, message: "Nom manquant", severity: "error" },
    });

    // Description check
    checks.push({
      label: "Description",
      result: agent.description?.trim()
        ? { valid: true, message: "Description renseignée", severity: "success" }
        : { valid: false, message: "Description recommandée", severity: "warning" },
    });

    // Mission check
    checks.push({
      label: "Mission",
      result: agent.mission?.trim()
        ? { valid: true, message: "Mission définie", severity: "success" }
        : { valid: false, message: "Mission recommandée pour le contexte", severity: "warning" },
    });

    // Instructions check
    checks.push({
      label: "Instructions",
      result: agent.instructions?.trim()
        ? { valid: true, message: `${agent.instructions.length} caractères`, severity: "success" }
        : { valid: false, message: "Instructions recommandées", severity: "warning" },
    });

    // Agent type check
    checks.push({
      label: "Type d'agent",
      result: agent.agent_type
        ? { valid: true, message: agent.agent_type, severity: "success" }
        : { valid: false, message: "Type non défini", severity: "error" },
    });

    const hasErrors = checks.some(c => !c.result.valid && c.result.severity === "error");
    
    return {
      step: 1,
      title: "Configuration de base",
      checks,
      isComplete: !hasErrors,
    };
  }, [agent]);

  const validateCrewAIConfig = useCallback((): StepValidation => {
    if (!agent) return { step: 2, title: "Configuration CrewAI", checks: [], isComplete: false };

    const checks: StepValidation["checks"] = [];

    // Role check
    checks.push({
      label: "Rôle CrewAI",
      result: agent.role_crewai?.trim()
        ? { valid: true, message: agent.role_crewai.substring(0, 50) + "...", severity: "success" }
        : { valid: false, message: "Rôle non défini", severity: "error" },
    });

    // Goal check
    checks.push({
      label: "Objectif (Goal)",
      result: agent.goal_crewai?.trim()
        ? { valid: true, message: "Objectif défini", severity: "success" }
        : { valid: false, message: "Objectif requis pour CrewAI", severity: "error" },
    });

    // Backstory check
    checks.push({
      label: "Historique (Backstory)",
      result: agent.backstory_crewai?.trim()
        ? { valid: true, message: "Contexte défini", severity: "success" }
        : { valid: false, message: "Backstory recommandé", severity: "warning" },
    });

    // Tools check
    const tools = agent.tools_crewai;
    const toolCount = Array.isArray(tools) ? tools.length : 0;
    checks.push({
      label: "Outils configurés",
      result: toolCount > 0
        ? { valid: true, message: `${toolCount} outil(s) actif(s)`, severity: "success" }
        : { valid: false, message: "Aucun outil - fonctionnalités limitées", severity: "warning" },
    });

    // Max iterations check
    checks.push({
      label: "Itérations max",
      result: agent.max_iter && agent.max_iter > 0
        ? { valid: true, message: `${agent.max_iter} itérations`, severity: "success" }
        : { valid: false, message: "Valeur par défaut utilisée", severity: "warning" },
    });

    // Delegation check
    checks.push({
      label: "Délégation",
      result: { 
        valid: true, 
        message: agent.allow_delegation ? "Activée" : "Désactivée", 
        severity: "success" 
      },
    });

    const hasErrors = checks.some(c => !c.result.valid && c.result.severity === "error");
    
    return {
      step: 2,
      title: "Configuration CrewAI",
      checks,
      isComplete: !hasErrors,
    };
  }, [agent]);

  const validateDeploymentTarget = useCallback((): StepValidation => {
    const checks: StepValidation["checks"] = [];

    // Deployment target check
    checks.push({
      label: "Cible de déploiement",
      result: {
        valid: true,
        message: deploymentTarget === "central" ? "Serveur central Ollama" : "Serveur externe",
        severity: "success",
      },
    });

    // External endpoint check (if external)
    if (deploymentTarget === "external") {
      const isValidUrl = externalEndpoint.startsWith("http://") || externalEndpoint.startsWith("https://");
      checks.push({
        label: "URL du serveur externe",
        result: isValidUrl
          ? { valid: true, message: externalEndpoint, severity: "success" }
          : { valid: false, message: "URL invalide (http:// ou https://)", severity: "error" },
      });
    }

    // Usage type check
    checks.push({
      label: "Type d'utilisation",
      result: {
        valid: true,
        message: usageType === "internal" ? "Usage interne" : "Pour client",
        severity: "success",
      },
    });

    // Client selection check (if client usage)
    if (usageType === "client") {
      const selectedClient = clients.find(c => c.id === selectedClientId);
      checks.push({
        label: "Client assigné",
        result: selectedClient
          ? { valid: true, message: selectedClient.nom_entreprise, severity: "success" }
          : { valid: false, message: "Veuillez sélectionner un client", severity: "error" },
      });
    }

    // Auto-activation check
    checks.push({
      label: "Activation automatique",
      result: {
        valid: true,
        message: autoActivate ? "Oui - agent actif après déploiement" : "Non - activation manuelle requise",
        severity: "success",
      },
    });

    const hasErrors = checks.some(c => !c.result.valid && c.result.severity === "error");
    
    return {
      step: 3,
      title: "Configuration de déploiement",
      checks,
      isComplete: !hasErrors,
    };
  }, [deploymentTarget, externalEndpoint, usageType, selectedClientId, clients, autoActivate]);

  const validateHealthTest = useCallback((): StepValidation => {
    const checks: StepValidation["checks"] = [];

    if (!testResult) {
      checks.push({
        label: "Test de santé",
        result: { valid: false, message: "Test non effectué", severity: "warning" },
      });
      return { step: 4, title: "Test de validation", checks, isComplete: false };
    }

    // Ping test
    checks.push({
      label: "Connectivité serveur",
      result: testResult.pingOk
        ? { valid: true, message: "Serveur accessible", severity: "success" }
        : { valid: false, message: "Serveur inaccessible", severity: "error" },
    });

    // Model loaded
    if (testResult.modelLoaded !== undefined) {
      checks.push({
        label: "Modèle IA",
        result: testResult.modelLoaded
          ? { valid: true, message: "Modèle chargé", severity: "success" }
          : { valid: false, message: "Modèle non disponible", severity: "error" },
      });
    }

    // Functional test
    if (testResult.functionalTest !== undefined) {
      checks.push({
        label: "Test fonctionnel",
        result: testResult.functionalTest
          ? { valid: true, message: "Agent répond correctement", severity: "success" }
          : { valid: false, message: "L'agent ne répond pas", severity: "error" },
      });
    }

    // Latency
    if (testResult.latencyMs) {
      const latencyStatus = testResult.latencyMs < 500 ? "success" : testResult.latencyMs < 2000 ? "warning" : "error";
      checks.push({
        label: "Latence",
        result: {
          valid: latencyStatus !== "error",
          message: `${testResult.latencyMs}ms`,
          severity: latencyStatus,
        },
      });
    }

    // Overall status
    checks.push({
      label: "Statut global",
      result: testResult.status === "operational"
        ? { valid: true, message: "Opérationnel", severity: "success" }
        : testResult.status === "degraded"
        ? { valid: true, message: "Dégradé mais fonctionnel", severity: "warning" }
        : { valid: false, message: testResult.message || "Non opérationnel", severity: "error" },
    });

    const isOperational = testResult.status === "operational" || testResult.status === "degraded";
    
    return {
      step: 4,
      title: "Test de validation",
      checks,
      isComplete: isOperational,
    };
  }, [testResult]);

  // Get current step validation
  const getStepValidation = (step: number): StepValidation => {
    switch (step) {
      case 1: return validateBasicConfig();
      case 2: return validateCrewAIConfig();
      case 3: return validateDeploymentTarget();
      case 4: return validateHealthTest();
      default: return { step, title: "", checks: [], isComplete: false };
    }
  };

  const currentValidation = getStepValidation(currentStep);

  // Run health test
  const runHealthTest = async () => {
    if (!agent) return;
    
    setIsTesting(true);
    setTestResult(null);

    try {
      // For now, we test the central server connectivity
      // In production, this would test the specific deployment target
      const { data, error } = await supabase.functions.invoke("agent-health-check", {
        body: { agentId: agent.id, deepTest: true },
      });

      if (error) throw error;

      if (data?.results?.[0]) {
        setTestResult(data.results[0]);
      } else if (data?.summary?.centralServerStatus) {
        // Use central server status for new deployments
        const central = data.summary.centralServerStatus;
        setTestResult({
          status: central.modelsLoaded && central.functionalTestPassed ? "operational" : 
                  central.modelsLoaded ? "degraded" : "offline",
          latencyMs: central.latencyMs,
          pingOk: central.modelsLoaded,
          modelLoaded: central.modelsLoaded,
          functionalTest: central.functionalTestPassed,
          message: central.modelsLoaded ? "Serveur central prêt" : "Serveur central indisponible",
        });
      }
    } catch (err) {
      console.error("Health test failed:", err);
      setTestResult({
        status: "offline",
        pingOk: false,
        message: "Erreur lors du test",
      });
      toast.error("Erreur lors du test de santé");
    } finally {
      setIsTesting(false);
    }
  };

  // Deploy agent
  const deployAgent = async () => {
    if (!agent) return;
    
    setIsDeploying(true);

    try {
      const clientId = usageType === "client" ? selectedClientId : null;
      
      if (usageType === "client" && !clientId) {
        toast.error("Veuillez sélectionner un client");
        setIsDeploying(false);
        return;
      }

      // Create deployment record
      const { data: deployment, error: deployError } = await supabase
        .from("agent_deployments")
        .insert({
          source_agent_id: agent.id,
          client_id: clientId || "00000000-0000-0000-0000-000000000000", // Default for internal
          nom: agent.nom,
          prenom: agent.prenom,
          description: agent.description,
          mission: agent.mission,
          instructions: agent.instructions,
          agent_type: agent.agent_type,
          role_crewai: agent.role_crewai,
          goal_crewai: agent.goal_crewai,
          backstory_crewai: agent.backstory_crewai,
          tools_crewai: agent.tools_crewai,
          config_crewai: agent.config_crewai,
          max_iter: agent.max_iter,
          max_rpm: agent.max_rpm,
          allow_delegation: agent.allow_delegation,
          deployment_target: deploymentTarget,
          endpoint_url: deploymentTarget === "external" ? externalEndpoint : null,
          status: "deployed",
          actif: autoActivate,
          deployed_at: new Date().toISOString(),
        })
        .select("id")
        .single();

      if (deployError) throw deployError;

      // Update agent usage type if changed
      if (agent.usage_type !== usageType) {
        await supabase
          .from("agents")
          .update({ usage_type: usageType })
          .eq("id", agent.id);
      }

      setDeployedId(deployment.id);
      setIsDeployed(true);
      toast.success(`Agent "${agent.nom}" déployé avec succès!`);
      
    } catch (err) {
      console.error("Deployment failed:", err);
      toast.error("Erreur lors du déploiement");
    } finally {
      setIsDeploying(false);
    }
  };

  // Finish and close
  const finishDeployment = () => {
    if (deployedId) {
      onDeploymentComplete?.(deployedId);
    }
    onOpenChange(false);
  };

  const canProceed = currentValidation.isComplete;
  const canDeploy = 
    validateBasicConfig().isComplete &&
    validateCrewAIConfig().isComplete &&
    validateDeploymentTarget().isComplete;

  if (!agent) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Rocket className="w-5 h-5 text-primary" />
            Assistant de déploiement
          </DialogTitle>
          <DialogDescription>
            Déploiement guidé de <strong>{agent.prenom} {agent.nom}</strong>
          </DialogDescription>
        </DialogHeader>

        {/* Progress Steps */}
        <div className="flex items-center justify-between px-4 py-3 bg-muted/50 rounded-lg">
          {STEPS.map((step, idx) => {
            const StepIcon = step.icon;
            const validation = getStepValidation(step.id);
            const isActive = currentStep === step.id;
            const isComplete = validation.isComplete && currentStep > step.id;
            const hasErrors = validation.checks.some(c => !c.result.valid && c.result.severity === "error");
            
            return (
              <div key={step.id} className="flex items-center">
                <button
                  onClick={() => setCurrentStep(step.id)}
                  className={cn(
                    "flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors",
                    isActive && "bg-background shadow-sm",
                    !isActive && "hover:bg-muted"
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center",
                    isActive && "bg-primary text-primary-foreground",
                    isComplete && "bg-green-500 text-white",
                    hasErrors && currentStep > step.id && "bg-red-500 text-white",
                    !isActive && !isComplete && !hasErrors && "bg-muted-foreground/20"
                  )}>
                    {isComplete ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : hasErrors && currentStep > step.id ? (
                      <XCircle className="w-4 h-4" />
                    ) : (
                      <StepIcon className="w-4 h-4" />
                    )}
                  </div>
                  <span className={cn(
                    "text-xs font-medium",
                    isActive && "text-primary",
                    !isActive && "text-muted-foreground"
                  )}>
                    {step.title}
                  </span>
                </button>
                {idx < STEPS.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-muted-foreground mx-2" />
                )}
              </div>
            );
          })}
        </div>

        {/* Step Content */}
        <ScrollArea className="flex-1 min-h-0 pr-4">
          <div className="space-y-4 py-4">
            {/* Step 1: Basic Configuration */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-lg font-medium">
                  <FileCheck className="w-5 h-5 text-primary" />
                  Vérification de la configuration de base
                </div>
                <p className="text-sm text-muted-foreground">
                  Vérifie que l'agent dispose des informations essentielles pour fonctionner.
                </p>
                <ValidationChecklist checks={currentValidation.checks} />
                
                {!currentValidation.isComplete && (
                  <Card className="border-destructive/30 bg-destructive/5">
                    <CardContent className="pt-4">
                      <div className="flex items-start gap-3">
                        <AlertTriangle className="w-5 h-5 text-destructive mt-0.5" />
                        <div>
                          <p className="font-medium text-destructive">
                            Configuration incomplète
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Retournez à l'éditeur d'agent pour compléter les champs obligatoires.
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* Step 2: CrewAI Configuration */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-lg font-medium">
                  <Settings className="w-5 h-5 text-primary" />
                  Configuration CrewAI
                </div>
                <p className="text-sm text-muted-foreground">
                  Paramètres spécifiques à l'exécution de l'agent dans l'écosystème CrewAI.
                </p>
                <ValidationChecklist checks={currentValidation.checks} />
              </div>
            )}

            {/* Step 3: Deployment Target */}
            {currentStep === 3 && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 text-lg font-medium">
                  <Target className="w-5 h-5 text-primary" />
                  Configuration du déploiement
                </div>

                {/* Deployment target selection */}
                <div className="space-y-3">
                  <Label>Serveur de déploiement</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <Card
                      className={cn(
                        "cursor-pointer transition-all hover:border-primary/50",
                        deploymentTarget === "central" && "border-primary ring-2 ring-primary/20"
                      )}
                      onClick={() => setDeploymentTarget("central")}
                    >
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-3">
                          <Cloud className="w-8 h-8 text-primary" />
                          <div>
                            <p className="font-medium">Serveur Central</p>
                            <p className="text-xs text-muted-foreground">
                              Ollama mutualisé
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card
                      className={cn(
                        "cursor-pointer transition-all hover:border-primary/50",
                        deploymentTarget === "external" && "border-primary ring-2 ring-primary/20"
                      )}
                      onClick={() => setDeploymentTarget("external")}
                    >
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-3">
                          <Server className="w-8 h-8 text-accent" />
                          <div>
                            <p className="font-medium">Serveur Externe</p>
                            <p className="text-xs text-muted-foreground">
                              Endpoint dédié
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {deploymentTarget === "external" && (
                  <div className="space-y-2">
                    <Label htmlFor="endpoint">URL du serveur externe</Label>
                    <Input
                      id="endpoint"
                      placeholder="https://ollama.example.com"
                      value={externalEndpoint}
                      onChange={(e) => setExternalEndpoint(e.target.value)}
                    />
                  </div>
                )}

                <Separator />

                {/* Usage type */}
                <div className="space-y-3">
                  <Label>Type d'utilisation</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <Card
                      className={cn(
                        "cursor-pointer transition-all hover:border-primary/50",
                        usageType === "internal" && "border-primary ring-2 ring-primary/20"
                      )}
                      onClick={() => setUsageType("internal")}
                    >
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-3">
                          <Shield className="w-8 h-8 text-primary" />
                          <div>
                            <p className="font-medium">Interne</p>
                            <p className="text-xs text-muted-foreground">
                              Usage I-A Partners
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card
                      className={cn(
                        "cursor-pointer transition-all hover:border-primary/50",
                        usageType === "client" && "border-primary ring-2 ring-primary/20"
                      )}
                      onClick={() => setUsageType("client")}
                    >
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-3">
                          <Building className="w-8 h-8 text-accent" />
                          <div>
                            <p className="font-medium">Client</p>
                            <p className="text-xs text-muted-foreground">
                              Déployé chez un client
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {usageType === "client" && (
                  <div className="space-y-2">
                    <Label htmlFor="client">Sélectionner le client</Label>
                    <Select value={selectedClientId} onValueChange={setSelectedClientId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choisir un client..." />
                      </SelectTrigger>
                      <SelectContent>
                        {clients.map((client) => (
                          <SelectItem key={client.id} value={client.id}>
                            {client.nom_entreprise}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <Separator />

                {/* Auto-activation */}
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="auto-activate">Activer après déploiement</Label>
                    <p className="text-xs text-muted-foreground">
                      L'agent sera immédiatement disponible
                    </p>
                  </div>
                  <Switch
                    id="auto-activate"
                    checked={autoActivate}
                    onCheckedChange={setAutoActivate}
                  />
                </div>

                <Separator />

                <ValidationChecklist checks={currentValidation.checks} />
              </div>
            )}

            {/* Step 4: Deployment & Health Test */}
            {currentStep === 4 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-lg font-medium">
                  <Rocket className="w-5 h-5 text-primary" />
                  Déploiement de l'agent
                </div>
                <p className="text-sm text-muted-foreground">
                  {!isDeployed 
                    ? "Déployez l'agent puis testez sa santé pour vérifier qu'il est opérationnel."
                    : "Agent déployé. Vous pouvez maintenant tester sa santé."
                  }
                </p>

                {!isDeployed ? (
                  <Card>
                    <CardContent className="pt-6">
                      <div className="flex flex-col items-center gap-4">
                        <Rocket className="w-12 h-12 text-muted-foreground" />
                        <p className="text-center text-muted-foreground">
                          Cliquez sur le bouton ci-dessous pour déployer l'agent.
                          Une fois déployé, vous pourrez tester sa santé.
                        </p>
                        <Button
                          onClick={deployAgent}
                          disabled={!canDeploy || isDeploying}
                          className="bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90"
                        >
                          {isDeploying ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Déploiement en cours...
                            </>
                          ) : (
                            <>
                              <Rocket className="w-4 h-4 mr-2" />
                              Déployer l'agent
                            </>
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <>
                    <Card className="border-primary/30 bg-primary/5">
                      <CardContent className="pt-6">
                        <div className="flex flex-col items-center gap-4">
                          <CheckCircle2 className="w-12 h-12 text-primary" />
                          <p className="text-center font-medium text-primary">
                            Agent déployé avec succès!
                          </p>
                          <p className="text-center text-sm text-muted-foreground">
                            Vous pouvez maintenant vérifier sa santé ou fermer cet assistant.
                          </p>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2">
                          <Play className="w-4 h-4" />
                          Test de santé (optionnel)
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex flex-col items-center gap-4">
                          {!testResult && !isTesting && (
                            <p className="text-center text-sm text-muted-foreground">
                              Testez la connectivité et la disponibilité du serveur de déploiement.
                            </p>
                          )}

                          {isTesting && (
                            <>
                              <Loader2 className="w-8 h-8 text-primary animate-spin" />
                              <p className="text-center text-sm">
                                Test en cours... Vérification de la connectivité et du modèle IA.
                              </p>
                            </>
                          )}

                          {testResult && !isTesting && (
                            <>
                              {testResult.status === "operational" ? (
                                <CheckCircle2 className="w-8 h-8 text-primary" />
                              ) : testResult.status === "degraded" ? (
                                <AlertTriangle className="w-8 h-8 text-muted-foreground" />
                              ) : (
                                <XCircle className="w-8 h-8 text-destructive" />
                              )}
                              <p className={cn(
                                "text-center text-sm font-medium",
                                testResult.status === "operational" && "text-primary",
                                testResult.status === "degraded" && "text-muted-foreground",
                                testResult.status === "offline" && "text-destructive"
                              )}>
                                {testResult.status === "operational"
                                  ? "Agent opérationnel!"
                                  : testResult.status === "degraded"
                                  ? "Agent partiellement opérationnel"
                                  : "Agent non opérationnel"}
                              </p>
                            </>
                          )}

                          <Button
                            onClick={runHealthTest}
                            disabled={isTesting}
                            variant="outline"
                            size="sm"
                          >
                            {isTesting ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Test en cours...
                              </>
                            ) : testResult ? (
                              <>
                                <RefreshCw className="w-4 h-4 mr-2" />
                                Relancer le test
                              </>
                            ) : (
                              <>
                                <Play className="w-4 h-4 mr-2" />
                                Vérifier la santé
                              </>
                            )}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>

                    {testResult && (
                      <ValidationChecklist checks={currentValidation.checks} />
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
            disabled={currentStep === 1 || isDeployed}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Précédent
          </Button>

          <div className="flex items-center gap-2">
            {currentStep < 4 ? (
              <Button
                onClick={() => setCurrentStep(currentStep + 1)}
                disabled={!canProceed}
              >
                Suivant
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : isDeployed ? (
              <Button
                onClick={finishDeployment}
                className="bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90"
              >
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Terminer et fermer
              </Button>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Validation checklist component
function ValidationChecklist({ checks }: { checks: StepValidation["checks"] }) {
  return (
    <div className="space-y-2">
      {checks.map((check, idx) => {
        const Icon = check.result.valid
          ? CheckCircle2
          : check.result.severity === "warning"
          ? AlertTriangle
          : XCircle;
        
        return (
          <div
            key={idx}
            className={cn(
              "flex items-center justify-between p-3 rounded-lg border",
              check.result.severity === "success" && "bg-primary/5 border-primary/30",
              check.result.severity === "warning" && "bg-secondary border-border",
              check.result.severity === "error" && "bg-destructive/5 border-destructive/30"
            )}
          >
            <div className="flex items-center gap-3">
              <Icon className={cn(
                "w-4 h-4",
                check.result.severity === "success" && "text-primary",
                check.result.severity === "warning" && "text-muted-foreground",
                check.result.severity === "error" && "text-destructive"
              )} />
              <span className="font-medium text-sm">{check.label}</span>
            </div>
            <span className={cn(
              "text-sm",
              check.result.severity === "success" && "text-primary",
              check.result.severity === "warning" && "text-muted-foreground",
              check.result.severity === "error" && "text-destructive"
            )}>
              {check.result.message}
            </span>
          </div>
        );
      })}
    </div>
  );
}
