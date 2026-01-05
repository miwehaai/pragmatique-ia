import { useLocation } from "react-router-dom";
import { useOnboardingContext } from "@/contexts/OnboardingContext";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CheckCircle2, Circle, Rocket, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

// Pages that are part of onboarding
const onboardingPages = [
  "/portail",
  "/portail/profil",
  "/portail/documents",
  "/portail/formation",
  "/portail/agents",
];

export function OnboardingProgress() {
  const location = useLocation();
  const {
    steps,
    currentStep,
    isComplete,
    progress,
    setShowOnboarding,
    resetOnboarding,
  } = useOnboardingContext();

  // Check if current page is part of onboarding
  const isOnboardingPage = onboardingPages.includes(location.pathname);

  if (steps.length === 0) return null;

  // Don't show if complete or not on an onboarding page
  if (isComplete || !isOnboardingPage) return null;

  return (
    <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-transparent mb-6">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
              <Rocket className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">
                Démarrage rapide
              </h3>
              <p className="text-xs text-muted-foreground">
                {currentStep
                  ? `Étape suivante : ${currentStep.libelle}`
                  : "Continuez votre configuration"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Mini step indicators */}
            <TooltipProvider>
              <div className="hidden sm:flex items-center gap-1">
                {steps.map((step) => (
                  <Tooltip key={step.id}>
                    <TooltipTrigger asChild>
                      <div
                        className={cn(
                          "w-6 h-6 rounded-full flex items-center justify-center transition-colors",
                          step.statut === "terminee"
                            ? "bg-green-500/20"
                            : step.id === currentStep?.id
                            ? "bg-primary/20 ring-2 ring-primary/30"
                            : "bg-muted"
                        )}
                      >
                        {step.statut === "terminee" ? (
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                        ) : (
                          <Circle className="h-3 w-3 text-muted-foreground" />
                        )}
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{step.libelle}</p>
                      <p className="text-xs text-muted-foreground">
                        {step.statut === "terminee"
                          ? "Terminé"
                          : step.statut === "en_cours"
                          ? "En cours"
                          : "À faire"}
                      </p>
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
            </TooltipProvider>

            {/* Progress */}
            <div className="hidden md:flex items-center gap-2 min-w-[100px]">
              <Progress value={progress} className="h-2 flex-1" />
              <span className="text-xs font-medium">{progress}%</span>
            </div>

            {/* Action button */}
            <Button
              size="sm"
              onClick={() => {
                resetOnboarding();
                setShowOnboarding(true);
              }}
              className="gap-1"
            >
              Continuer
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
