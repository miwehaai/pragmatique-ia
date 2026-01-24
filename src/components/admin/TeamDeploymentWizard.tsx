import { useState, useEffect, useCallback, useMemo } from "react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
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
  Zap,
  Shield,
  Play,
  FileCheck,
  Rocket,
  Target,
  Building,
  RefreshCw,
  Users,
  Crown,
  Bot,
  Activity,
} from "lucide-react";
import { useTeamComposition, type TeamCompositionAgent } from "@/hooks/useTeamComposition";
import { TeamCompositionValidator } from "./TeamCompositionValidator";
import { AgentStatusIndicator, type AgentHealthStatus } from "./AgentHealthBadge";

interface Crew {
  id: string;
  nom: string;
  description?: string | null;
  process?: "sequential" | "hierarchical" | null;
  actif?: boolean;
  use_memory?: boolean | null;
  verbose?: boolean | null;
  max_rpm?: number | null;
}

interface CrewMember {
  id: string;
  agent_id: string;
  role_dans_equipe?: string | null;
  ordre?: number | null;
  est_coordinateur?: boolean | null;
  agents?: {
    id: string;
    nom: string;
    prenom?: string | null;
    agent_type: string;
    role_crewai?: string | null;
    goal_crewai?: string | null;
    backstory_crewai?: string | null;
    tools_crewai?: any;
    mission?: string | null;
    actif?: boolean | null;
  };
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

interface AgentHealthResult {
  agentId: string;
  agentName: string;
  status: AgentHealthStatus;
  latencyMs?: number;
  message?: string;
  pingOk?: boolean;
  modelLoaded?: boolean;
  functionalTest?: boolean;
}

interface TeamDeploymentWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crew: Crew | null;
  onDeploymentComplete?: (deploymentId: string) => void;
}

const STEPS = [
  { id: 1, title: "Composition", icon: Users, description: "Validation équipe" },
  { id: 2, title: "Agents", icon: Bot, description: "Configuration membres" },
  { id: 3, title: "Cible", icon: Target, description: "Destination déploiement" },
  { id: 4, title: "Santé", icon: Activity, description: "Tests fonctionnels" },
];

