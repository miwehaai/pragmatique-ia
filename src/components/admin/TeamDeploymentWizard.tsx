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
import { motion, AnimatePresence } from "framer-motion";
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
  Sparkles,
  ChevronRight,
  CircleDot,
  Radio,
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
  { id: 3, title: "Cible", icon: Target, description: "Destination" },
  { id: 4, title: "Déploiement", icon: Rocket, description: "Lancement" },
];

export function TeamDeploymentWizard({
  open,
  onOpenChange,
  crew,
  onDeploymentComplete,
}: TeamDeploymentWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isDeploying, setIsDeploying] = useState(false);
  const [isDeployed, setIsDeployed] = useState(false);
  const [deployedCrewId, setDeployedCrewId] = useState<string | null>(null);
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

    checks.push({
      label: "Nom de l'équipe",
      result: crew.nom?.trim()
        ? { valid: true, message: crew.nom, severity: "success" }
        : { valid: false, message: "Nom manquant", severity: "error" },
    });

    checks.push({
      label: "Description",
      result: crew.description?.trim()
        ? { valid: true, message: "Description renseignée", severity: "success" }
        : { valid: false, message: "Description recommandée", severity: "warning" },
    });

    checks.push({
      label: "Orchestrateur",
      result: composition.orchestratorCount === 1
        ? { valid: true, message: composition.orchestrator?.nom_agent || "Défini", severity: "success" }
        : composition.orchestratorCount === 0
        ? { valid: false, message: "Aucun orchestrateur", severity: "error" }
        : { valid: false, message: "Trop d'orchestrateurs", severity: "error" },
    });

    checks.push({
      label: "Spécialistes",
      result: composition.specialistCount >= 1
        ? { valid: true, message: `${composition.specialistCount} spécialiste(s)`, severity: "success" }
        : { valid: false, message: "Au moins 1 spécialiste requis", severity: "error" },
    });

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

    checks.push({
      label: "Type de déploiement",
      result: {
        valid: true,
        message: usageType === "internal" ? "Usage interne (équipe IA Partners)" : "Pour un client",
        severity: "success",
      },
    });

    checks.push({
      label: "Cible de déploiement",
      result: {
        valid: true,
        message: deploymentTarget === "central" ? "Serveur central Ollama" : "Serveur externe",
        severity: "success",
      },
    });

    if (deploymentTarget === "external") {
      const isValidUrl = externalEndpoint.startsWith("http://") || externalEndpoint.startsWith("https://");
      checks.push({
        label: "URL serveur externe",
        result: isValidUrl
          ? { valid: true, message: externalEndpoint, severity: "success" }
          : { valid: false, message: "URL invalide", severity: "error" },
      });
    }

    if (usageType === "client") {
      const selectedClient = clients.find(c => c.id === selectedClientId);
      checks.push({
        label: "Client assigné",
        result: selectedClient
          ? { valid: true, message: selectedClient.nom_entreprise, severity: "success" }
          : { valid: false, message: "Sélectionnez un client", severity: "error" },
      });
    }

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
    
    const clientId = usageType === "client" ? selectedClientId : null;
    if (usageType === "client" && !clientId) {
      toast.error("Veuillez sélectionner un client");
      return;
    }
    
    setIsDeploying(true);

    const internalContext = usageType === "internal" ? {
      company: "IA Partners",
      website: "https://pragmatique-ia.lovable.app",
      access: ["site_web", "admin", "clients_db", "ai_studio", "documents"],
      permissions: ["read_clients", "read_projects", "execute_workflows", "manage_agents"],
    } : null;

    try {
      const { data: crewDeployment, error: crewError } = await (supabase
        .from("crew_deployments") as any)
        .insert({
          source_crew_id: crew.id,
          client_id: clientId || "00000000-0000-0000-0000-000000000000",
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

      for (const member of crewMembers) {
        const agent = member.agents;
        if (!agent) continue;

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

      setDeployedCrewId(crewDeployment.id);
      setIsDeployed(true);
      toast.success(`✅ Équipe "${crew.nom}" déployée avec succès ! Vous pouvez maintenant lancer les tests de santé.`);
    } catch (err) {
      console.error("Deployment failed:", err);
      toast.error("Erreur lors du déploiement de l'équipe");
    } finally {
      setIsDeploying(false);
    }
  };

  // Finish and close dialog
  const finishDeployment = () => {
    if (deployedCrewId) {
      onDeploymentComplete?.(deployedCrewId);
    }
    onOpenChange(false);
  };

  const canProceed = currentValidation.isComplete;
  const isLastStep = currentStep === STEPS.length;
  const overallProgress = (currentStep / STEPS.length) * 100;
  const currentStepData = STEPS.find(s => s.id === currentStep);

  if (!crew) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col p-0">
        {/* Enhanced Header with Gradient - Using design system colors */}
        <div className="relative px-6 pt-6 pb-4 bg-gradient-to-r from-primary to-accent">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxwYXRoIGQ9Ik0wIDBoNDBMNDAgNDBIMHoiLz48cGF0aCBkPSJNMjAgMjBjMC01LjUyMyA0LjQ3Ny0xMCAxMC0xMHMxMCA0LjQ3NyAxMCAxMC00LjQ3NyAxMC0xMCAxMC0xMC00LjQ3Ny0xMC0xMHoiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4wNSkiLz48L2c+PC9zdmc+')] opacity-30" />
          <div className="relative">
            <DialogHeader className="space-y-1">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary-foreground/20 backdrop-blur-sm">
                  <Users className="w-5 h-5 text-primary-foreground" />
                </div>
                <div>
                  <DialogTitle className="text-xl font-bold text-primary-foreground flex items-center gap-2">
                    {crew.nom}
                    <Sparkles className="w-4 h-4 opacity-75" />
                  </DialogTitle>
                  <DialogDescription className="text-primary-foreground/80 text-sm">
                    Assistant de déploiement d'équipe IA
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
          </div>
        </div>

        {/* Progress Steps - Redesigned */}
        <div className="px-6 py-4 bg-muted/30 border-b">
          <div className="flex items-center justify-between">
            {STEPS.map((step, index) => {
              const stepValidation = getStepValidation(step.id);
              const isCurrent = currentStep === step.id;
              const isPast = currentStep > step.id;
              const StepIcon = step.icon;

              return (
                <div key={step.id} className="flex items-center">
                  <motion.button
                    onClick={() => setCurrentStep(step.id)}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={cn(
                      "flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-300",
                      isCurrent && "bg-primary text-primary-foreground shadow-lg shadow-primary/25",
                      isPast && stepValidation.isComplete && "bg-primary/20 text-primary",
                      isPast && !stepValidation.isComplete && "bg-destructive/20 text-destructive",
                      !isCurrent && !isPast && "bg-secondary text-muted-foreground hover:bg-muted"
                    )}
                  >
                    <div className={cn(
                      "relative w-9 h-9 rounded-full flex items-center justify-center transition-all",
                      isCurrent && "bg-primary-foreground/20",
                      isPast && stepValidation.isComplete && "bg-primary text-primary-foreground",
                      isPast && !stepValidation.isComplete && "bg-destructive text-destructive-foreground",
                      !isCurrent && !isPast && "bg-muted"
                    )}>
                      {isPast && stepValidation.isComplete ? (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring", stiffness: 500 }}
                        >
                          <CheckCircle2 className="w-5 h-5" />
                        </motion.div>
                      ) : isPast && !stepValidation.isComplete ? (
                        <AlertTriangle className="w-5 h-5" />
                      ) : (
                        <StepIcon className="w-5 h-5" />
                      )}
                      {isCurrent && (
                        <motion.div
                          className="absolute inset-0 rounded-full border-2 border-primary-foreground/50"
                          animate={{ scale: [1, 1.2, 1] }}
                          transition={{ duration: 2, repeat: Infinity }}
                        />
                      )}
                    </div>
                    <div className="text-left hidden md:block">
                      <div className="font-semibold text-sm">{step.title}</div>
                      <div className={cn(
                        "text-xs",
                        isCurrent ? "text-primary-foreground/70" : "text-muted-foreground"
                      )}>
                        {step.description}
                      </div>
                    </div>
                  </motion.button>
                  
                  {index < STEPS.length - 1 && (
                    <div className="hidden sm:flex items-center mx-2">
                      <div className={cn(
                        "w-8 h-0.5 rounded-full transition-all duration-500",
                        currentStep > step.id ? "bg-primary" : "bg-muted"
                      )} />
                      <ChevronRight className={cn(
                        "w-4 h-4 -ml-1",
                        currentStep > step.id ? "text-primary" : "text-muted-foreground/50"
                      )} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          
          {/* Mini Progress Bar */}
          <div className="mt-3">
            <Progress value={overallProgress} className="h-1.5" />
          </div>
        </div>

        {/* Step content with scroll */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="space-y-4 py-6"
            >
              {/* Step 1: Team Composition */}
              {currentStep === 1 && (
                <div className="space-y-4">
                  {/* Team Members Visual */}
                  <Card className="overflow-hidden border-2 border-border">
                    <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-primary/10">
                          <Users className="w-4 h-4 text-primary" />
                        </div>
                        Composition de l'équipe
                        <Badge variant="secondary" className="ml-auto">
                          {crewMembers.length} membre{crewMembers.length > 1 ? "s" : ""}
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                      {loadingMembers ? (
                        <div className="flex items-center justify-center py-12">
                          <Loader2 className="w-8 h-8 animate-spin text-primary" />
                        </div>
                      ) : (
                        <>
                          <TeamCompositionValidator composition={composition} />
                          
                          <Separator className="my-4" />

                          <div className="grid gap-3">
                            {crewMembers.map((member, index) => {
                              const agent = member.agents;
                              if (!agent) return null;
                              const isOrchestrator = agent.agent_type === "orchestrator";

                              return (
                                <motion.div
                                  key={member.id}
                                  initial={{ opacity: 0, y: 10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ delay: index * 0.1 }}
                                  className={cn(
                                    "group flex items-center gap-4 p-4 rounded-xl border-2 transition-all hover:shadow-md hover:border-primary/50",
                                    isOrchestrator 
                                      ? "bg-gradient-to-r from-accent/10 to-primary/10 border-accent/30"
                                      : "bg-secondary/50 border-border"
                                  )}
                                >
                                  <div className={cn(
                                    "p-3 rounded-xl transition-transform group-hover:scale-110",
                                    isOrchestrator 
                                      ? "bg-accent/20 text-accent"
                                      : "bg-primary/10 text-primary"
                                  )}>
                                    {isOrchestrator ? (
                                      <Crown className="w-6 h-6" />
                                    ) : (
                                      <Wrench className="w-6 h-6" />
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="font-semibold text-base">{agent.prenom || agent.nom}</div>
                                    <div className="text-sm text-muted-foreground truncate">
                                      {agent.mission?.substring(0, 80) || agent.role_crewai?.substring(0, 80) || "Pas de mission définie"}
                                    </div>
                                  </div>
                                  <Badge 
                                    variant="outline" 
                                    className={cn(
                                      "shrink-0",
                                      isOrchestrator ? "border-accent text-accent" : "border-primary text-primary"
                                    )}
                                  >
                                    {isOrchestrator ? "Orchestrateur" : "Spécialiste"}
                                  </Badge>
                                </motion.div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>

                  {/* Validation Checklist - Enhanced */}
                  <Card className="border-2">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-primary/10">
                          <FileCheck className="w-4 h-4 text-primary" />
                        </div>
                        Points de vérification
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {currentValidation.checks.map((check, i) => (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.05 }}
                            className={cn(
                              "flex items-center justify-between p-3 rounded-lg transition-colors",
                              check.result.severity === "success" && "bg-primary/10",
                              check.result.severity === "warning" && "bg-secondary",
                              check.result.severity === "error" && "bg-destructive/10"
                            )}
                          >
                            <div className="flex items-center gap-3">
                              {check.result.severity === "success" && <CheckCircle2 className="w-5 h-5 text-primary" />}
                              {check.result.severity === "warning" && <AlertTriangle className="w-5 h-5 text-muted-foreground" />}
                              {check.result.severity === "error" && <XCircle className="w-5 h-5 text-destructive" />}
                              <span className="font-medium">{check.label}</span>
                            </div>
                            <Badge variant={
                              check.result.severity === "success" ? "default" :
                              check.result.severity === "warning" ? "secondary" : "destructive"
                            }>
                              {check.result.message}
                            </Badge>
                          </motion.div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Step 2: Agent Configuration */}
              {currentStep === 2 && (
                <Card className="border-2 border-border overflow-hidden">
                  <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-primary/10">
                        <Bot className="w-4 h-4 text-primary" />
                      </div>
                      Configuration CrewAI des agents
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div className="space-y-3">
                      {currentValidation.checks.map((check, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.1 }}
                          className={cn(
                            "flex items-center justify-between p-4 rounded-xl border-2 transition-all",
                            check.result.severity === "success" && "bg-primary/5 border-primary/30",
                            check.result.severity === "warning" && "bg-secondary border-border",
                            check.result.severity === "error" && "bg-destructive/5 border-destructive/30"
                          )}
                        >
                          <div className="flex items-center gap-4">
                            <div className={cn(
                              "p-2.5 rounded-xl",
                              check.result.severity === "success" && "bg-primary/10",
                              check.result.severity === "warning" && "bg-muted",
                              check.result.severity === "error" && "bg-destructive/10"
                            )}>
                              {check.result.severity === "success" && <CheckCircle2 className="w-6 h-6 text-primary" />}
                              {check.result.severity === "warning" && <AlertTriangle className="w-6 h-6 text-muted-foreground" />}
                              {check.result.severity === "error" && <XCircle className="w-6 h-6 text-destructive" />}
                            </div>
                            <div>
                              <span className="font-semibold">{check.label}</span>
                            </div>
                          </div>
                          <Badge 
                            variant={
                              check.result.severity === "success" ? "default" :
                              check.result.severity === "warning" ? "secondary" : "destructive"
                            }
                          >
                            {check.result.message}
                          </Badge>
                        </motion.div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Step 3: Deployment Target */}
              {currentStep === 3 && (
                <div className="space-y-4">
                  {/* Usage Type Selection - Enhanced */}
                  <Card className="border-2 border-border overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-primary/10">
                          <Target className="w-4 h-4 text-primary" />
                        </div>
                        Type de déploiement
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                      <div className="grid grid-cols-2 gap-4">
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setUsageType("internal")}
                          className={cn(
                            "relative p-5 rounded-xl border-2 text-left transition-all overflow-hidden",
                            usageType === "internal"
                              ? "border-primary bg-gradient-to-br from-primary/10 to-accent/10 shadow-lg shadow-primary/20"
                              : "border-muted hover:border-muted-foreground/50 hover:bg-muted/50"
                          )}
                        >
                          {usageType === "internal" && (
                            <div className="absolute top-2 right-2">
                              <CheckCircle2 className="w-5 h-5 text-primary" />
                            </div>
                          )}
                          <div className="p-3 rounded-xl bg-primary/10 w-fit mb-3">
                            <Shield className="w-7 h-7 text-primary" />
                          </div>
                          <div className="font-semibold text-lg">Usage Interne</div>
                          <div className="text-sm text-muted-foreground mt-1">
                            Équipe IA Partners / tests internes
                          </div>
                        </motion.button>

                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setUsageType("client")}
                          className={cn(
                            "relative p-5 rounded-xl border-2 text-left transition-all overflow-hidden",
                            usageType === "client"
                              ? "border-accent bg-gradient-to-br from-accent/10 to-primary/10 shadow-lg shadow-accent/20"
                              : "border-muted hover:border-muted-foreground/50 hover:bg-muted/50"
                          )}
                        >
                          {usageType === "client" && (
                            <div className="absolute top-2 right-2">
                              <CheckCircle2 className="w-5 h-5 text-accent" />
                            </div>
                          )}
                          <div className="p-3 rounded-xl bg-accent/10 w-fit mb-3">
                            <Building className="w-7 h-7 text-accent" />
                          </div>
                          <div className="font-semibold text-lg">Pour un Client</div>
                          <div className="text-sm text-muted-foreground mt-1">
                            Déployer chez un client spécifique
                          </div>
                        </motion.button>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Server Selection - Enhanced */}
                  <Card className="border-2">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-primary/10">
                          <Server className="w-4 h-4 text-primary" />
                        </div>
                        Serveur de déploiement
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setDeploymentTarget("central")}
                          className={cn(
                            "relative p-5 rounded-xl border-2 text-left transition-all",
                            deploymentTarget === "central"
                              ? "border-primary bg-primary/5 shadow-lg shadow-primary/10"
                              : "border-muted hover:border-muted-foreground/50 hover:bg-muted/50"
                          )}
                        >
                          {deploymentTarget === "central" && (
                            <div className="absolute top-2 right-2">
                              <Radio className="w-5 h-5 text-primary" />
                            </div>
                          )}
                          <div className="p-3 rounded-xl bg-primary/10 w-fit mb-3">
                            <Cloud className="w-7 h-7 text-primary" />
                          </div>
                          <div className="font-semibold text-lg">Serveur Central</div>
                          <div className="text-sm text-muted-foreground mt-1">
                            Infrastructure Ollama managée
                          </div>
                        </motion.button>

                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setDeploymentTarget("external")}
                          className={cn(
                            "relative p-5 rounded-xl border-2 text-left transition-all",
                            deploymentTarget === "external"
                              ? "border-accent bg-accent/5 shadow-lg shadow-accent/10"
                              : "border-muted hover:border-muted-foreground/50 hover:bg-muted/50"
                          )}
                        >
                          {deploymentTarget === "external" && (
                            <div className="absolute top-2 right-2">
                              <Radio className="w-5 h-5 text-accent" />
                            </div>
                          )}
                          <div className="p-3 rounded-xl bg-accent/10 w-fit mb-3">
                            <Server className="w-7 h-7 text-accent" />
                          </div>
                          <div className="font-semibold text-lg">Serveur Externe</div>
                          <div className="text-sm text-muted-foreground mt-1">
                            Endpoint personnalisé
                          </div>
                        </motion.button>
                      </div>

                      <AnimatePresence>
                        {deploymentTarget === "external" && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-2 overflow-hidden"
                          >
                            <Label className="text-sm font-medium">URL du serveur Ollama</Label>
                            <Input
                              value={externalEndpoint}
                              onChange={(e) => setExternalEndpoint(e.target.value)}
                              placeholder="https://ollama.client.com"
                              className="h-11"
                            />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </CardContent>
                  </Card>

                  {/* Client Selection */}
                  <AnimatePresence>
                    {usageType === "client" && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                      >
                        <Card className="border-2 border-accent/30">
                          <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                              <div className="p-1.5 rounded-lg bg-accent/10">
                                <Building className="w-4 h-4 text-accent" />
                              </div>
                              Client cible
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <Select value={selectedClientId} onValueChange={setSelectedClientId}>
                              <SelectTrigger className="h-11">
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
                          </CardContent>
                        </Card>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Internal Usage Info */}
                  <AnimatePresence>
                    {usageType === "internal" && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                      >
                        <Card className="border-2 border-primary/30 bg-gradient-to-br from-primary/5 to-accent/5">
                          <CardHeader className="pb-2">
                            <CardTitle className="text-base flex items-center gap-2 text-primary">
                              <Shield className="w-5 h-5" />
                              Équipe interne IA Partners
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <p className="text-sm text-muted-foreground">
                              Les agents disposent des accès suivants :
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                { icon: Cloud, title: "Site Web", desc: "pragmatique-ia.lovable.app" },
                                { icon: Settings, title: "Admin", desc: "Accès complet /admin" },
                                { icon: Users, title: "Clients", desc: "Base de données clients" },
                                { icon: Bot, title: "AI Studio", desc: "Bibliothèque agents" },
                              ].map((item, i) => (
                                <motion.div
                                  key={item.title}
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ delay: i * 0.1 }}
                                  className="flex items-center gap-3 p-3 bg-card rounded-xl border border-border"
                                >
                                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                                    <item.icon className="w-5 h-5 text-primary" />
                                  </div>
                                  <div>
                                    <div className="text-xs font-semibold">{item.title}</div>
                                    <div className="text-[10px] text-muted-foreground">{item.desc}</div>
                                  </div>
                                </motion.div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Auto Activation */}
                  <Card className="border-2">
                    <CardContent className="pt-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-primary/10">
                            <Zap className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                            <Label className="text-base font-medium">Activation automatique</Label>
                            <p className="text-sm text-muted-foreground">
                              Activer l'équipe immédiatement après déploiement
                            </p>
                          </div>
                        </div>
                        <Switch checked={autoActivate} onCheckedChange={setAutoActivate} />
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Step 4: Deployment & Health Tests */}
              {currentStep === 4 && (
                <div className="space-y-4">
                  {/* Deployment Section */}
                  {!isDeployed ? (
                    <Card className="border-2 border-border overflow-hidden">
                      <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <div className="p-1.5 rounded-lg bg-primary/10">
                            <Rocket className="w-4 h-4 text-primary" />
                          </div>
                          Lancement du déploiement
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-4 space-y-4">
                        {/* Summary before deploy */}
                        <div className="space-y-2">
                          {currentValidation.checks.map((check, i) => (
                            <motion.div
                              key={i}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: i * 0.05 }}
                              className={cn(
                                "flex items-center justify-between p-3 rounded-lg",
                                check.result.severity === "success" && "bg-primary/10",
                                check.result.severity === "warning" && "bg-secondary",
                                check.result.severity === "error" && "bg-destructive/10"
                              )}
                            >
                              <div className="flex items-center gap-3">
                                {check.result.severity === "success" && <CheckCircle2 className="w-5 h-5 text-primary" />}
                                {check.result.severity === "warning" && <AlertTriangle className="w-5 h-5 text-muted-foreground" />}
                                {check.result.severity === "error" && <XCircle className="w-5 h-5 text-destructive" />}
                                <span className="font-medium">{check.label}</span>
                              </div>
                              <span className={cn(
                                "text-sm font-medium",
                                check.result.severity === "success" && "text-primary",
                                check.result.severity === "warning" && "text-muted-foreground",
                                check.result.severity === "error" && "text-destructive"
                              )}>
                                {check.result.message}
                              </span>
                            </motion.div>
                          ))}
                        </div>

                        <Button 
                          onClick={deployTeam}
                          disabled={!canProceed || isDeploying}
                          size="lg"
                          className="w-full h-14 text-lg font-bold bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 shadow-lg shadow-primary/25"
                        >
                          {isDeploying ? (
                            <>
                              <Loader2 className="w-6 h-6 mr-3 animate-spin" />
                              Déploiement en cours...
                            </>
                          ) : (
                            <>
                              <Rocket className="w-6 h-6 mr-3" />
                              Déployer l'équipe
                            </>
                          )}
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <>
                      {/* Deployment Success */}
                      <Card className="border-2 border-primary/30 bg-primary/5">
                        <CardContent className="pt-6">
                          <div className="flex items-center gap-4">
                            <div className="p-3 rounded-full bg-primary/20">
                              <CheckCircle2 className="w-8 h-8 text-primary" />
                            </div>
                            <div>
                              <h3 className="text-lg font-bold text-primary">Déploiement réussi !</h3>
                              <p className="text-sm text-muted-foreground">
                                L'équipe "{crew.nom}" a été déployée avec succès.
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Health Tests Section */}
                      <Card className="border-2 border-border overflow-hidden">
                        <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 pb-3">
                          <CardTitle className="text-base flex items-center gap-2">
                            <div className="p-1.5 rounded-lg bg-primary/10">
                              <Activity className="w-4 h-4 text-primary" />
                            </div>
                            Tests de santé post-déploiement
                            <Badge variant="secondary" className="ml-auto">Optionnel</Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4 space-y-4">
                          <Button 
                            onClick={runHealthTests}
                            disabled={isTesting}
                            size="lg"
                            variant="outline"
                            className="w-full h-12 text-base font-semibold"
                          >
                            {isTesting ? (
                              <>
                                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                Tests en cours...
                              </>
                            ) : (
                              <>
                                <Play className="w-5 h-5 mr-2" />
                                Vérifier la santé des agents
                              </>
                            )}
                          </Button>

                          {agentTestResults.length > 0 && (
                            <div className="space-y-3">
                              {agentTestResults.map((result, i) => (
                                <motion.div
                                  key={result.agentId}
                                  initial={{ opacity: 0, y: 10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ delay: i * 0.1 }}
                                  className={cn(
                                    "flex items-center justify-between p-4 rounded-xl border-2 transition-all",
                                    result.status === "operational" && "bg-primary/5 border-primary/30",
                                    result.status === "degraded" && "bg-secondary border-border",
                                    result.status === "offline" && "bg-destructive/5 border-destructive/30"
                                  )}
                                >
                                  <div className="flex items-center gap-4">
                                    <AgentStatusIndicator status={result.status} />
                                    <div>
                                      <div className="font-semibold">{result.agentName}</div>
                                      <div className="text-sm text-muted-foreground">
                                        {result.message || result.status}
                                      </div>
                                    </div>
                                  </div>
                                  {result.latencyMs && (
                                    <Badge variant="outline" className="text-sm font-mono">
                                      {result.latencyMs}ms
                                    </Badge>
                                  )}
                                </motion.div>
                              ))}
                            </div>
                          )}

                          {agentTestResults.length === 0 && !isTesting && (
                            <Alert className="border-2 border-border bg-secondary">
                              <AlertTriangle className="w-5 h-5 text-muted-foreground" />
                              <AlertDescription className="text-muted-foreground">
                                Vous pouvez lancer les tests de santé pour vérifier que les agents déployés sont opérationnels, ou terminer directement.
                              </AlertDescription>
                            </Alert>
                          )}
                        </CardContent>
                      </Card>

                      {/* Finish Button */}
                      <Button 
                        onClick={finishDeployment}
                        size="lg"
                        className="w-full h-14 text-lg font-bold bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 shadow-lg shadow-primary/25"
                      >
                        <CheckCircle2 className="w-6 h-6 mr-3" />
                        Terminer et fermer
                      </Button>
                    </>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        {/* Navigation - Enhanced */}
        <div className="px-6 py-4 border-t bg-muted/30">
          <div className="flex justify-between items-center">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
              disabled={currentStep === 1 || isDeployed}
              className="h-11 px-5"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Précédent
            </Button>

            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CircleDot className="w-4 h-4" />
              Étape {currentStep} sur {STEPS.length}
            </div>

            {isLastStep ? (
              isDeployed ? (
                <Button
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                  className="h-11 px-6"
                >
                  Fermer
                </Button>
              ) : (
                <div className="w-[120px]" />
              )
            ) : (
              <Button
                onClick={() => setCurrentStep(Math.min(STEPS.length, currentStep + 1))}
                disabled={!canProceed}
                className="h-11 px-6"
              >
                Suivant
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
