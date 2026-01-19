import { useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  agentName?: string;
  attachments?: ChatAttachment[];
  fileRequests?: FileRequest[];
  generatedImages?: string[];
  deliverables?: Deliverable[];
}

export interface ChatAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  preview?: string;
  content?: string; // base64
}

export interface FileRequest {
  description: string;
  types: string[];
}

export interface Deliverable {
  type: string;
  title: string;
  content: string;
}

interface UseAgentChatProOptions {
  agentId?: string;
  crewId?: string;
  clientId?: string;
  systemPrompt?: string;
  context?: Record<string, any>;
  onMessage?: (message: ChatMessage) => void;
  onFileRequest?: (request: FileRequest) => void;
  onDeliverable?: (deliverable: Deliverable) => void;
}

export function useAgentChatPro(options: UseAgentChatProOptions = {}) {
  const { agentId, crewId, clientId, systemPrompt, context, onMessage, onFileRequest, onDeliverable } = options;
  
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([]);
  const [pendingFileRequests, setPendingFileRequests] = useState<FileRequest[]>([]);
  const messageIdCounter = useRef(0);

  const generateMessageId = useCallback(() => {
    messageIdCounter.current += 1;
    return `msg-${Date.now()}-${messageIdCounter.current}`;
  }, []);

  const addMessage = useCallback((message: Omit<ChatMessage, "id" | "timestamp">) => {
    const newMessage: ChatMessage = {
      ...message,
      id: generateMessageId(),
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, newMessage]);
    onMessage?.(newMessage);
    return newMessage;
  }, [generateMessageId, onMessage]);

  const addAttachment = useCallback(async (file: File): Promise<ChatAttachment | null> => {
    try {
      const maxSize = 20 * 1024 * 1024; // 20MB
      if (file.size > maxSize) {
        toast.error("Fichier trop volumineux (max 20 Mo)");
        return null;
      }

      const allowedTypes = [
        "image/jpeg", "image/png", "image/webp",
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "text/plain", "text/csv"
      ];

      if (!allowedTypes.includes(file.type)) {
        toast.error("Type de fichier non supporté");
        return null;
      }

      // Read file as base64
      const content = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          const base64 = result.split(",")[1]; // Remove data URL prefix
          resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      // Create preview for images
      let preview: string | undefined;
      if (file.type.startsWith("image/")) {
        preview = URL.createObjectURL(file);
      }

      const attachment: ChatAttachment = {
        id: `attach-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: file.name,
        type: file.type,
        size: file.size,
        preview,
        content,
      };

      setPendingAttachments(prev => [...prev, attachment]);
      return attachment;
    } catch (error) {
      console.error("Error adding attachment:", error);
      toast.error("Erreur lors de l'ajout du fichier");
      return null;
    }
  }, []);

  const removeAttachment = useCallback((attachmentId: string) => {
    setPendingAttachments(prev => {
      const attachment = prev.find(a => a.id === attachmentId);
      if (attachment?.preview) {
        URL.revokeObjectURL(attachment.preview);
      }
      return prev.filter(a => a.id !== attachmentId);
    });
  }, []);

  const clearAttachments = useCallback(() => {
    pendingAttachments.forEach(a => {
      if (a.preview) URL.revokeObjectURL(a.preview);
    });
    setPendingAttachments([]);
  }, [pendingAttachments]);

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() && pendingAttachments.length === 0) return;

    setIsLoading(true);

    // Add user message
    const userMessage = addMessage({
      role: "user",
      content: content.trim(),
      attachments: pendingAttachments.length > 0 ? [...pendingAttachments] : undefined,
    });

    // Build attachments for API
    const attachmentsPayload = pendingAttachments.map(a => ({
      name: a.name,
      content: a.content || "",
      mime_type: a.type,
    }));

    // Clear pending attachments
    clearAttachments();

    try {
      const { data, error } = await supabase.functions.invoke("agent-chat-pro", {
        body: {
          prompt: content.trim(),
          systemPrompt,
          agentId,
          crewId,
          clientId,
          history: messages.filter(m => m.role !== "system").map(m => ({
            role: m.role,
            content: m.content,
          })),
          attachments: attachmentsPayload,
          context,
          mode: "chat",
        },
      });

      if (error) throw error;

      // Add assistant message
      const assistantMessage = addMessage({
        role: "assistant",
        content: data.reply || "Aucune réponse générée.",
        fileRequests: data.fileRequests,
        generatedImages: data.generatedImages,
        deliverables: data.deliverables,
      });

      // Handle file requests
      if (data.fileRequests && data.fileRequests.length > 0) {
        setPendingFileRequests(data.fileRequests);
        data.fileRequests.forEach((req: FileRequest) => onFileRequest?.(req));
      }

      // Handle deliverables
      if (data.deliverables && data.deliverables.length > 0) {
        data.deliverables.forEach((del: Deliverable) => onDeliverable?.(del));
      }

      return assistantMessage;
    } catch (error) {
      console.error("Chat error:", error);
      
      const errorMessage = error instanceof Error ? error.message : "Erreur de communication";
      toast.error(errorMessage);
      
      addMessage({
        role: "assistant",
        content: "Désolé, une erreur s'est produite. Veuillez réessayer.",
      });
    } finally {
      setIsLoading(false);
    }
  }, [
    pendingAttachments, 
    messages, 
    addMessage, 
    clearAttachments, 
    systemPrompt, 
    agentId, 
    crewId, 
    clientId, 
    context, 
    onFileRequest, 
    onDeliverable
  ]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setPendingFileRequests([]);
    clearAttachments();
  }, [clearAttachments]);

  const fulfillFileRequest = useCallback((requestIndex: number) => {
    setPendingFileRequests(prev => prev.filter((_, i) => i !== requestIndex));
  }, []);

  return {
    messages,
    isLoading,
    pendingAttachments,
    pendingFileRequests,
    addMessage,
    addAttachment,
    removeAttachment,
    sendMessage,
    clearMessages,
    fulfillFileRequest,
  };
}