export function TeamDeploymentWizard({
  open,
  onOpenChange,
  crew,
  onDeploymentComplete,
}: TeamDeploymentWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isDeploying, setIsDeploying] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [agentTestResults, setAgentTestResults] = useState<AgentHealthResult[]>([]);

  // Deployment config
  const [deploymentTarget, setDeploymentTarget] = useState<"central" | "external">("central");
  const [externalEndpoint, setExternalEndpoint] = useState("");
  const [usageType, setUsageType] = useState<"internal" | "client">("internal");
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [autoActivate, setAutoActivate] = useState(true);

  // Fetch crew members
  const { data: crewMembers = [], isLoading: loadingMembers } = useQuery({
    queryKey: ["crew-members", crew?.id],
    queryFn: async () => {
      if (!crew?.id) return [];
      const { data, error } = await (supabase
        .from("crew_members") as any)
        .select(`
          id,
          agent_id,
          role_dans_equipe,
          ordre,
          est_coordinateur,
          agents (
            id,
            nom,
            prenom,
            agent_type,
            role_crewai,
            goal_crewai,
            backstory_crewai,
            tools_crewai,
            mission,
            actif
          )
        `)
        .eq("crew_id", crew.id)
        .order("ordre");
      
      if (error) throw error;
      return (data || []) as CrewMember[];
    },
    enabled: open && !!crew?.id,
  });

  // Fetch clients
  const { data: clients = [] } = useQuery({
    queryKey: ["clients-for-deployment"],
    queryFn: async () => {
      const { data } = await (supabase.from("clients") as any)
        .select("id, nom_entreprise")
        .eq("actif", true)
        .order("nom_entreprise");
      return (data || []) as Client[];
    },
    enabled: open,
  });

  // Team composition validation
  const teamAgents: TeamCompositionAgent[] = useMemo(() => {
    return crewMembers.map(m => ({
      id: m.agents?.id,
      nom_agent: m.agents?.nom,
      agent_type: (m.agents?.agent_type || "specialist") as "orchestrator" | "specialist",
    }));
  }, [crewMembers]);

  const composition = useTeamComposition(teamAgents);

  // Reset state when dialog opens
  useEffect(() => {
    if (open && crew) {
      setCurrentStep(1);
      setAgentTestResults([]);
      setDeploymentTarget("central");
      setExternalEndpoint("");
      setSelectedClientId("");
      setAutoActivate(true);
    }
  }, [open, crew]);

  // Validation functions
  const validateComposition = useCallback((): StepValidation => {
    if (!crew) return { step: 1, title: "Composition", checks: [], isComplete: false };

    const checks: StepValidation["checks"] = [];

    // Crew name
    checks.push({
      label: "Nom de l'équipe",
      result: crew.nom?.trim()
        ? { valid: true, message: crew.nom, severity: "success" }
        : { valid: false, message: "Nom manquant", severity: "error" },
    });

    // Description
    checks.push({
      label: "Description",
      result: crew.description?.trim()
        ? { valid: true, message: "Description renseignée", severity: "success" }
        : { valid: false, message: "Description recommandée", severity: "warning" },
    });

    // Orchestrator check
    checks.push({
      label: "Orchestrateur",
      result: composition.orchestratorCount === 1
        ? { valid: true, message: composition.orchestrator?.nom_agent || "Défini", severity: "success" }
        : composition.orchestratorCount === 0
        ? { valid: false, message: "Aucun orchestrateur", severity: "error" }
        : { valid: false, message: "Trop d'orchestrateurs", severity: "error" },
    });

    // Specialists check
    checks.push({
      label: "Spécialistes",
      result: composition.specialistCount >= 1
        ? { valid: true, message: `${composition.specialistCount} spécialiste(s)`, severity: "success" }
        : { valid: false, message: "Au moins 1 spécialiste requis", severity: "error" },
    });

    // Process type
    checks.push({
      label: "Mode d'exécution",
      result: crew.process
        ? { valid: true, message: crew.process === "sequential" ? "Séquentiel" : "Hiérarchique", severity: "success" }
        : { valid: false, message: "Mode par défaut", severity: "warning" },
    });

    return {
      step: 1,
      title: "Composition de l'équipe",
      checks,
      isComplete: composition.isValid && !!crew.nom?.trim(),
    };
  }, [crew, composition]);

  const validateAgents = useCallback((): StepValidation => {
    const checks: StepValidation["checks"] = [];

    if (crewMembers.length === 0) {
      return { step: 2, title: "Configuration agents", checks: [], isComplete: false };
    }

    crewMembers.forEach((member) => {
      const agent = member.agents;
      if (!agent) return;

      const hasCrewAI = agent.role_crewai?.trim() && agent.goal_crewai?.trim();
      const hasTools = Array.isArray(agent.tools_crewai) && agent.tools_crewai.length > 0;

      checks.push({
        label: `${agent.prenom || agent.nom} (${agent.agent_type === "orchestrator" ? "Orchestrateur" : "Spécialiste"})`,
        result: hasCrewAI
          ? { 
              valid: true, 
              message: hasTools ? `CrewAI OK, ${agent.tools_crewai.length} outils` : "CrewAI OK, pas d'outils",
              severity: hasTools ? "success" : "warning"
            }
          : { valid: false, message: "Configuration CrewAI incomplète", severity: "error" },
      });
    });

    const hasErrors = checks.some(c => c.result.severity === "error");
    
    return {
      step: 2,
      title: "Configuration des agents",
      checks,
      isComplete: !hasErrors,
    };
  }, [crewMembers]);

  const validateDeploymentTarget = useCallback((): StepValidation => {
    const checks: StepValidation["checks"] = [];

    // Usage type
    checks.push({
      label: "Type de déploiement",
      result: {
        valid: true,
        message: usageType === "internal" ? "Usage interne (équipe IA Partners)" : "Pour un client",
        severity: "success",
      },
    });

    // Deployment target
    checks.push({
      label: "Cible de déploiement",
      result: {
        valid: true,
        message: deploymentTarget === "central" ? "Serveur central Ollama" : "Serveur externe",
        severity: "success",
      },
    });

    // External endpoint
    if (deploymentTarget === "external") {
      const isValidUrl = externalEndpoint.startsWith("http://") || externalEndpoint.startsWith("https://");
      checks.push({
        label: "URL serveur externe",
        result: isValidUrl
          ? { valid: true, message: externalEndpoint, severity: "success" }
          : { valid: false, message: "URL invalide", severity: "error" },
      });
    }

    // Client selection (only required if client usage)
    if (usageType === "client") {
      const selectedClient = clients.find(c => c.id === selectedClientId);
      checks.push({
        label: "Client assigné",
        result: selectedClient
          ? { valid: true, message: selectedClient.nom_entreprise, severity: "success" }
          : { valid: false, message: "Sélectionnez un client", severity: "error" },
      });
    }

    // Auto activation
    checks.push({
      label: "Activation automatique",
      result: {
        valid: true,
        message: autoActivate ? "Activée après déploiement" : "Activation manuelle",
        severity: "success",
      },
    });

    const hasErrors = checks.some(c => c.result.severity === "error");
    
    return {
      step: 3,
      title: "Configuration déploiement",
      checks,
      isComplete: !hasErrors,
    };
  }, [deploymentTarget, externalEndpoint, usageType, selectedClientId, clients, autoActivate]);

  const validateHealthTests = useCallback((): StepValidation => {
    const checks: StepValidation["checks"] = [];

    if (agentTestResults.length === 0) {
      checks.push({
        label: "Tests de santé",
        result: { valid: false, message: "Tests non effectués", severity: "warning" },
      });
      return { step: 4, title: "Tests fonctionnels", checks, isComplete: false };
    }

    agentTestResults.forEach((result) => {
      const isOperational = result.status === "operational" || result.status === "degraded";
      checks.push({
        label: result.agentName,
        result: {
          valid: isOperational,
          message: result.status === "operational" 
            ? `Opérationnel (${result.latencyMs || 0}ms)` 
            : result.status === "degraded"
            ? `Dégradé - ${result.message}`
            : result.message || "Hors ligne",
          severity: result.status === "operational" ? "success" : 
                   result.status === "degraded" ? "warning" : "error",
        },
      });
    });

    const allOperational = agentTestResults.every(r => 
      r.status === "operational" || r.status === "degraded"
    );
    
    return {
      step: 4,
      title: "Tests fonctionnels",
      checks,
      isComplete: allOperational,
    };
  }, [agentTestResults]);

  const getStepValidation = (step: number): StepValidation => {
    switch (step) {
      case 1: return validateComposition();
      case 2: return validateAgents();
      case 3: return validateDeploymentTarget();
      case 4: return validateHealthTests();
      default: return { step, title: "", checks: [], isComplete: false };
    }
  };

  const currentValidation = getStepValidation(currentStep);

  // Run health tests for all agents
  const runHealthTests = async () => {
    if (!crew || crewMembers.length === 0) return;
    
    setIsTesting(true);
    setAgentTestResults([]);

    try {
      // Test each agent in the crew
      const results: AgentHealthResult[] = [];
      
      for (const member of crewMembers) {
        const agent = member.agents;
        if (!agent) continue;

        try {
          const { data, error } = await supabase.functions.invoke("agent-health-check", {
            body: { agentId: agent.id, deepTest: true },
          });

          if (error) throw error;

          if (data?.results?.[0]) {
            results.push({
              agentId: agent.id,
              agentName: agent.prenom || agent.nom,
              ...data.results[0],
            });
          } else if (data?.summary?.centralServerStatus) {
            const central = data.summary.centralServerStatus;
            results.push({
              agentId: agent.id,
              agentName: agent.prenom || agent.nom,
              status: central.modelsLoaded && central.functionalTestPassed ? "operational" : 
                      central.modelsLoaded ? "degraded" : "offline",
              latencyMs: central.latencyMs,
              pingOk: central.modelsLoaded,
              modelLoaded: central.modelsLoaded,
              functionalTest: central.functionalTestPassed,
              message: central.modelsLoaded ? "Prêt" : "Serveur indisponible",
            });
          }
        } catch (err) {
          results.push({
            agentId: agent.id,
            agentName: agent.prenom || agent.nom,
            status: "offline",
            pingOk: false,
            message: "Erreur de test",
          });
        }
      }

      setAgentTestResults(results);

      const operational = results.filter(r => r.status === "operational" || r.status === "degraded").length;
      if (operational === results.length) {
        toast.success(`✅ Tous les agents sont opérationnels (${operational}/${results.length})`);
      } else {
        toast.warning(`⚠️ ${operational}/${results.length} agents opérationnels`);
      }
    } catch (err) {
      console.error("Health tests failed:", err);
      toast.error("Erreur lors des tests de santé");
    } finally {
      setIsTesting(false);
    }
  };

  // Deploy the complete team
  const deployTeam = async () => {
    if (!crew) return;
    
    // For client deployment, require client selection
    const clientId = usageType === "client" ? selectedClientId : null;
    if (usageType === "client" && !clientId) {
      toast.error("Veuillez sélectionner un client");
      return;
    }
    
    setIsDeploying(true);

    // Internal context for IA Partners agents
    const internalContext = usageType === "internal" ? {
      company: "IA Partners",
      website: "https://pragmatique-ia.lovable.app",
      access: ["site_web", "admin", "clients_db", "ai_studio", "documents"],
      permissions: ["read_clients", "read_projects", "execute_workflows", "manage_agents"],
    } : null;

    try {
      // Create crew deployment
      const { data: crewDeployment, error: crewError } = await (supabase
        .from("crew_deployments") as any)
        .insert({
          source_crew_id: crew.id,
          client_id: clientId || "00000000-0000-0000-0000-000000000000", // Internal UUID for internal use
          nom: crew.nom,
          description: usageType === "internal" 
            ? `${crew.description || ""} [INTERNE IA Partners - Accès complet site + admin]`.trim()
            : crew.description,
          process: crew.process || "sequential",
          actif: autoActivate,
          use_memory: crew.use_memory || false,
          is_verbose: crew.verbose || false,
          status: usageType === "internal" ? "internal" : "deployed",
          deployed_at: new Date().toISOString(),
          notes: usageType === "internal" ? JSON.stringify(internalContext) : null,
        })
        .select()
        .single();

      if (crewError) throw crewError;

      // Create agent deployments for each member
      for (const member of crewMembers) {
        const agent = member.agents;
        if (!agent) continue;

        // Enrich agent backstory for internal deployment
        const enrichedBackstory = usageType === "internal" && agent.backstory_crewai
          ? `${agent.backstory_crewai}\n\n[CONTEXTE INTERNE] Tu travailles pour IA Partners. Tu as accès au site web (pragmatique-ia.lovable.app), à l'interface d'administration (/admin), à la base de données clients, et à l'AI Studio pour consulter/modifier les agents et équipes.`
          : agent.backstory_crewai;

        const { error: agentError } = await supabase
          .from("agent_deployments")
          .insert({
            source_agent_id: agent.id,
            client_id: clientId || "00000000-0000-0000-0000-000000000000",
            crew_deployment_id: crewDeployment.id,
            nom: agent.nom,
            prenom: agent.prenom,
            agent_type: agent.agent_type,
            role_crewai: agent.role_crewai,
            goal_crewai: agent.goal_crewai,
            backstory_crewai: enrichedBackstory,
            tools_crewai: agent.tools_crewai,
            mission: agent.mission,
            actif: autoActivate,
            status: usageType === "internal" ? "internal" : "deployed",
            deployed_at: new Date().toISOString(),
            ordre_dans_parent: member.ordre,
            deployment_target: deploymentTarget,
            endpoint_url: deploymentTarget === "external" ? externalEndpoint : null,
            notes: usageType === "internal" ? JSON.stringify(internalContext) : null,
          });

        if (agentError) {
          console.error("Error deploying agent:", agentError);
        }
      }

      toast.success(`✅ Équipe "${crew.nom}" déployée avec succès`);
      onDeploymentComplete?.(crewDeployment.id);
      onOpenChange(false);
    } catch (err) {
      console.error("Deployment failed:", err);
      toast.error("Erreur lors du déploiement de l'équipe");
    } finally {
      setIsDeploying(false);
    }
  };

  const canProceed = currentValidation.isComplete;
  const isLastStep = currentStep === STEPS.length;
  const overallProgress = (currentStep / STEPS.length) * 100;

  if (!crew) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Déploiement de l'équipe : {crew.nom}
          </DialogTitle>
          <DialogDescription>
            Assistant guidé pour déployer une équipe complète chez un client
          </DialogDescription>
        </DialogHeader>

        {/* Progress bar */}
        <div className="space-y-2">
          <Progress value={overallProgress} className="h-2" />
          <div className="flex justify-between">
            {STEPS.map((step) => {
              const stepValidation = getStepValidation(step.id);
              const isCurrent = currentStep === step.id;
              const isPast = currentStep > step.id;
              const StepIcon = step.icon;

              return (
                <button
                  key={step.id}
                  onClick={() => setCurrentStep(step.id)}
                  className={cn(
                    "flex flex-col items-center gap-1 px-2 py-1 rounded-lg transition-colors",
                    isCurrent && "bg-primary/10",
                    !isCurrent && "hover:bg-muted"
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center",
                    isCurrent && "bg-primary text-primary-foreground",
                    isPast && stepValidation.isComplete && "bg-green-500 text-white",
                    isPast && !stepValidation.isComplete && "bg-amber-500 text-white",
                    !isCurrent && !isPast && "bg-muted text-muted-foreground"
                  )}>
                    {isPast && stepValidation.isComplete ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <StepIcon className="w-4 h-4" />
                    )}
                  </div>
                  <span className={cn(
                    "text-xs font-medium",
                    isCurrent ? "text-primary" : "text-muted-foreground"
                  )}>
                    {step.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <Separator />

        {/* Step content */}
        <ScrollArea className="flex-1 pr-4">
          <div className="space-y-4 py-4">
            {/* Step 1: Team Composition */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Validation de la composition
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {loadingMembers ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : (
                      <>
                        <TeamCompositionValidator composition={composition} />
                        
                        <Separator />

                        <div className="space-y-2">
                          <Label className="text-sm text-muted-foreground">Membres de l'équipe</Label>
                          <div className="space-y-2">
                            {crewMembers.map((member) => {
                              const agent = member.agents;
                              if (!agent) return null;

                              return (
                                <div 
                                  key={member.id}
                                  className={cn(
                                    "flex items-center gap-3 p-3 rounded-lg border",
                                    agent.agent_type === "orchestrator" 
                                      ? "bg-purple-50 border-purple-200 dark:bg-purple-950/20 dark:border-purple-800"
                                      : "bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-800"
                                  )}
                                >
                                  {agent.agent_type === "orchestrator" ? (
                                    <Crown className="w-5 h-5 text-purple-600" />
                                  ) : (
                                    <Wrench className="w-5 h-5 text-blue-600" />
                                  )}
                                  <div className="flex-1">
                                    <div className="font-medium">{agent.prenom || agent.nom}</div>
                                    <div className="text-xs text-muted-foreground">
                                      {agent.mission?.substring(0, 60) || agent.role_crewai?.substring(0, 60) || "Pas de mission définie"}...
                                    </div>
                                  </div>
                                  <Badge variant="outline" className="text-xs">
                                    {agent.agent_type === "orchestrator" ? "Orchestrateur" : "Spécialiste"}
                                  </Badge>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>

                {/* Validation checklist */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <FileCheck className="w-4 h-4" />
                      Points de vérification
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {currentValidation.checks.map((check, i) => (
                        <div key={i} className="flex items-center justify-between py-2 border-b last:border-0">
                          <span className="text-sm">{check.label}</span>
                          <div className="flex items-center gap-2">
                            <span className={cn(
                              "text-xs",
                              check.result.severity === "success" && "text-green-600",
                              check.result.severity === "warning" && "text-amber-600",
                              check.result.severity === "error" && "text-red-600"
                            )}>
                              {check.result.message}
                            </span>
                            {check.result.severity === "success" && <CheckCircle2 className="w-4 h-4 text-green-500" />}
                            {check.result.severity === "warning" && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                            {check.result.severity === "error" && <XCircle className="w-4 h-4 text-red-500" />}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Step 2: Agent Configuration */}
            {currentStep === 2 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Bot className="w-4 h-4" />
                    Configuration CrewAI des agents
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {currentValidation.checks.map((check, i) => (
                      <div key={i} className="flex items-center justify-between py-3 border-b last:border-0">
                        <div className="flex items-center gap-3">
                          {check.result.severity === "success" && <CheckCircle2 className="w-5 h-5 text-green-500" />}
                          {check.result.severity === "warning" && <AlertTriangle className="w-5 h-5 text-amber-500" />}
                          {check.result.severity === "error" && <XCircle className="w-5 h-5 text-red-500" />}
                          <span className="font-medium">{check.label}</span>
                        </div>
                        <Badge variant={
                          check.result.severity === "success" ? "default" :
                          check.result.severity === "warning" ? "secondary" : "destructive"
                        }>
                          {check.result.message}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 3: Deployment Target */}
            {currentStep === 3 && (
              <div className="space-y-4">
                {/* Usage Type Selection */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Target className="w-4 h-4" />
                      Type de déploiement
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        onClick={() => setUsageType("internal")}
                        className={cn(
                          "p-4 rounded-lg border-2 text-left transition-colors",
                          usageType === "internal"
                            ? "border-green-500 bg-green-50 dark:bg-green-950/20"
                            : "border-muted hover:border-muted-foreground/50"
                        )}
                      >
                        <Shield className="w-6 h-6 mb-2 text-green-600" />
                        <div className="font-medium">Usage Interne</div>
                        <div className="text-xs text-muted-foreground">
                          Équipe IA Partners / tests internes
                        </div>
                      </button>

                      <button
                        onClick={() => setUsageType("client")}
                        className={cn(
                          "p-4 rounded-lg border-2 text-left transition-colors",
                          usageType === "client"
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-950/20"
                            : "border-muted hover:border-muted-foreground/50"
                        )}
                      >
                        <Building className="w-6 h-6 mb-2 text-blue-600" />
                        <div className="font-medium">Pour un Client</div>
                        <div className="text-xs text-muted-foreground">
                          Déployer chez un client spécifique
                        </div>
                      </button>
                    </div>
                  </CardContent>
                </Card>

                {/* Server Selection */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Server className="w-4 h-4" />
                      Serveur de déploiement
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        onClick={() => setDeploymentTarget("central")}
                        className={cn(
                          "p-4 rounded-lg border-2 text-left transition-colors",
                          deploymentTarget === "central"
                            ? "border-primary bg-primary/5"
                            : "border-muted hover:border-muted-foreground/50"
                        )}
                      >
                        <Cloud className="w-6 h-6 mb-2 text-primary" />
                        <div className="font-medium">Serveur Central</div>
                        <div className="text-xs text-muted-foreground">
                          Infrastructure Ollama managée
                        </div>
                      </button>

                      <button
                        onClick={() => setDeploymentTarget("external")}
                        className={cn(
                          "p-4 rounded-lg border-2 text-left transition-colors",
                          deploymentTarget === "external"
                            ? "border-primary bg-primary/5"
                            : "border-muted hover:border-muted-foreground/50"
                        )}
                      >
                        <Server className="w-6 h-6 mb-2 text-blue-600" />
                        <div className="font-medium">Serveur Externe</div>
                        <div className="text-xs text-muted-foreground">
                          Endpoint personnalisé
                        </div>
                      </button>
                    </div>

                    {deploymentTarget === "external" && (
                      <div className="space-y-2">
                        <Label>URL du serveur Ollama</Label>
                        <Input
                          value={externalEndpoint}
                          onChange={(e) => setExternalEndpoint(e.target.value)}
                          placeholder="https://ollama.client.com"
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Client Selection (only if client usage) */}
                {usageType === "client" && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Building className="w-4 h-4" />
                        Client cible
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label>Sélectionner un client</Label>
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
                    </CardContent>
                  </Card>
                )}

                {/* Internal usage info - enriched */}
                {usageType === "internal" && (
                  <Card className="border-green-200 bg-green-50 dark:bg-green-950/20">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base flex items-center gap-2 text-green-700 dark:text-green-300">
                        <Shield className="w-4 h-4" />
                        Équipe interne IA Partners
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-green-700 dark:text-green-300">
                        Les agents de cette équipe travaillent pour IA Partners et disposent des accès suivants :
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center gap-2 p-2 bg-white/60 dark:bg-green-900/30 rounded-lg">
                          <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-800 flex items-center justify-center">
                            <Cloud className="w-4 h-4 text-green-600" />
                          </div>
                          <div>
                            <div className="text-xs font-medium text-green-800 dark:text-green-200">Site Web</div>
                            <div className="text-[10px] text-green-600 dark:text-green-400">pragmatique-ia.lovable.app</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 p-2 bg-white/60 dark:bg-green-900/30 rounded-lg">
                          <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-800 flex items-center justify-center">
                            <Settings className="w-4 h-4 text-green-600" />
                          </div>
                          <div>
                            <div className="text-xs font-medium text-green-800 dark:text-green-200">Admin</div>
                            <div className="text-[10px] text-green-600 dark:text-green-400">Accès complet /admin</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 p-2 bg-white/60 dark:bg-green-900/30 rounded-lg">
                          <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-800 flex items-center justify-center">
                            <Users className="w-4 h-4 text-green-600" />
                          </div>
                          <div>
                            <div className="text-xs font-medium text-green-800 dark:text-green-200">Clients</div>
                            <div className="text-[10px] text-green-600 dark:text-green-400">Base de données clients</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 p-2 bg-white/60 dark:bg-green-900/30 rounded-lg">
                          <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-800 flex items-center justify-center">
                            <Bot className="w-4 h-4 text-green-600" />
                          </div>
                          <div>
                            <div className="text-xs font-medium text-green-800 dark:text-green-200">AI Studio</div>
                            <div className="text-[10px] text-green-600 dark:text-green-400">Bibliothèque agents/crews</div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Auto activation */}
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label>Activation automatique</Label>
                        <p className="text-xs text-muted-foreground">
                          Activer l'équipe immédiatement après déploiement
                        </p>
                      </div>
                      <Switch checked={autoActivate} onCheckedChange={setAutoActivate} />
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Step 4: Health Tests */}
            {currentStep === 4 && (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Activity className="w-4 h-4" />
                      Tests de santé des agents
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Button 
                      onClick={runHealthTests}
                      disabled={isTesting}
                      className="w-full"
                    >
                      {isTesting ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Tests en cours...
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 mr-2" />
                          Lancer les tests de santé
                        </>
                      )}
                    </Button>

                    {agentTestResults.length > 0 && (
                      <div className="space-y-2">
                        {agentTestResults.map((result) => (
                          <div 
                            key={result.agentId}
                            className={cn(
                              "flex items-center justify-between p-3 rounded-lg border",
                              result.status === "operational" && "bg-green-50 border-green-200 dark:bg-green-950/20",
                              result.status === "degraded" && "bg-amber-50 border-amber-200 dark:bg-amber-950/20",
                              result.status === "offline" && "bg-red-50 border-red-200 dark:bg-red-950/20"
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <AgentStatusIndicator status={result.status} />
                              <div>
                                <div className="font-medium">{result.agentName}</div>
                                <div className="text-xs text-muted-foreground">
                                  {result.message || result.status}
                                </div>
                              </div>
                            </div>
                            {result.latencyMs && (
                              <Badge variant="outline">{result.latencyMs}ms</Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {agentTestResults.length === 0 && !isTesting && (
                      <Alert>
                        <AlertTriangle className="w-4 h-4" />
                        <AlertDescription>
                          Lancez les tests pour vérifier que tous les agents sont opérationnels avant le déploiement.
                        </AlertDescription>
                      </Alert>
                    )}
                  </CardContent>
                </Card>

                {/* Final validation checklist */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Shield className="w-4 h-4" />
                      Récapitulatif final
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {currentValidation.checks.map((check, i) => (
                        <div key={i} className="flex items-center justify-between py-2 border-b last:border-0">
                          <span className="text-sm">{check.label}</span>
                          <div className="flex items-center gap-2">
                            <span className={cn(
                              "text-xs",
                              check.result.severity === "success" && "text-green-600",
                              check.result.severity === "warning" && "text-amber-600",
                              check.result.severity === "error" && "text-red-600"
                            )}>
                              {check.result.message}
                            </span>
                            {check.result.severity === "success" && <CheckCircle2 className="w-4 h-4 text-green-500" />}
                            {check.result.severity === "warning" && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                            {check.result.severity === "error" && <XCircle className="w-4 h-4 text-red-500" />}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </ScrollArea>

        <Separator />

        {/* Navigation */}
        <div className="flex justify-between pt-2">
          <Button
            variant="outline"
            onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
            disabled={currentStep === 1}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Précédent
          </Button>

          {isLastStep ? (
            <Button
              onClick={deployTeam}
              disabled={!canProceed || isDeploying}
              className="bg-green-600 hover:bg-green-700"
            >
              {isDeploying ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Déploiement...
                </>
              ) : (
                <>
                  <Rocket className="w-4 h-4 mr-2" />
                  Déployer l'équipe
                </>
              )}
            </Button>
          ) : (
            <Button
              onClick={() => setCurrentStep(Math.min(STEPS.length, currentStep + 1))}
              disabled={!canProceed}
            >
              Suivant
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
