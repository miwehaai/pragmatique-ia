import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "./useClientAuth";

interface OnboardingStep {
  id: string;
  code: string;
  libelle: string;
  ordre: number;
  statut: "non_demarree" | "en_cours" | "terminee";
}

interface OnboardingState {
  steps: OnboardingStep[];
  currentStep: OnboardingStep | null;
  isComplete: boolean;
  isLoading: boolean;
  progress: number;
}

// Define the specific onboarding steps we want to use (ordered)
const ONBOARDING_CODES = [
  "bienvenue",
  "profil",
  "documents",
  "equipe",
  "formation_intro",
  "decouverte_agents",
];

export const useOnboarding = () => {
  const { clientUser } = useClientAuth();
  const queryClient = useQueryClient();
  const [showOnboarding, setShowOnboarding] = useState(false);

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

  // Check if onboarding should be shown
  useEffect(() => {
    if (!isLoading && stepsWithState.length > 0 && !isComplete) {
      // Show onboarding if not complete
      const dismissed = localStorage.getItem(`onboarding_dismissed_${clientUser?.id}`);
      if (!dismissed) {
        setShowOnboarding(true);
      }
    }
  }, [isLoading, isComplete, stepsWithState.length, clientUser?.id]);

  const updateStepMutation = useMutation({
    mutationFn: async ({ 
      stepId, 
      statut 
    }: { 
      stepId: string; 
      statut: "non_demarree" | "en_cours" | "terminee" 
    }) => {
      if (!clientUser?.id) {
        console.error("useOnboarding: No clientUser id");
        throw new Error("No user");
      }

      console.log("useOnboarding: Updating step", stepId, "to", statut, "for user", clientUser.id);

      // Check if state exists
      const { data: existing, error: selectError } = await supabase
        .from("etats_onboarding")
        .select("id")
        .eq("utilisateur_id", clientUser.id)
        .eq("etape_onboarding_id", stepId)
        .maybeSingle();

      if (selectError) {
        console.error("useOnboarding: Error checking existing state", selectError);
        throw selectError;
      }

      if (existing) {
        console.log("useOnboarding: Updating existing state", existing.id);
        const { error } = await supabase
          .from("etats_onboarding")
          .update({ statut, date_mise_a_jour: new Date().toISOString() })
          .eq("id", existing.id);
        if (error) {
          console.error("useOnboarding: Error updating state", error);
          throw error;
        }
      } else {
        console.log("useOnboarding: Creating new state");
        const { error } = await supabase
          .from("etats_onboarding")
          .insert({
            utilisateur_id: clientUser.id,
            etape_onboarding_id: stepId,
            statut,
          });
        if (error) {
          console.error("useOnboarding: Error inserting state", error);
          throw error;
        }
      }
      
      console.log("useOnboarding: Step updated successfully");
    },
    onSuccess: () => {
      console.log("useOnboarding: Mutation success, invalidating queries");
      queryClient.invalidateQueries({ queryKey: ["onboarding", clientUser?.id] });
    },
    onError: (error) => {
      console.error("useOnboarding: Mutation error", error);
    },
  });

  const completeStep = useCallback((stepId: string) => {
    updateStepMutation.mutate({ stepId, statut: "terminee" });
  }, [updateStepMutation]);

  const startStep = useCallback((stepId: string) => {
    updateStepMutation.mutate({ stepId, statut: "en_cours" });
  }, [updateStepMutation]);

  const dismissOnboarding = useCallback(() => {
    console.log("useOnboarding: dismissOnboarding called");
    if (clientUser?.id) {
      localStorage.setItem(`onboarding_dismissed_${clientUser.id}`, "true");
    }
    setShowOnboarding(false);
  }, [clientUser?.id]);

  const resetOnboarding = useCallback(() => {
    console.log("useOnboarding: resetOnboarding called, clientUser:", clientUser?.id);
    if (clientUser?.id) {
      localStorage.removeItem(`onboarding_dismissed_${clientUser.id}`);
      console.log("useOnboarding: localStorage cleared for dismissed key");
    }
    console.log("useOnboarding: setting showOnboarding to true");
    setShowOnboarding(true);
  }, [clientUser?.id]);

  return {
    steps: stepsWithState,
    currentStep,
    isComplete,
    isLoading,
    progress,
    showOnboarding,
    setShowOnboarding,
    completeStep,
    startStep,
    dismissOnboarding,
    resetOnboarding,
  };
};
