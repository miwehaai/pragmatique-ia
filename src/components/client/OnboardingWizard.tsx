import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { useOnboardingContext } from "@/contexts/OnboardingContext";
import { useClientAuth } from "@/hooks/useClientAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import {
  CheckCircle2,
  Circle,
  Sparkles,
  User,
  FileText,
  Users,
  GraduationCap,
  Bot,
  ChevronRight,
  PartyPopper,
  Rocket,
  AlertCircle,
  GitBranch,
  Activity,
  TrendingUp,
  FlaskConical,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { RequiredDocumentsChecklist, useRequiredDocuments } from "./RequiredDocumentsChecklist";

const stepConfig: Record<string, { 
  icon: React.ElementType; 
  color: string;
  description: string;
  action: string;
  path: string;
  requiresAgent?: boolean;
}> = {
  bienvenue: {
    icon: Sparkles,
    color: "text-amber-500",
    description: "Découvrez les fonctionnalités de votre portail client AI-Partners.",
    action: "C'est parti !",
    path: "/portail",
  },
  profil: {
    icon: User,
    color: "text-blue-500",
    description: "Complétez vos informations personnelles pour une meilleure expérience.",
    action: "Compléter mon profil",
    path: "/portail/profil",
  },
  documents: {
    icon: FileText,
    color: "text-green-500",
    description: "Fournissez les documents nécessaires au démarrage de votre projet.",
    action: "Voir les documents",
    path: "/portail/documents",
  },
  equipe: {
    icon: Users,
    color: "text-purple-500",
    description: "Invitez vos collaborateurs pour travailler ensemble sur vos projets IA.",
    action: "Inviter mon équipe",
    path: "/portail/equipe",
  },
  formation_intro: {
    icon: GraduationCap,
    color: "text-orange-500",
    description: "Suivez notre formation d'introduction pour maîtriser l'IA.",
    action: "Commencer la formation",
    path: "/portail/formation",
  },
  decouverte_agents: {
    icon: Bot,
    color: "text-cyan-500",
    description: "Découvrez vos agents IA personnalisés et leurs capacités.",
    action: "Voir mes agents",
    path: "/portail/agents",
    requiresAgent: true,
  },
  workflow_ia: {
    icon: GitBranch,
    color: "text-indigo-500",
    description: "Explorez les workflows automatisés qui optimisent vos processus.",
    action: "Explorer les workflows",
    path: "/portail/workflows",
  },
  monitoring_ia: {
    icon: Activity,
    color: "text-rose-500",
    description: "Comprenez comment surveiller les performances de vos agents IA.",
    action: "Voir le monitoring",
    path: "/portail/monitoring",
  },
  kpis_ia: {
    icon: TrendingUp,
    color: "text-emerald-500",
    description: "Consultez les indicateurs clés de performance de vos solutions IA.",
    action: "Voir les KPIs",
    path: "/portail/impact",
  },
  sandbox: {
    icon: FlaskConical,
    color: "text-violet-500",
    description: "Testez vos agents IA dans un environnement sécurisé.",
    action: "Accéder à la sandbox",
    path: "/portail/sandbox",
  },
};

