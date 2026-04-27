import { useState, useRef, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { VoiceInputButton } from "@/components/ui/voice-input-button";
import { useElevenLabsSTT } from "@/hooks/useElevenLabsSTT";
import {
  Users,
  Send,
  Loader2,
  User,
  Bot,
  Sparkles,
  Server,
  Zap,
  Play,
  CheckCircle2,
  ListChecks,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Message {
  role: "user" | "assistant" | "system";
  content: string;
  agentName?: string;
  timestamp?: Date;
}

interface CrewAgent {
  id: string;
  agent_id: string;
  ordre: number;
  agents_ia?: {
    nom_agent: string;
    prenom: string | null;
    role_crewai: string | null;
    goal_crewai: string | null;
    backstory_crewai: string | null;
    instructions: string | null;
  };
}

interface Crew {
  id: string;
  nom_crew: string;
  description: string | null;
  process: "sequential" | "hierarchical" | null;
  use_memory: boolean | null;
}

interface ClientTeamChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crew: Crew | null;
  clientId: string;
}

const MAX_RETRY_TIME = 5 * 60 * 1000;
const RETRY_INTERVAL = 10 * 1000;

export function ClientTeamChatDialog({
  open,
  onOpenChange,
  crew,
  clientId,
}: ClientTeamChatDialogProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [serverStarting, setServerStarting] = useState(false);
  const [startupProgress, setStartupProgress] = useState(0);
  const [startupMessage, setStartupMessage] = useState("");
  const [agents, setAgents] = useState<CrewAgent[]>([]);
  const [executionStatus, setExecutionStatus] = useState<"idle" | "running" | "completed" | "failed">("idle");

  const scrollRef = useRef<HTMLDivElement>(null);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startTimeRef = useRef<number>(0);

  // Voice to text hook
  const { isListening, isSupported, isConnecting, toggleListening, resetTranscript } = useElevenLabsSTT({
    onResult: (text) => {
      setInput(prev => prev + (prev ? ' ' : '') + text);
    }
  });

  // Load crew agents
  useEffect(() => {
    const loadCrewData = async () => {
      if (!crew?.id) return;

      const { data } = await supabase
        .from("crew_agents")
        .select("*, agents_ia(nom_agent, prenom, role_crewai, goal_crewai, backstory_crewai, instructions)")
        .eq("crew_id", crew.id)
        .order("ordre");

      if (data) setAgents(data);
    };

    if (open && crew) {
      loadCrewData();
      setMessages([{
        role: "system",
        content: `🤖 Bienvenue dans le chat de votre équipe **${crew.nom_crew}**!\n\n${crew.description || ""}\n\nPosez vos questions ou demandez l'exécution de tâches.`,
        timestamp: new Date(),
      }]);
    }
  }, [open, crew]);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Progress update
  useEffect(() => {
    if (!serverStarting) {
      setStartupProgress(0);
      return;
    }

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const progress = Math.min((elapsed / MAX_RETRY_TIME) * 100, 95);
      setStartupProgress(progress);
    }, 1000);

    return () => clearInterval(interval);
  }, [serverStarting]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, []);

  const buildSystemPrompt = useCallback(() => {
    if (!crew) return "";

    const agentsList = agents.map(a =>
      `- ${a.agents_ia?.prenom || ""} ${a.agents_ia?.nom_agent}: ${a.agents_ia?.role_crewai || "Agent"}\n  ${a.agents_ia?.goal_crewai || ""}`
    ).join("\n\n") || "Aucun agent";

    return `Tu représentes l'équipe "${crew.nom_crew}".

**Description:** ${crew.description || "Non défini"}
**Mode:** ${crew.process === "sequential" ? "Séquentiel" : "Hiérarchique"}

**Agents de l'équipe:**
${agentsList}

Réponds de manière professionnelle et utile. Indique quel agent répond si pertinent.`;
  }, [crew, agents]);

  const sendMessage = async (isRetry: boolean = false, originalMessage?: string) => {
    const userMessage = originalMessage || input.trim();
    if (!userMessage || isLoading || !crew) return;

    if (!isRetry) {
      setInput("");
      resetTranscript();
      setMessages(prev => [...prev, {
        role: "user",
        content: userMessage,
        timestamp: new Date(),
      }]);
      setIsLoading(true);
      startTimeRef.current = Date.now();
    }

    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sandbox-test`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          prompt: userMessage,
          systemPrompt: buildSystemPrompt(),
          agentName: crew.nom_crew,
          history: messages.filter(m => m.role !== "system").map(m => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await response.json();

      if (data.serverStarting) {
        const elapsed = Date.now() - startTimeRef.current;

        if (elapsed >= MAX_RETRY_TIME) {
          setServerStarting(false);
          setIsLoading(false);
          toast.error("Le serveur IA n'a pas pu démarrer");
          return;
        }

        setServerStarting(true);
        setStartupMessage(data.message || "Démarrage du serveur IA...");

        retryTimeoutRef.current = setTimeout(() => {
          sendMessage(true, userMessage);
        }, RETRY_INTERVAL);
        return;
      }

      setServerStarting(false);
      setIsLoading(false);

      if (!response.ok) {
        throw new Error(data.error || "Erreur lors de l'appel IA");
      }

      if (data.reply) {
        setMessages(prev => [...prev, {
          role: "assistant",
          content: data.reply,
          agentName: crew.nom_crew,
          timestamp: new Date(),
        }]);

        // Log the operation
        await supabase.from("agent_operations").insert({
          client_id: clientId,
          operation_type: "crew_chat",
          status: "completed",
          input_data: { message: userMessage },
          output_data: { reply: data.reply.slice(0, 500) },
          started_at: new Date(startTimeRef.current).toISOString(),
          completed_at: new Date().toISOString(),
          duration_ms: Date.now() - startTimeRef.current,
        });
      }
    } catch (error) {
      console.error("Chat error:", error);
      setServerStarting(false);
      setIsLoading(false);
      toast.error(error instanceof Error ? error.message : "Erreur de communication");
    }
  };

  const cancelStartup = () => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
    }
    setServerStarting(false);
    setIsLoading(false);
    setStartupProgress(0);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = () => {
    setMessages([{
      role: "system",
      content: `🤖 Conversation réinitialisée. L'équipe **${crew?.nom_crew}** est prête!`,
      timestamp: new Date(),
    }]);
  };

  if (!crew) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl h-[80vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            {crew.nom_crew}
            <Badge variant="outline" className="ml-2">
              {crew.process === "sequential" ? "Séquentiel" : "Hiérarchique"}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-1 overflow-hidden">
          {/* Chat Section */}
          <div className="flex-1 flex flex-col">
            {/* Toolbar */}
            <div className="px-4 py-2 border-b bg-muted/30 flex justify-end">
              <Button variant="ghost" size="sm" onClick={clearChat}>
                <RefreshCw className="w-4 h-4 mr-1" />
                Réinitialiser
              </Button>
            </div>

            {/* Messages */}
            <ScrollArea ref={scrollRef} className="flex-1 px-4 py-4">
              <div className="space-y-4">
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex gap-3",
                      msg.role === "user" && "justify-end"
                    )}
                  >
                    {msg.role === "assistant" && (
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Bot className="w-4 h-4 text-primary" />
                      </div>
                    )}
                    {msg.role === "system" && (
                      <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                        <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      </div>
                    )}
                    <div
                      className={cn(
                        "rounded-lg px-4 py-2 max-w-[80%]",
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : msg.role === "system"
                          ? "bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800"
                          : "bg-muted"
                      )}
                    >
                      {msg.agentName && msg.role === "assistant" && (
                        <p className="text-xs font-medium text-primary mb-1">{msg.agentName}</p>
                      )}
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                    </div>
                    {msg.role === "user" && (
                      <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                ))}

                {isLoading && !serverStarting && (
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <Bot className="w-4 h-4 text-primary" />
                    </div>
                    <div className="bg-muted rounded-lg px-4 py-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                  </div>
                )}

                {serverStarting && (
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center flex-shrink-0">
                      <Server className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3 flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Zap className="w-4 h-4 text-amber-600 animate-pulse" />
                        <span className="text-sm font-medium text-amber-700 dark:text-amber-300">
                          Démarrage du serveur IA
                        </span>
                      </div>
                      <Progress value={startupProgress} className="h-2 mb-2" />
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">
                          {Math.round(startupProgress)}%
                        </span>
                        <Button variant="ghost" size="sm" onClick={cancelStartup} className="h-6 text-xs">
                          Annuler
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Input */}
            <div className="p-4 border-t">
              <div className="flex gap-2">
                <VoiceInputButton
                  isListening={isListening}
                  isSupported={isSupported}
                  isLoading={isConnecting}
                  onToggle={toggleListening}
                  disabled={isLoading || serverStarting}
                />
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder={isListening ? "🎤 Parlez..." : "Posez une question..."}
                  disabled={isLoading || serverStarting}
                  className={cn("flex-1", isListening && "border-red-500")}
                />
                <Button onClick={() => sendMessage()} disabled={isLoading || serverStarting || !input.trim()}>
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>

          {/* Agents Sidebar */}
          <div className="w-64 border-l bg-muted/30 flex flex-col overflow-hidden">
            <div className="p-4 border-b">
              <h3 className="font-medium text-sm flex items-center gap-2">
                <Bot className="w-4 h-4 text-primary" />
                Agents ({agents.length})
              </h3>
            </div>
            <ScrollArea className="flex-1 p-3">
              <div className="space-y-2">
                {agents.map((agent, i) => (
                  <Card key={agent.id} className="bg-background">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                          {i + 1}
                        </div>
                        <div>
                          <p className="text-sm font-medium">
                            {agent.agents_ia?.prenom} {agent.agents_ia?.nom_agent}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {agent.agents_ia?.role_crewai || "Agent"}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
