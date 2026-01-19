import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { VoiceInputButton } from "@/components/ui/voice-input-button";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { useAgentChatPro, ChatMessage, ChatAttachment, FileRequest, Deliverable } from "@/hooks/useAgentChatPro";
import { useAgentOperationsStream } from "@/hooks/useAgentOperationsStream";
import { useElevenLabsSTT } from "@/hooks/useElevenLabsSTT";
import { LiveOperationsPanel } from "./LiveOperationsPanel";
import {
  Send,
  Loader2,
  Bot,
  User,
  Sparkles,
  Paperclip,
  X,
  Image as ImageIcon,
  FileText,
  Download,
  AlertCircle,
  CheckCircle2,
  Upload,
  Eye,
  Copy,
  FileImage,
  File,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

interface ProChatInterfaceProps {
  agentId?: string;
  crewId?: string;
  clientId?: string;
  systemPrompt?: string;
  context?: Record<string, any>;
  agentName?: string;
  agentCapabilities?: {
    modalities?: string[];
    canRequestFiles?: boolean;
    canGenerateImages?: boolean;
    deliverableTypes?: string[];
  };
  className?: string;
  onDeliverable?: (deliverable: Deliverable) => void;
}

export function ProChatInterface({
  agentId,
  crewId,
  clientId,
  systemPrompt,
  context,
  agentName = "Assistant IA",
  agentCapabilities,
  className,
  onDeliverable,
}: ProChatInterfaceProps) {
  const [input, setInput] = useState("");
  const [showFileUpload, setShowFileUpload] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const {
    messages,
    isLoading,
    pendingAttachments,
    pendingFileRequests,
    addAttachment,
    removeAttachment,
    sendMessage,
    clearMessages,
    fulfillFileRequest,
  } = useAgentChatPro({
    agentId,
    crewId,
    clientId,
    systemPrompt,
    context,
    onDeliverable,
    onFileRequest: (req) => {
      toast.info(`L'agent demande: ${req.description}`, {
        action: {
          label: "Ajouter",
          onClick: () => setShowFileUpload(true),
        },
      });
    },
  });

  const { isListening, isConnecting, toggleListening, resetTranscript } = useElevenLabsSTT({
    onResult: (text) => {
      setInput(prev => prev + (prev ? " " : "") + text);
    },
  });

  // Live operations streaming
  const {
    isStreaming,
    isExpanded,
    setIsExpanded,
    liveSteps,
    startStreaming,
    stopStreaming,
    addStep,
    clearSteps,
  } = useAgentOperationsStream({
    agentId,
    crewId,
    clientId,
    enabled: true,
  });

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = useCallback(async () => {
    if (!input.trim() && pendingAttachments.length === 0) return;
    
    const messageContent = input;
    setInput("");
    resetTranscript();
    
    // Start live streaming
    startStreaming("chat");
    addStep("thinking", "Analyse de la demande", messageContent.slice(0, 50) + (messageContent.length > 50 ? "..." : ""));
    
    try {
      await sendMessage(messageContent);
      stopStreaming(true);
    } catch (error) {
      stopStreaming(false);
    }
  }, [input, pendingAttachments, sendMessage, resetTranscript, startStreaming, stopStreaming, addStep]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileSelect = async (file: File) => {
    await addAttachment(file);
    setShowFileUpload(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copié dans le presse-papiers");
  };

  const renderAttachmentPreview = (attachment: ChatAttachment) => {
    const isImage = attachment.type.startsWith("image/");
    
    return (
      <div
        key={attachment.id}
        className="relative group flex items-center gap-2 p-2 bg-muted/50 rounded-lg border"
      >
        {isImage && attachment.preview ? (
          <img
            src={attachment.preview}
            alt={attachment.name}
            className="w-12 h-12 rounded object-cover"
          />
        ) : (
          <div className="w-12 h-12 rounded bg-primary/10 flex items-center justify-center">
            <FileText className="w-6 h-6 text-primary" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{attachment.name}</p>
          <p className="text-xs text-muted-foreground">
            {(attachment.size / 1024).toFixed(1)} Ko
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={() => removeAttachment(attachment.id)}
        >
          <X className="w-4 h-4" />
        </Button>
      </div>
    );
  };

  const renderFileRequest = (request: FileRequest, index: number) => (
    <Card key={index} className="border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800">
      <CardContent className="p-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center shrink-0">
            <Upload className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
              Fichier demandé
            </p>
            <p className="text-sm text-amber-700 dark:text-amber-300">
              {request.description}
            </p>
            <div className="flex gap-1 mt-1">
              {request.types.map((type, i) => (
                <Badge key={i} variant="outline" className="text-xs">
                  {type}
                </Badge>
              ))}
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setShowFileUpload(true);
              fulfillFileRequest(index);
            }}
          >
            <Paperclip className="w-4 h-4 mr-1" />
            Ajouter
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  const renderDeliverable = (deliverable: Deliverable, index: number) => (
    <Card key={index} className="border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800">
      <CardContent className="p-3">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />
            <Badge variant="outline" className="text-xs bg-green-100 dark:bg-green-900/30">
              {deliverable.type}
            </Badge>
            <span className="text-sm font-medium text-green-800 dark:text-green-200">
              {deliverable.title}
            </span>
          </div>
          <div className="flex gap-1">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    onClick={() => copyToClipboard(deliverable.content)}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Copier</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    onClick={() => {
                      const blob = new Blob([deliverable.content], { type: "text/plain" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `${deliverable.title}.txt`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Télécharger</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
        <div className="bg-white dark:bg-zinc-900 rounded p-2 text-sm whitespace-pre-wrap max-h-40 overflow-y-auto">
          {deliverable.content}
        </div>
      </CardContent>
    </Card>
  );

  const renderGeneratedImage = (imageUrl: string, index: number) => (
    <Card key={index} className="overflow-hidden">
      <img
        src={imageUrl}
        alt={`Image générée ${index + 1}`}
        className="w-full max-h-64 object-contain bg-zinc-100 dark:bg-zinc-800"
      />
      <CardContent className="p-2 flex justify-end gap-1">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            const a = document.createElement("a");
            a.href = imageUrl;
            a.download = `image-${Date.now()}.png`;
            a.click();
          }}
        >
          <Download className="w-4 h-4 mr-1" />
          Télécharger
        </Button>
      </CardContent>
    </Card>
  );

  const renderMessage = (message: ChatMessage) => {
    const isUser = message.role === "user";
    const isSystem = message.role === "system";

    return (
      <div
        key={message.id}
        className={cn(
          "flex gap-3 animate-in fade-in slide-in-from-bottom-2",
          isUser && "justify-end"
        )}
      >
        {!isUser && (
          <div
            className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
              isSystem
                ? "bg-blue-100 dark:bg-blue-900/30"
                : "bg-primary/10"
            )}
          >
            {isSystem ? (
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            ) : (
              <Bot className="w-4 h-4 text-primary" />
            )}
          </div>
        )}

        <div
          className={cn(
            "flex flex-col gap-2 max-w-[85%]",
            isUser && "items-end"
          )}
        >
          {/* Attachments */}
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {message.attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-lg text-sm"
                >
                  {att.type.startsWith("image/") ? (
                    <FileImage className="w-4 h-4 text-primary" />
                  ) : (
                    <File className="w-4 h-4 text-muted-foreground" />
                  )}
                  <span className="truncate max-w-[150px]">{att.name}</span>
                </div>
              ))}
            </div>
          )}

          {/* Message bubble */}
          <div
            className={cn(
              "rounded-lg px-4 py-2",
              isUser
                ? "bg-primary text-primary-foreground"
                : isSystem
                ? "bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800"
                : "bg-muted"
            )}
          >
            <p className="text-sm whitespace-pre-wrap">{message.content}</p>
            <p className="text-xs opacity-50 mt-1">
              {message.timestamp.toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>

          {/* Generated images */}
          {message.generatedImages && message.generatedImages.length > 0 && (
            <div className="space-y-2">
              {message.generatedImages.map((img, i) => renderGeneratedImage(img, i))}
            </div>
          )}

          {/* Deliverables */}
          {message.deliverables && message.deliverables.length > 0 && (
            <div className="space-y-2 w-full">
              {message.deliverables.map((del, i) => renderDeliverable(del, i))}
            </div>
          )}

          {/* File requests */}
          {message.fileRequests && message.fileRequests.length > 0 && (
            <div className="space-y-2 w-full">
              {message.fileRequests.map((req, i) => renderFileRequest(req, i))}
            </div>
          )}
        </div>

        {isUser && (
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
            <User className="w-4 h-4 text-primary-foreground" />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={cn("flex flex-col h-full", className)}>
      {/* Header with capabilities */}
      <div className="px-4 py-2 border-b bg-muted/30 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-primary" />
          <span className="font-medium">{agentName}</span>
          {agentCapabilities && (
            <div className="flex gap-1">
              {agentCapabilities.canGenerateImages && (
                <Badge variant="secondary" className="text-xs">
                  <ImageIcon className="w-3 h-3 mr-1" />
                  Images
                </Badge>
              )}
              {agentCapabilities.canRequestFiles && (
                <Badge variant="secondary" className="text-xs">
                  <FileText className="w-3 h-3 mr-1" />
                  Documents
                </Badge>
              )}
            </div>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={clearMessages}>
          <Trash2 className="w-4 h-4 mr-1" />
          Effacer
        </Button>
      </div>

      {/* Messages */}
      <ScrollArea ref={scrollRef} className="flex-1 px-4 py-4">
        <div className="space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground py-8">
              <Bot className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>Démarrez une conversation avec {agentName}</p>
              {agentCapabilities?.canRequestFiles && (
                <p className="text-sm mt-2">
                  Vous pouvez joindre des fichiers (images, PDF, documents)
                </p>
              )}
            </div>
          )}
          {messages.map(renderMessage)}
          
          {/* Live Operations Panel - ChatGPT style */}
          {(isLoading || isStreaming || liveSteps.length > 0) && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 max-w-[85%]">
                <LiveOperationsPanel
                  isStreaming={isStreaming || isLoading}
                  isExpanded={isExpanded}
                  onToggleExpand={() => setIsExpanded(!isExpanded)}
                  liveSteps={liveSteps}
                  currentLabel="Traitement en cours"
                />
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Pending file requests */}
      {pendingFileRequests.length > 0 && (
        <div className="px-4 py-2 space-y-2 border-t bg-amber-50/50 dark:bg-amber-950/10">
          {pendingFileRequests.map((req, i) => renderFileRequest(req, i))}
        </div>
      )}

      {/* File upload zone */}
      {showFileUpload && (
        <div className="px-4 py-3 border-t">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Ajouter un fichier</span>
            <Button variant="ghost" size="sm" onClick={() => setShowFileUpload(false)}>
              <X className="w-4 h-4" />
            </Button>
          </div>
          <FileDropzone
            onFileSelect={handleFileSelect}
            selectedFile={null}
            maxSizeMB={20}
            accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.txt,.csv"
          />
        </div>
      )}

      {/* Pending attachments */}
      {pendingAttachments.length > 0 && (
        <div className="px-4 py-2 border-t space-y-2">
          {pendingAttachments.map(renderAttachmentPreview)}
        </div>
      )}

      {/* Input area */}
      <div className="px-4 py-3 border-t bg-background">
        <div className="flex gap-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setShowFileUpload(!showFileUpload)}
                  disabled={isLoading}
                >
                  <Paperclip className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Joindre un fichier</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Écrivez votre message..."
            disabled={isLoading}
            className="flex-1"
          />

          <VoiceInputButton
            isListening={isListening}
            isSupported={true}
            isLoading={isConnecting}
            onToggle={toggleListening}
            disabled={isLoading}
          />

          <Button onClick={handleSend} disabled={isLoading || (!input.trim() && pendingAttachments.length === 0)}>
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