export function OnboardingWizard() {
  const navigate = useNavigate();
  const { clientUser } = useClientAuth();
  const {
    steps,
    currentStep,
    isComplete,
    isValidated,
    progress,
    showOnboarding,
    setShowOnboarding,
    completeStep,
    dismissOnboarding,
    validateCompletion,
  } = useOnboardingContext();

  const { allUploaded: allDocsUploaded, totalRequired, totalUploaded } = useRequiredDocuments();

  const [activeStepIndex, setActiveStepIndex] = useState(0);

  // Check if at least one agent exists
  const { data: agentsCount = 0 } = useQuery({
    queryKey: ["agents-count-onboarding", clientUser?.client_id],
    queryFn: async () => {
      const { count } = await supabase
        .from("agents_ia")
        .select("id", { count: "exact", head: true });
      return count || 0;
    },
    enabled: !!clientUser?.client_id,
  });

  const hasAgents = agentsCount > 0;

  useEffect(() => {
    if (currentStep) {
      const index = steps.findIndex((s) => s.id === currentStep.id);
      if (index !== -1) setActiveStepIndex(index);
    }
  }, [currentStep, steps]);

  // Auto-complete documents step when all required documents are uploaded
  useEffect(() => {
    if (allDocsUploaded && totalRequired > 0) {
      const documentsStep = steps.find((s) => s.code === "documents");
      if (documentsStep && documentsStep.statut !== "terminee") {
        completeStep(documentsStep.id);
      }
    }
  }, [allDocsUploaded, totalRequired, steps, completeStep]);

  const activeStep = steps[activeStepIndex];
  const config = activeStep ? stepConfig[activeStep.code] : null;
  const Icon = config?.icon || Circle;
  const isDocumentsStep = activeStep?.code === "documents";
  const isAgentStep = activeStep?.code === "decouverte_agents";
  const agentStepBlocked = isAgentStep && !hasAgents;

  const handleAction = () => {
    if (activeStep) {
      completeStep(activeStep.id);
      
      if (activeStepIndex < steps.length - 1) {
        setActiveStepIndex(activeStepIndex + 1);
      } else {
        setShowOnboarding(false);
      }
      
      if (config?.path) {
        navigate(config.path);
      }
    }
  };

  const handleSkip = () => {
    if (activeStepIndex < steps.length - 1) {
      setActiveStepIndex(activeStepIndex + 1);
    } else {
      dismissOnboarding();
    }
  };

  const handleClose = () => {
    dismissOnboarding();
  };

  // Don't show if already validated
  if (!showOnboarding || steps.length === 0 || isValidated) return null;

  return (
    <Dialog open={showOnboarding} onOpenChange={setShowOnboarding}>
      <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header with progress */}
        <div className="relative bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-6 pb-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Rocket className="h-5 w-5 text-primary" />
              Bienvenue sur AI-Partners
            </DialogTitle>
            <DialogDescription>
              Suivez ces étapes pour bien démarrer votre accompagnement IA.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Progression</span>
              <span className="font-medium">{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        </div>

        {/* Steps list */}
        <div className="p-6 pt-4 overflow-y-auto flex-1">
          <div className="space-y-2 mb-6">
            {steps.map((step, index) => {
              const stepConf = stepConfig[step.code];
              const StepIcon = stepConf?.icon || Circle;
              const isActive = index === activeStepIndex;
              const isCompleted = step.statut === "terminee";

              return (
                <button
                  key={step.id}
                  onClick={() => setActiveStepIndex(index)}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-lg text-left transition-all",
                    isActive
                      ? "bg-primary/10 border border-primary/30"
                      : isCompleted
                      ? "bg-muted/50"
                      : "hover:bg-muted/50"
                  )}
                >
                  <div
                    className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                      isCompleted
                        ? "bg-green-500/20"
                        : isActive
                        ? "bg-primary/20"
                        : "bg-muted"
                    )}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="h-5 w-5 text-green-500" />
                    ) : (
                      <StepIcon
                        className={cn(
                          "h-4 w-4",
                          isActive ? stepConf?.color : "text-muted-foreground"
                        )}
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className={cn(
                        "font-medium truncate",
                        isCompleted && "text-muted-foreground line-through"
                      )}
                    >
                      {step.libelle}
                    </p>
                  </div>
                  {isActive && !isCompleted && (
                    <ChevronRight className="h-4 w-4 text-primary shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active step details */}
          <AnimatePresence mode="wait">
            {activeStep && config && (
              <motion.div
                key={activeStep.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <Card className={cn(
                  "border-primary/20 bg-primary/5",
                  isDocumentsStep && !allDocsUploaded && "border-amber-500/30 bg-amber-500/5",
                  agentStepBlocked && "border-amber-500/30 bg-amber-500/5"
                )}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          "w-10 h-10 rounded-lg flex items-center justify-center shrink-0",
                          "bg-background"
                        )}
                      >
                        <Icon className={cn("h-5 w-5", config.color)} />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-semibold mb-1">{activeStep.libelle}</h4>
                        <p className="text-sm text-muted-foreground mb-3">
                          {config.description}
                        </p>
                        
                        {/* Documents checklist for documents step */}
                        {isDocumentsStep && totalRequired > 0 && (
                          <div className="mb-4 p-3 rounded-lg bg-background border">
                            <div className="flex items-center gap-2 mb-2">
                              {allDocsUploaded ? (
                                <CheckCircle2 className="w-4 h-4 text-green-500" />
                              ) : (
                                <AlertCircle className="w-4 h-4 text-amber-500" />
                              )}
                              <span className="text-sm font-medium">
                                Documents obligatoires : {totalUploaded}/{totalRequired}
                              </span>
                            </div>
                            <RequiredDocumentsChecklist compact showAction={false} />
                          </div>
                        )}

                        {/* Agents not deployed yet message */}
                        {agentStepBlocked && (
                          <div className="mb-4 p-3 rounded-lg bg-background border border-amber-500/30">
                            <div className="flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 text-amber-500" />
                              <span className="text-sm font-medium text-amber-600">
                                En attente du déploiement d'un agent IA par AI-Partners
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              Cette étape sera disponible une fois qu'un agent IA aura été déployé pour votre entreprise.
                            </p>
                          </div>
                        )}
                        
                        <div className="flex items-center gap-2">
                          {!agentStepBlocked ? (
                            <Button onClick={handleAction} className="gap-2">
                              {config.action}
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          ) : (
                            <Button disabled className="gap-2">
                              En attente
                            </Button>
                          )}
                          {/* Can't skip documents step if documents are missing, can skip blocked agent step */}
                          {(!(isDocumentsStep && !allDocsUploaded) || agentStepBlocked) && (
                            <Button variant="ghost" onClick={handleSkip}>
                              Passer
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Completion celebration */}
          {isComplete && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-8"
            >
              <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
                <PartyPopper className="h-8 w-8 text-green-500" />
              </div>
              <h3 className="text-xl font-bold mb-2">Félicitations !</h3>
              <p className="text-muted-foreground mb-4">
                Vous avez terminé votre onboarding. Vous êtes prêt à utiliser la plateforme !
              </p>
              <Button onClick={() => validateCompletion()}>
                Commencer à explorer
              </Button>
            </motion.div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
