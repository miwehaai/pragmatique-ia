import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  LivePreviewCard,
  ImageGenerationPreview,
  DocumentEditPreview,
  PreviewStatus,
} from "@/components/ui/live-preview-card";
import {
  Send,
  Paperclip,
  Bot,
  User,
  ImageIcon,
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  X,
  Eye,
  Palette,
  Sparkles,
} from "lucide-react";
import { useCopilotChat, CopilotMessage } from "@/hooks/useCopilotChat";
import { useVoiceToText } from "@/hooks/useVoiceToText";
import { cn } from "@/lib/utils";
import { Mic, MicOff } from "lucide-react";
import { logger } from "@/lib/logger";

interface CopilotChatInterfaceProps {
  clientId?: string;
  className?: string;
  onArtifactClick?: (artifactId: string) => void;
}

export function CopilotChatInterface({
  clientId,
  className,
  onArtifactClick,
}: CopilotChatInterfaceProps) {
  const [input, setInput] = useState("");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { messages, isLoading, pendingArtifacts, sendMessage } =
    useCopilotChat({
      clientId,
      onArtifactCreated: (artifact) => {
        logger.debug("New artifact created:", artifact);
      },
    });

  const { isListening, startListening, stopListening, transcript } = useVoiceToText();
  
  useEffect(() => {
    if (transcript) {
      setInput((prev) => prev + " " + transcript);
    }
  }, [transcript]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() && pendingFiles.length === 0) return;

    // Convert files to base64
    const attachments = await Promise.all(
      pendingFiles.map(async (file) => {
        const content = await fileToBase64(file);
        return {
          name: file.name,
          type: file.type,
          size: file.size,
          content,
        };
      })
    );

    await sendMessage(input, attachments);
    setInput("");
    setPendingFiles([]);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter((file) => {
      const isImage = file.type.startsWith("image/");
      const isPdf = file.type === "application/pdf";
      const maxSize = 20 * 1024 * 1024; // 20MB
      return (isImage || isPdf) && file.size <= maxSize;
    });
    setPendingFiles((prev) => [...prev, ...validFiles]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (index: number) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(",")[1]); // Remove data URL prefix
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const getArtifactIcon = (type: string) => {
    switch (type) {
      case "image_generated":
        return <ImageIcon className="w-4 h-4" />;
      case "image_analysis":
        return <Eye className="w-4 h-4" />;
      case "pdf_analysis":
        return <FileText className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ready_for_review":
        return (
          <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30">
            <Clock className="w-3 h-3 mr-1" />
            À valider
          </Badge>
        );
      case "approved":
        return (
          <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Approuvé
          </Badge>
        );
      case "rejected":
        return (
          <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/30">
            <XCircle className="w-3 h-3 mr-1" />
            Rejeté
          </Badge>
        );
      default:
        return null;
    }
  };

  const renderMessage = (message: CopilotMessage) => {
    const isUser = message.role === "user";
    const isAssistant = message.role === "assistant";

    return (
      <div
        key={message.id}
        className={cn(
          "flex gap-3 mb-4",
          isUser ? "flex-row-reverse" : "flex-row"
        )}
      >
        <Avatar className="w-8 h-8 shrink-0">
          <AvatarFallback className={isUser ? "bg-primary" : "bg-muted"}>
            {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
          </AvatarFallback>
        </Avatar>

        <div className={cn("flex flex-col max-w-[80%]", isUser ? "items-end" : "items-start")}>
          <div
            className={cn(
              "rounded-lg px-4 py-2",
              isUser
                ? "bg-primary text-primary-foreground"
                : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            )}
          >
            <p className="text-sm whitespace-pre-wrap">{message.content}</p>

            {/* User attachments preview */}
            {message.attachments && message.attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {message.attachments.map((att, idx) => (
                  <Badge key={idx} variant="secondary" className="text-xs">
                    {att.type.startsWith("image/") ? (
                      <ImageIcon className="w-3 h-3 mr-1" />
                    ) : (
                      <FileText className="w-3 h-3 mr-1" />
                    )}
                    {att.name}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Generated images display */}
          {isAssistant && message.images && message.images.length > 0 && (
            <div className="mt-3 space-y-2">
              {message.images.map((img, idx) => (
                <div key={idx} className="relative group">
                  <img
                    src={img.url}
                    alt={img.alt || "Image générée"}
                    className="rounded-lg max-w-xs shadow-md border border-border hover:shadow-lg transition-shadow cursor-pointer"
                    onClick={() => window.open(img.url, "_blank")}
                  />
                  <Badge 
                    variant="secondary" 
                    className="absolute top-2 left-2 bg-background/80 backdrop-blur-sm"
                  >
                    <Palette className="w-3 h-3 mr-1" />
                    Générée par IA
                  </Badge>
                </div>
              ))}
            </div>
          )}

          {/* Artifacts cards - Now using LivePreviewCard */}
          {isAssistant && message.artifacts && message.artifacts.length > 0 && (
            <div className="flex flex-col gap-2 mt-2 w-full max-w-sm">
              {message.artifacts.map((artifact) => {
                const getArtifactDetails = () => {
                  switch (artifact.type) {
                    case "image_generated":
                      return {
                        type: "image" as const,
                        description: "Image générée par l'IA",
                        status: "completed" as PreviewStatus,
                      };
                    case "image_analysis":
                      return {
                        type: "document" as const,
                        description: "Analyse d'image terminée",
                        status: "completed" as PreviewStatus,
                      };
                    case "pdf_analysis":
                      return {
                        type: "document" as const,
                        description: "Analyse de document PDF",
                        status: "completed" as PreviewStatus,
                      };
                    default:
                      return {
                        type: "file" as const,
                        description: "Artefact créé",
                        status: "completed" as PreviewStatus,
                      };
                  }
                };

                const details = getArtifactDetails();

                return (
                  <LivePreviewCard
                    key={artifact.id}
                    fileName={
                      artifact.type === "image_generated"
                        ? "generated-image.png"
                        : artifact.type === "pdf_analysis"
                        ? "analysis.pdf"
                        : "artifact"
                    }
                    description={details.description}
                    type={details.type}
                    status={details.status}
                    previewImage={artifact.previewUrl}
                    onAction={() => onArtifactClick?.(artifact.id)}
                    actionLabel="Voir détails"
                  />
                );
              })}
            </div>
          )}

          <span className="text-xs text-muted-foreground mt-1">
            {message.timestamp.toLocaleTimeString("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>
      </div>
    );
  };

  return (
    <Card className={cn("flex flex-col h-full", className)}>
      <CardHeader className="border-b py-3 px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">Copilote IA</CardTitle>
          </div>
          {pendingArtifacts.length > 0 && (
            <Badge variant="secondary">
              {pendingArtifacts.length} artefact(s) à valider
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
        {/* Messages */}
        <ScrollArea className="flex-1 p-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
              <Bot className="w-12 h-12 mb-4 opacity-50" />
              <p className="text-sm">
                Bonjour ! Je suis votre Copilote IA.
                <br />
                Je peux analyser des images, des PDF, ou générer du contenu.
              </p>
              <div className="flex flex-wrap gap-2 mt-4 justify-center">
                <Badge 
                  variant="outline" 
                  className="cursor-pointer hover:bg-primary/10 transition-colors"
                  onClick={() => setInput("Génère une image de ")}
                >
                  <Palette className="w-3 h-3 mr-1" />
                  Générer une image
                </Badge>
                <Badge 
                  variant="outline" 
                  className="cursor-pointer hover:bg-primary/10 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Eye className="w-3 h-3 mr-1" />
                  Analyser une image
                </Badge>
                <Badge 
                  variant="outline" 
                  className="cursor-pointer hover:bg-primary/10 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FileText className="w-3 h-3 mr-1" />
                  Analyser un PDF
                </Badge>
              </div>
              <p className="text-xs mt-4 text-muted-foreground/70">
                Tout artefact créé passera par validation avant publication.
              </p>
            </div>
          ) : (
            <>
              {messages.map(renderMessage)}
              {isLoading && (
                <div className="flex gap-3 mb-4">
                  <Avatar className="w-8 h-8">
                    <AvatarFallback className="bg-muted">
                      <Bot className="w-4 h-4" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="bg-muted rounded-lg px-4 py-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </ScrollArea>

        {/* Pending files */}
        {pendingFiles.length > 0 && (
          <div className="flex flex-wrap gap-2 px-4 py-2 border-t bg-muted/30">
            {pendingFiles.map((file, idx) => (
              <Badge key={idx} variant="secondary" className="pr-1">
                {file.type.startsWith("image/") ? (
                  <ImageIcon className="w-3 h-3 mr-1" />
                ) : (
                  <FileText className="w-3 h-3 mr-1" />
                )}
                {file.name.length > 20 ? file.name.slice(0, 17) + "..." : file.name}
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-4 h-4 ml-1"
                  onClick={() => removeFile(idx)}
                >
                  <X className="w-3 h-3" />
                </Button>
              </Badge>
            ))}
          </div>
        )}

        {/* Input */}
        <div className="p-4 border-t flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf"
            multiple
            className="hidden"
            onChange={handleFileSelect}
          />
          <Button
            variant="outline"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
          >
            <Paperclip className="w-4 h-4" />
          </Button>
          <Button
            variant={isListening ? "destructive" : "outline"}
            size="icon"
            onClick={isListening ? stopListening : startListening}
            disabled={isLoading}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </Button>
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Posez une question, joignez un fichier..."
            disabled={isLoading}
            className="flex-1"
          />
          <Button onClick={handleSend} disabled={isLoading || (!input.trim() && pendingFiles.length === 0)}>
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
