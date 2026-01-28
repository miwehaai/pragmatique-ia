import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { VoiceInputButton } from "@/components/ui/voice-input-button";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  User,
  Send,
  Loader2,
  Server,
  Zap,
  CheckCircle2,
  LucideIcon,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ReactNode, RefObject } from "react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface AIDesignerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  icon: LucideIcon;
  messages: Message[];
  input: string;
  onInputChange: (value: string) => void;
  onSend: () => void;
  isLoading: boolean;
  serverStarting: boolean;
  startupProgress: number;
  startupMessage: string;
  onCancelStartup: () => void;
  scrollRef: RefObject<HTMLDivElement>;
  // Voice
  isListening?: boolean;
  isVoiceSupported?: boolean;
  isConnecting?: boolean;
  onToggleVoice?: () => void;
  // Quick prompts
  quickPrompts?: string[];
  // Status badges
  completionPercent?: number;
  isReady?: boolean;
  step?: number;
  totalSteps?: number;
  // Mode toggle
  showManualMode?: boolean;
  onToggleManualMode?: () => void;
  isManualMode?: boolean;
  // Right panel
  rightPanel?: ReactNode;
  rightPanelTitle?: string;
  rightPanelIcon?: LucideIcon;
  // Footer
  footerActions?: ReactNode;
  // Placeholder
  placeholder?: string;
}

