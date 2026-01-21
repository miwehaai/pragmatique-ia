import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface Artifact {
  id: string;
  conversation_id: string | null;
  message_id: string | null;
  created_by: string | null;
  client_id: string | null;
  artifact_type: string;
  status: string;
  title: string | null;
  description: string | null;
  input_bucket: string | null;
  input_path: string | null;
  output_bucket: string | null;
  output_path: string | null;
  preview_url: string | null;
  thumbnail_url: string | null;
  payload: Record<string, unknown> | null;
  prompt: string | null;
  negative_prompt: string | null;
  generation_params: Record<string, unknown> | null;
  generation_time_ms: number | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_decision: string | null;
  review_comment: string | null;
  revision_count: number;
  created_at: string;
  updated_at: string;
  copilot_conversations?: {
    title: string | null;
    source: string;
    external_id: string | null;
  } | null;
}

type ArtifactStatus = "processing" | "ready_for_review" | "approved" | "rejected" | "published" | "failed";

interface UseArtifactReviewOptions {
  status?: ArtifactStatus;
  autoRefresh?: boolean;
  refreshInterval?: number;
}

export function useArtifactReview(options: UseArtifactReviewOptions = {}) {
  const {
    status = "ready_for_review",
    autoRefresh = true,
    refreshInterval = 30000,
  } = options;

  const queryClient = useQueryClient();
  const [selectedArtifact, setSelectedArtifact] = useState<Artifact | null>(null);

  // Fetch artifacts
  const {
    data: artifacts,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["artifacts", status],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("artifact-review", {
        method: "GET",
        body: null,
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (error) throw error;
      return data.artifacts as Artifact[];
    },
    refetchInterval: autoRefresh ? refreshInterval : false,
  });

  // Approve mutation
  const approveMutation = useMutation({
    mutationFn: async ({ artifactId, comment }: { artifactId: string; comment?: string }) => {
      const { data, error } = await supabase.functions.invoke("artifact-review/review", {
        body: {
          artifactId,
          decision: "approved",
          comment,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Artefact approuvé");
      queryClient.invalidateQueries({ queryKey: ["artifacts"] });
      setSelectedArtifact(null);
    },
    onError: (error) => {
      toast.error(`Erreur: ${error.message}`);
    },
  });

  // Reject mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ artifactId, comment }: { artifactId: string; comment: string }) => {
      const { data, error } = await supabase.functions.invoke("artifact-review/review", {
        body: {
          artifactId,
          decision: "rejected",
          comment,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Artefact rejeté");
      queryClient.invalidateQueries({ queryKey: ["artifacts"] });
      setSelectedArtifact(null);
    },
    onError: (error) => {
      toast.error(`Erreur: ${error.message}`);
    },
  });

  // Request revision mutation
  const requestRevisionMutation = useMutation({
    mutationFn: async ({ artifactId, comment }: { artifactId: string; comment: string }) => {
      const { data, error } = await supabase.functions.invoke("artifact-review/review", {
        body: {
          artifactId,
          decision: "revision_requested",
          comment,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Révision demandée");
      queryClient.invalidateQueries({ queryKey: ["artifacts"] });
      setSelectedArtifact(null);
    },
    onError: (error) => {
      toast.error(`Erreur: ${error.message}`);
    },
  });

  // Publish mutation
  const publishMutation = useMutation({
    mutationFn: async (artifactId: string) => {
      const { data, error } = await supabase.functions.invoke("artifact-review/publish", {
        body: { artifactId },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Artefact publié");
      queryClient.invalidateQueries({ queryKey: ["artifacts"] });
    },
    onError: (error) => {
      toast.error(`Erreur: ${error.message}`);
    },
  });

  // Helper functions
  const approve = useCallback(
    (artifactId: string, comment?: string) => {
      approveMutation.mutate({ artifactId, comment });
    },
    [approveMutation]
  );

  const reject = useCallback(
    (artifactId: string, comment: string) => {
      rejectMutation.mutate({ artifactId, comment });
    },
    [rejectMutation]
  );

  const requestRevision = useCallback(
    (artifactId: string, comment: string) => {
      requestRevisionMutation.mutate({ artifactId, comment });
    },
    [requestRevisionMutation]
  );

  const publish = useCallback(
    (artifactId: string) => {
      publishMutation.mutate(artifactId);
    },
    [publishMutation]
  );

  // Stats
  const stats = {
    total: artifacts?.length || 0,
    pending: artifacts?.filter((a) => a.status === "ready_for_review").length || 0,
    approved: artifacts?.filter((a) => a.status === "approved").length || 0,
    rejected: artifacts?.filter((a) => a.status === "rejected").length || 0,
    published: artifacts?.filter((a) => a.status === "published").length || 0,
  };

  return {
    artifacts: artifacts || [],
    isLoading,
    error,
    refetch,
    selectedArtifact,
    setSelectedArtifact,
    approve,
    reject,
    requestRevision,
    publish,
    stats,
    isApproving: approveMutation.isPending,
    isRejecting: rejectMutation.isPending,
    isRequestingRevision: requestRevisionMutation.isPending,
    isPublishing: publishMutation.isPending,
  };
}
