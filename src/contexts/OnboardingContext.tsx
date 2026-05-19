import { createContext, useContext, useState, useCallback, ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { logger } from "@/lib/logger";

interface OnboardingStep {
  id: string;
  code: string;
  libelle: string;
  ordre: number;
  statut: "non_demarree" | "en_cours" | "terminee";
}

interface OnboardingContextType {
  steps: OnboardingStep[];
  currentStep: OnboardingStep | null;
  isComplete: boolean;
  isValidated: boolean; // true when user has seen completion and dismissed
  isLoading: boolean;
  progress: number;
  showOnboarding: boolean;
  setShowOnboarding: (show: boolean) => void;
  completeStep: (stepId: string) => void;
  startStep: (stepId: string) => void;
  dismissOnboarding: () => void;
  resetOnboarding: () => void;
  validateCompletion: () => void; // Call when user acknowledges completion
}

const OnboardingContext = createContext<OnboardingContextType | null>(null);

// Define the specific onboarding steps we want to use (ordered)
const ONBOARDING_CODES = [
  "bienvenue",
  "profil",
  "documents",
  "equipe",
  "formation_intro",
  "decouverte_agents",
  "workflow_ia",
  "monitoring_ia",
  "kpis_ia",
  "sandbox",
];

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { clientUser } = useClientAuth();
  const queryClient = useQueryClient();
  const [showOnboarding, setShowOnboarding] = useState(false);
  
  // Check if onboarding was validated (completion acknowledged)
  const isValidated = clientUser?.id 
    ? localStorage.getItem(`onboarding_validated_${clientUser.id}`) === "true"
    : false;

  const { data: onboardingData, isLoading } = useQuery({
    queryKey: ["onboarding", clientUser?.id],
    queryFn: async () => {
      if (!clientUser?.id) return { steps: [], states: [] };

      // Get onboarding steps
      const { data: steps, error: stepsError } = await supabase
        .from("etapes_onboarding")
        .select("*")
        .in("code", ONBOARDING_CODES)
        .order("ordre");

      if (stepsError) throw stepsError;

      // Get user's onboarding states
      const { data: states, error: statesError } = await supabase
        .from("etats_onboarding")
        .select("*")
        .eq("utilisateur_id", clientUser.id);

      if (statesError) throw statesError;

      return { steps: steps || [], states: states || [] };
    },
    enabled: !!clientUser?.id,
  });

  // Map steps with their states
  const stepsWithState: OnboardingStep[] = (onboardingData?.steps || [])
    .filter(step => ONBOARDING_CODES.includes(step.code))
    .sort((a, b) => ONBOARDING_CODES.indexOf(a.code) - ONBOARDING_CODES.indexOf(b.code))
    .map((step) => {
      const state = onboardingData?.states?.find(
        (s) => s.etape_onboarding_id === step.id
      );
      return {
        ...step,
        statut: (state?.statut || "non_demarree") as OnboardingStep["statut"],
      };
    });

  const completedCount = stepsWithState.filter((s) => s.statut === "terminee").length;
  const progress = stepsWithState.length > 0 
    ? Math.round((completedCount / stepsWithState.length) * 100) 
    : 0;
  const isComplete = completedCount === stepsWithState.length && stepsWithState.length > 0;
  
  const currentStep = stepsWithState.find(
    (s) => s.statut === "non_demarree" || s.statut === "en_cours"
  ) || null;

  const updateStepMutation = useMutation({
    mutationFn: async ({ 
      stepId, 
      statut 
    }: { 
      stepId: string; 
      statut: "non_demarree" | "en_cours" | "terminee" 
    }) => {
      if (!clientUser?.id) {
        console.error("OnboardingContext: No clientUser id");
        throw new Error("No user");
      }

      logger.debug("OnboardingContext: Updating step", stepId, "to", statut);

      // Check if state exists
      const { data: existing, error: selectError } = await supabase
        .from("etats_onboarding")
        .select("id")
        .eq("utilisateur_id", clientUser.id)
        .eq("etape_onboarding_id", stepId)
        .maybeSingle();

      if (selectError) {
        console.error("OnboardingContext: Error checking existing state", selectError);
        throw selectError;
      }

      if (existing) {
        const { error } = await supabase
          .from("etats_onboarding")
          .update({ statut, date_mise_a_jour: new Date().toISOString() })
          .eq("id", existing.id);
        if (error) {
          console.error("OnboardingContext: Error updating state", error);
          throw error;
        }
      } else {
        const { error } = await supabase
          .from("etats_onboarding")
          .insert({
            utilisateur_id: clientUser.id,
            etape_onboarding_id: stepId,
            statut,
          });
        if (error) {
          console.error("OnboardingContext: Error inserting state", error);
          throw error;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding", clientUser?.id] });
    },
  });

  const completeStep = useCallback((stepId: string) => {
    updateStepMutation.mutate({ stepId, statut: "terminee" });
  }, [updateStepMutation]);

  const startStep = useCallback((stepId: string) => {
    updateStepMutation.mutate({ stepId, statut: "en_cours" });
  }, [updateStepMutation]);

  const dismissOnboarding = useCallback(() => {
    if (clientUser?.id) {
      localStorage.setItem(`onboarding_dismissed_${clientUser.id}`, "true");
    }
    setShowOnboarding(false);
  }, [clientUser?.id]);

  const validateCompletion = useCallback(() => {
    if (clientUser?.id) {
      localStorage.setItem(`onboarding_validated_${clientUser.id}`, "true");
    }
    setShowOnboarding(false);
  }, [clientUser?.id]);

  const resetOnboarding = useCallback(() => {
    if (clientUser?.id) {
      localStorage.removeItem(`onboarding_dismissed_${clientUser.id}`);
      localStorage.removeItem(`onboarding_validated_${clientUser.id}`);
    }
    setShowOnboarding(true);
  }, [clientUser?.id]);

  return (
    <OnboardingContext.Provider
      value={{
        steps: stepsWithState,
        currentStep,
        isComplete,
        isValidated,
        isLoading,
        progress,
        showOnboarding,
        setShowOnboarding,
        completeStep,
        startStep,
        dismissOnboarding,
        resetOnboarding,
        validateCompletion,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboardingContext() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error("useOnboardingContext must be used within OnboardingProvider");
  }
  return context;
}
