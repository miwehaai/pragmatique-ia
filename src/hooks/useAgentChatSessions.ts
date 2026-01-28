import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface ChatSessionMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  feedbackScore?: number;
  isCorrection?: boolean;
  correctedContent?: string;
}

export interface ChatSession {
  id: string;
  session_type: "training" | "monitoring";
  messages: ChatSessionMessage[];
  context_summary: string | null;
  started_at: string;
  last_activity_at: string;
  metadata: Record<string, any> | null;
}

interface UseAgentChatSessionsOptions {
  agentId?: string;
  deploymentId?: string;
  clientId?: string;
  sessionType: "training" | "monitoring";
  enabled?: boolean;
}

export function useAgentChatSessions(options: UseAgentChatSessionsOptions) {
  const { agentId, deploymentId, clientId, sessionType, enabled = true } = options;
  const queryClient = useQueryClient();

  // Fetch last 10 sessions
  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ["agent-chat-sessions", sessionType, agentId, deploymentId],
    queryFn: async () => {
      let query = supabase
        .from("agent_memory_sessions")
        .select("*")
        .eq("session_type", sessionType)
        .order("last_activity_at", { ascending: false })
        .limit(10);

      if (agentId) query = query.eq("agent_id", agentId);
      if (deploymentId) query = query.eq("deployment_id", deploymentId);
      if (clientId) query = query.eq("client_id", clientId);

      const { data, error } = await query;
      if (error) throw error;

      return (data || []).map((session) => ({
        ...session,
        messages: (Array.isArray(session.messages) ? session.messages : []) as unknown as ChatSessionMessage[],
      })) as ChatSession[];
    },
    enabled: enabled && !!(agentId || deploymentId),
  });

  // Create or update session with messages
  const saveSession = useMutation({
    mutationFn: async ({
      sessionId,
      messages,
      contextSummary,
      metadata,
    }: {
      sessionId?: string;
      messages: ChatSessionMessage[];
      contextSummary?: string;
      metadata?: Record<string, any>;
    }) => {
      const now = new Date().toISOString();

      if (sessionId) {
        // Update existing session
        const { error } = await supabase
          .from("agent_memory_sessions")
          .update({
            messages: messages as any,
            context_summary: contextSummary,
            last_activity_at: now,
            metadata,
          })
          .eq("id", sessionId);
        if (error) throw error;
        return sessionId;
      } else {
        // Create new session
        const { data, error } = await supabase
          .from("agent_memory_sessions")
          .insert({
            agent_id: agentId,
            deployment_id: deploymentId,
            client_id: clientId,
            session_type: sessionType,
            messages: messages as any,
            context_summary: contextSummary,
            metadata,
            started_at: now,
            last_activity_at: now,
            is_active: true,
          })
          .select("id")
          .single();
        if (error) throw error;
        return data.id;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["agent-chat-sessions", sessionType, agentId, deploymentId],
      });
    },
  });

  // Delete a session
  const deleteSession = useMutation({
    mutationFn: async (sessionId: string) => {
      const { error } = await supabase
        .from("agent_memory_sessions")
        .delete()
        .eq("id", sessionId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["agent-chat-sessions", sessionType, agentId, deploymentId],
      });
      toast.success("Session supprimée");
    },
  });

  return {
    sessions,
    isLoading,
    saveSession,
    deleteSession,
  };
}

// Helper to save a message correction as a learning
export async function saveMessageCorrectionAsLearning({
  originalMessage,
  correctedContent,
  agentId,
  deploymentId,
  clientId,
  isAdmin,
}: {
  originalMessage: ChatSessionMessage;
  correctedContent: string;
  agentId?: string;
  deploymentId?: string;
  clientId?: string;
  isAdmin: boolean;
}) {
  const { error } = await supabase.from("agent_learnings").insert({
    agent_id: agentId,
    deployment_id: deploymentId,
    client_id: clientId,
    learning_type: "user_correction",
    content: `Message original:\n${originalMessage.content}\n\nCorrection:\n${correctedContent}`,
    category: "correction",
    confidence_score: 0.95,
    is_active: true,
    context: {
      source: isAdmin ? "admin_correction" : "client_correction",
      visibility: isAdmin ? "admin_only" : "all",
      original_timestamp: originalMessage.timestamp,
      propagate_to_deployments: true,
    },
  });

  if (error) throw error;
  return true;
}