export function AIDesignerDialog({
  open,
  onOpenChange,
  title,
  icon: Icon,
  messages,
  input,
  onInputChange,
  onSend,
  isLoading,
  serverStarting,
  startupProgress,
  startupMessage,
  onCancelStartup,
  scrollRef,
  isListening,
  isVoiceSupported,
  isConnecting,
  onToggleVoice,
  quickPrompts,
  completionPercent,
  isReady,
  step,
  totalSteps,
  showManualMode,
  onToggleManualMode,
  isManualMode,
  rightPanel,
  rightPanelTitle,
  rightPanelIcon: RightIcon,
  footerActions,
  placeholder = "Décrivez ce que vous souhaitez créer...",
}: AIDesignerDialogProps) {
  const showRightPanel = rightPanel || isManualMode;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl h-[85vh] flex flex-col p-0">
        {/* Header */}
        <DialogHeader className="px-6 py-4 border-b shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Icon className="w-5 h-5 text-primary" />
              </div>
              <span>{title}</span>
            </DialogTitle>
            <div className="flex items-center gap-2">
              {completionPercent !== undefined && !isReady && (
                <Badge variant="secondary" className="gap-1">
                  <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  {completionPercent}% complété
                </Badge>
              )}
              {step !== undefined && totalSteps !== undefined && !isReady && (
                <Badge variant="secondary">
                  Étape {step}/{totalSteps}
                </Badge>
              )}
              {isReady && (
                <Badge className="bg-green-600 gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Prêt
                </Badge>
              )}
            </div>
          </div>
        </DialogHeader>

        {/* Content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Chat Section */}
          <div
            className={cn(
              "flex flex-col transition-all duration-300",
              showRightPanel ? "w-1/2 border-r" : "w-full"
            )}
          >
            {/* Quick prompts & Mode toggle */}
            {quickPrompts && messages.length <= 1 && (
              <div className="px-4 py-3 border-b bg-muted/30">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-muted-foreground font-medium">Suggestions rapides</p>
                  {showManualMode && onToggleManualMode && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={onToggleManualMode}
                      className="text-xs h-7"
                    >
                      {isManualMode ? "Mode IA" : "Mode manuel"}
                    </Button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {quickPrompts.map((prompt, i) => (
                    <Badge
                      key={i}
                      variant="outline"
                      className="cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors text-xs py-1"
                      onClick={() => onInputChange(prompt)}
                    >
                      {prompt}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Messages */}
            <ScrollArea ref={scrollRef} className="flex-1 px-4 py-4">
              <div className="space-y-4">
                <AnimatePresence initial={false}>
                  {messages.map((msg, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={cn("flex gap-3", msg.role === "user" && "justify-end")}
                    >
                      {msg.role === "assistant" && (
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <Bot className="w-4 h-4 text-primary" />
                        </div>
                      )}
                      <div
                        className={cn(
                          "rounded-xl px-4 py-2.5 max-w-[85%]",
                          msg.role === "user"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted"
                        )}
                      >
                        <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                      </div>
                      {msg.role === "user" && (
                        <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center shrink-0">
                          <User className="w-4 h-4" />
                        </div>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>

                {isLoading && !serverStarting && (
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <Bot className="w-4 h-4 text-primary" />
                    </div>
                    <div className="bg-muted rounded-xl px-4 py-3">
                      <div className="flex gap-1">
                        <span className="w-2 h-2 bg-primary/50 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                        <span className="w-2 h-2 bg-primary/50 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                        <span className="w-2 h-2 bg-primary/50 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                      </div>
                    </div>
                  </div>
                )}

                {/* Server Starting Progress */}
                {serverStarting && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex gap-3"
                  >
                    <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center shrink-0">
                      <Server className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div className="flex-1 max-w-md bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400 animate-pulse" />
                        <span className="text-sm font-medium text-amber-700 dark:text-amber-300">
                          Démarrage du serveur IA
                        </span>
                      </div>
                      <p className="text-xs text-amber-600 dark:text-amber-400 mb-3">
                        {startupMessage || "Le serveur démarre, veuillez patienter..."}
                      </p>
                      <Progress value={startupProgress} className="h-2 mb-2" />
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">
                          {Math.round(startupProgress)}%
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={onCancelStartup}
                          className="h-6 text-xs text-amber-700 dark:text-amber-300"
                        >
                          Annuler
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </ScrollArea>

            {/* Input */}
            <div className="p-4 border-t bg-background">
              <div className="flex gap-2">
                {isVoiceSupported && onToggleVoice && (
                  <VoiceInputButton
                    isListening={isListening || false}
                    isSupported={isVoiceSupported}
                    isLoading={isConnecting || false}
                    onToggle={onToggleVoice}
                    disabled={isLoading || serverStarting}
                  />
                )}
                <Input
                  value={input}
                  onChange={(e) => onInputChange(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      onSend();
                    }
                  }}
                  placeholder={
                    isListening
                      ? "🎤 Parlez maintenant..."
                      : serverStarting
                      ? "Serveur en cours de démarrage..."
                      : placeholder
                  }
                  disabled={isLoading || serverStarting}
                  className={cn("flex-1", isListening && "border-red-500 ring-1 ring-red-500")}
                />
                <Button
                  onClick={onSend}
                  disabled={isLoading || serverStarting || !input.trim()}
                  className="shrink-0"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
              </div>
              {isListening && (
                <p className="text-xs text-red-500 mt-2 animate-pulse">
                  🎤 Écoute en cours... Cliquez sur le micro pour arrêter
                </p>
              )}
            </div>
          </div>

          {/* Right Panel */}
          {showRightPanel && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="w-1/2 flex flex-col overflow-hidden"
            >
              {rightPanelTitle && (
                <div className="px-4 py-3 border-b bg-muted/30 flex items-center gap-2">
                  {RightIcon && <RightIcon className="w-4 h-4 text-primary" />}
                  <span className="text-sm font-medium">{rightPanelTitle}</span>
                </div>
              )}
              <ScrollArea className="flex-1">{rightPanel}</ScrollArea>
            </motion.div>
          )}
        </div>

        {/* Footer */}
        {footerActions && (
          <div className="px-6 py-4 border-t bg-muted/30 flex items-center justify-between shrink-0">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              <X className="w-4 h-4 mr-2" />
              Fermer
            </Button>
            <div className="flex items-center gap-2">{footerActions}</div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
