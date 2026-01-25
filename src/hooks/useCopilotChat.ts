import { useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface CopilotMessage {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  timestamp: Date;
  toolName?: string;
  toolResult?: unknown;
  attachments?: Array<{ name: string; type: string; size: number; previewUrl?: string }>;
  artifacts?: Array<{ 
    id: string; 
    type: string; 
    previewUrl?: string;
    title?: string;
    analysis?: string;
  }>;
  images?: Array<{ url: string; alt?: string }>;
}

export interface CopilotArtifact {
  id: string;
  type: string;
  status: string;
  title?: string;
  previewUrl?: string;
  payload?: Record<string, unknown>;
}

interface UseCopilotChatOptions {
  clientId?: string;
  onArtifactCreated?: (artifact: CopilotArtifact) => void;
}

export function useCopilotChat(options: UseCopilotChatOptions = {}) {
  const { clientId, onArtifactCreated } = options;

  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [pendingArtifacts, setPendingArtifacts] = useState<CopilotArtifact[]>([]);
  const messageIdCounter = useRef(0);

  const generateMessageId = useCallback(() => {
    messageIdCounter.current += 1;
    return `msg-${Date.now()}-${messageIdCounter.current}`;
  }, []);

  const loadConversation = useCallback(async (convId: string) => {
    try {
      const { data: messagesData, error } = await supabase
        .from("copilot_messages")
        .select("*")
        .eq("conversation_id", convId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      const loadedMessages: CopilotMessage[] = (messagesData || []).map((m) => ({
        id: m.id,
        role: m.role as CopilotMessage["role"],
        content: m.content,
        timestamp: new Date(m.created_at),
        toolName: m.tool_name || undefined,
        toolResult: m.tool_result || undefined,
        attachments: m.attachments as CopilotMessage["attachments"],
      }));

      setMessages(loadedMessages);
      setConversationId(convId);
    } catch (error) {
      console.error("Failed to load conversation:", error);
      toast.error("Erreur lors du chargement de la conversation");
    }
  }, []);

  const sendMessage = useCallback(
    async (
      content: string,
      attachments?: Array<{ name: string; type: string; size: number; content: string }>
    ) => {
      if (!content.trim() && (!attachments || attachments.length === 0)) return;

      setIsLoading(true);

      // Add user message optimistically
      const userMessage: CopilotMessage = {
        id: generateMessageId(),
        role: "user",
        content: content.trim(),
        timestamp: new Date(),
        attachments: attachments?.map((a) => ({ name: a.name, type: a.type, size: a.size })),
      };
      setMessages((prev) => [...prev, userMessage]);

      try {
        const { data, error } = await supabase.functions.invoke("copilot-chat", {
          body: {
            conversationId,
            source: "app",
            text: content.trim(),
            attachments,
            clientId,
          },
        });

        if (error) throw error;

        // Update conversation ID
        if (data.conversationId && !conversationId) {
          setConversationId(data.conversationId);
        }

        // Add assistant message with images from artifacts
        const images = data.artifacts
          ?.filter((a: { type: string; previewUrl?: string }) => 
            a.type === "image_generated" && a.previewUrl
          )
          .map((a: { previewUrl: string }) => ({ url: a.previewUrl, alt: "Image générée" })) || [];

        const assistantMessage: CopilotMessage = {
          id: generateMessageId(),
          role: "assistant",
          content: data.reply || "Aucune réponse générée.",
          timestamp: new Date(),
          artifacts: data.artifacts,
          images,
        };
        setMessages((prev) => [...prev, assistantMessage]);

        // Handle created artifacts
        if (data.artifacts && data.artifacts.length > 0) {
          const newArtifacts: CopilotArtifact[] = data.artifacts.map((a: { id: string; type: string; previewUrl?: string }) => ({
            id: a.id,
            type: a.type,
            status: "ready_for_review",
            previewUrl: a.previewUrl,
          }));
          setPendingArtifacts((prev) => [...prev, ...newArtifacts]);
          newArtifacts.forEach((a) => onArtifactCreated?.(a));
        }

        return assistantMessage;
      } catch (error) {
        console.error("Chat error:", error);
        const errorMessage = error instanceof Error ? error.message : "Erreur de communication";
        toast.error(errorMessage);

        // Add error message
        setMessages((prev) => [
          ...prev,
          {
            id: generateMessageId(),
            role: "assistant",
            content: "Désolé, une erreur s'est produite. Veuillez réessayer.",
            timestamp: new Date(),
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [conversationId, clientId, generateMessageId, onArtifactCreated]
  );

  const clearConversation = useCallback(() => {
    setMessages([]);
    setConversationId(null);
    setPendingArtifacts([]);
  }, []);

  const removeArtifact = useCallback((artifactId: string) => {
    setPendingArtifacts((prev) => prev.filter((a) => a.id !== artifactId));
  }, []);

  return {
    messages,
    isLoading,
    conversationId,
    pendingArtifacts,
    sendMessage,
    loadConversation,
    clearConversation,
    removeArtifact,
  };
}
