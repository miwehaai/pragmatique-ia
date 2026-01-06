import { useEffect, useRef, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "./useClientAuth";
import { useBadges } from "./useBadges";

/**
 * Hook to automatically check and unlock badges based on user activity
 */
export const useBadgeUnlocker = () => {
  const { clientUser } = useClientAuth();
  const { checkAndUnlockBadges, isLoading: badgesLoading } = useBadges();
  const hasChecked = useRef(false);

  // Get onboarding stats
  const { data: onboardingStats } = useQuery({
    queryKey: ["onboarding-stats", clientUser?.id],
    queryFn: async () => {
      if (!clientUser?.id) return null;

      const { data, error } = await supabase
        .from("etats_onboarding")
        .select("statut")
        .eq("utilisateur_id", clientUser.id);

      if (error) throw error;

      const completed = data?.filter(s => s.statut === "terminee").length || 0;
      // Assuming there are 10 onboarding steps total
      const isComplete = completed >= 10;

      return { completed, isComplete };
    },
    enabled: !!clientUser?.id,
  });

  // Get formation stats
  const { data: formationStats } = useQuery({
    queryKey: ["formation-stats", clientUser?.id],
    queryFn: async () => {
      if (!clientUser?.id) return null;

      const { data, error } = await supabase
        .from("progressions_formation")
        .select("statut")
        .eq("utilisateur_id", clientUser.id);

      if (error) throw error;

      const completed = data?.filter(p => p.statut === "terminee").length || 0;
      return { completed };
    },
    enabled: !!clientUser?.id,
  });

  // Get feedback stats
  const { data: feedbackStats } = useQuery({
    queryKey: ["feedback-stats", clientUser?.id],
    queryFn: async () => {
      if (!clientUser?.id) return null;

      const { data, error } = await supabase
        .from("feedbacks_agent")
        .select("id")
        .eq("utilisateur_id", clientUser.id);

      if (error) throw error;

      return { sent: data?.length || 0 };
    },
    enabled: !!clientUser?.id,
  });

  // Get sandbox test stats (as a proxy for agent usage)
  const { data: agentUseStats } = useQuery({
    queryKey: ["agent-use-stats", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;

      // Count sandbox tests as agent interactions
      const { data: tests, error: testsError } = await supabase
        .from("tests_sandbox")
        .select("id");

      if (testsError) throw testsError;

      return { uses: tests?.length || 0 };
    },
    enabled: !!clientUser?.client_id,
  });

  // Check and unlock badges when stats change
  useEffect(() => {
    if (badgesLoading || !clientUser?.id) return;
    if (!onboardingStats && !formationStats && !feedbackStats && !agentUseStats) return;
    
    // Only run once per session to avoid repeated calls
    if (hasChecked.current) return;
    hasChecked.current = true;

    const stats = {
      onboardingStepsCompleted: onboardingStats?.completed || 0,
      onboardingComplete: onboardingStats?.isComplete || false,
      formationsCompleted: formationStats?.completed || 0,
      agentUses: agentUseStats?.uses || 0,
      feedbacksSent: feedbackStats?.sent || 0,
    };

    checkAndUnlockBadges(stats);
  }, [
    badgesLoading,
    clientUser?.id,
    onboardingStats,
    formationStats,
    feedbackStats,
    agentUseStats,
    checkAndUnlockBadges,
  ]);

  return null;
};

/**
 * Component wrapper that triggers badge checking
 */
export function BadgeUnlockerProvider({ children }: { children: ReactNode }) {
  useBadgeUnlocker();
  return <>{children}</>;
}
