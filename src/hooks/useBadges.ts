import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "./useClientAuth";

export interface Badge {
  id: string;
  code: string;
  nom: string;
  description: string | null;
  icone: string;
  couleur: string;
  categorie: string;
  points_requis: number | null;
  condition_type: string;
  condition_value: number;
  created_at: string;
}

export interface UserBadge {
  id: string;
  utilisateur_id: string;
  badge_id: string;
  date_obtention: string;
  badge?: Badge;
}

export const useBadges = () => {
  const { clientUser } = useClientAuth();
  const queryClient = useQueryClient();

  // Fetch all available badges
  const { data: allBadges = [], isLoading: isLoadingBadges } = useQuery({
    queryKey: ["badges"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("badges")
        .select("*")
        .order("categorie", { ascending: true });
      
      if (error) throw error;
      return data as Badge[];
    },
  });

  // Fetch user's unlocked badges
  const { data: userBadges = [], isLoading: isLoadingUserBadges } = useQuery({
    queryKey: ["user-badges", clientUser?.id],
    queryFn: async () => {
      if (!clientUser?.id) return [];
      
      const { data, error } = await supabase
        .from("badges_utilisateur")
        .select("*, badge:badges(*)")
        .eq("utilisateur_id", clientUser.id)
        .order("date_obtention", { ascending: false });
      
      if (error) throw error;
      return data as (UserBadge & { badge: Badge })[];
    },
    enabled: !!clientUser?.id,
  });

  // Unlock a badge
  const unlockBadgeMutation = useMutation({
    mutationFn: async (badgeCode: string) => {
      if (!clientUser?.id) throw new Error("User not authenticated");

      // Find the badge by code
      const badge = allBadges.find(b => b.code === badgeCode);
      if (!badge) throw new Error("Badge not found");

      // Check if already unlocked
      const alreadyUnlocked = userBadges.some(ub => ub.badge_id === badge.id);
      if (alreadyUnlocked) return null;

      const { data, error } = await supabase
        .from("badges_utilisateur")
        .insert({
          utilisateur_id: clientUser.id,
          badge_id: badge.id,
        })
        .select()
        .single();

      if (error) {
        // Ignore duplicate key errors (badge already unlocked)
        if (error.code === "23505") return null;
        throw error;
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-badges"] });
    },
  });

  // Check and unlock badges based on conditions
  const checkAndUnlockBadges = async (stats: {
    onboardingStepsCompleted?: number;
    onboardingComplete?: boolean;
    formationsCompleted?: number;
    agentUses?: number;
    feedbacksSent?: number;
  }) => {
    const badgesToCheck = allBadges.filter(badge => {
      const alreadyUnlocked = userBadges.some(ub => ub.badge_id === badge.id);
      if (alreadyUnlocked) return false;

      switch (badge.condition_type) {
        case "onboarding_steps":
          return (stats.onboardingStepsCompleted || 0) >= badge.condition_value;
        case "onboarding_complete":
          return stats.onboardingComplete;
        case "formations_completed":
          return (stats.formationsCompleted || 0) >= badge.condition_value;
        case "agent_uses":
          return (stats.agentUses || 0) >= badge.condition_value;
        case "feedbacks_sent":
          return (stats.feedbacksSent || 0) >= badge.condition_value;
        default:
          return false;
      }
    });

    for (const badge of badgesToCheck) {
      await unlockBadgeMutation.mutateAsync(badge.code);
    }
  };

  const unlockedBadgeIds = new Set(userBadges.map(ub => ub.badge_id));

  const badgesByCategory = allBadges.reduce((acc, badge) => {
    if (!acc[badge.categorie]) acc[badge.categorie] = [];
    acc[badge.categorie].push({
      ...badge,
      unlocked: unlockedBadgeIds.has(badge.id),
      dateObtention: userBadges.find(ub => ub.badge_id === badge.id)?.date_obtention,
    });
    return acc;
  }, {} as Record<string, (Badge & { unlocked: boolean; dateObtention?: string })[]>);

  return {
    allBadges,
    userBadges,
    badgesByCategory,
    unlockedCount: userBadges.length,
    totalCount: allBadges.length,
    isLoading: isLoadingBadges || isLoadingUserBadges,
    unlockBadge: unlockBadgeMutation.mutate,
    checkAndUnlockBadges,
  };
};
