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
import { LivePreviewCard, PreviewStatus } from "@/components/ui/live-preview-card";
import {
  Users,
  Send,
  Loader2,
  User,
  Bot,
  Sparkles,
  Server,
  Zap,
  Clock,
  Play,
  CheckCircle2,
  ListChecks,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Live execution step tracking
interface ExecutionStep {
  id: string;
  type: "thinking" | "processing" | "generating" | "completed" | "error";
  label: string;
  description: string;
  progress?: number;
  fileName?: string;
  startedAt: Date;
}

interface Message {
  role: "user" | "assistant" | "system";
  content: string;
  agentName?: string;
  timestamp?: Date;
}

interface TeamMember {
  id: string;
  agent_id: string;
  ordre: number;
  agents?: {
    nom: string;
    prenom: string | null;
    role_crewai: string | null;
    goal_crewai: string | null;
    backstory_crewai: string | null;
    instructions: string | null;
  };
}

interface Task {
  id: string;
  nom: string;
  description: string;
  expected_output: string | null;
  agent_id: string | null;
  human_input: boolean;
  ordre: number;
  agents?: { nom: string };
}

interface Crew {
  id: string;
  nom: string;
  description: string | null;
  objectif: string | null;
  process: "sequential" | "hierarchical";
  is_verbose: boolean;
  use_memory: boolean;
}

interface TeamChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crew: Crew | null;
  isAdmin?: boolean;
}

const MAX_RETRY_TIME = 5 * 60 * 1000;
const RETRY_INTERVAL = 10 * 1000;

export function TeamChatDialog({
  open,
  onOpenChange,
  crew,
  isAdmin = true,
}: TeamChatDialogProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [serverStarting, setServerStarting] = useState(false);
  const [startupProgress, setStartupProgress] = useState(0);
  const [startupMessage, setStartupMessage] = useState("");
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [executionMode, setExecutionMode] = useState<"chat" | "execute">("chat");
  const [executionStatus, setExecutionStatus] = useState<"idle" | "running" | "completed" | "failed">("idle");
  const [currentStep, setCurrentStep] = useState<ExecutionStep | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);

  // Voice to text hook
  const { isListening, isSupported, isConnecting, toggleListening, resetTranscript } = useElevenLabsSTT({
    onResult: (text) => {
      setInput(prev => prev + (prev ? ' ' : '') + text);
    }
  });

  // Load team members and tasks
  useEffect(() => {
    const loadTeamData = async () => {
      if (!crew?.id) return;

      const [membersRes, tasksRes] = await Promise.all([
        supabase
          .from("crew_members")
          .select("*, agents(nom, prenom, role_crewai, goal_crewai, backstory_crewai, instructions)")
          .eq("crew_id", crew.id)
          .order("ordre"),
        supabase
          .from("tasks")
          .select("*, agents(nom)")
          .eq("crew_id", crew.id)
          .order("ordre"),
      ]);

      if (membersRes.data) setMembers(membersRes.data);
      if (tasksRes.data) setTasks(tasksRes.data);
    };

    if (open && crew) {
      loadTeamData();
      // Set initial welcome message
      setMessages([{
        role: "system",
        content: `🤖 Bienvenue dans le chat de l'équipe **${crew.nom}**!\n\n**Objectif:** ${crew.objectif || "Non défini"}\n**Mode:** ${crew.process === "sequential" ? "Séquentiel" : "Hiérarchique"}\n\nVous pouvez:\n- **Dialoguer** avec l'équipe pour obtenir des réponses\n- **Exécuter des tâches** pour lancer le workflow complet\n\nQue puis-je faire pour vous ?`,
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

  // Progress update for server startup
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

    const membersList = members.map(m =>
      `- ${m.agents?.prenom || ""} ${m.agents?.nom}: ${m.agents?.role_crewai || "Agent"}\n  Objectif: ${m.agents?.goal_crewai || "Non défini"}\n  ${m.agents?.backstory_crewai ? `Backstory: ${m.agents.backstory_crewai.slice(0, 200)}...` : ""}`
    ).join("\n\n") || "Aucun membre";

    const tasksList = tasks.map((t, i) =>
      `${i + 1}. **${t.nom}**: ${t.description} ${t.agents?.nom ? `(Assigné à: ${t.agents.nom})` : ""}`
    ).join("\n") || "Aucune tâche";

    return `Tu simules l'équipe "${crew.nom}" composée de plusieurs agents IA travaillant ensemble.

**Objectif de l'équipe:** ${crew.objectif || "Non défini"}
**Description:** ${crew.description || "Non défini"}
**Mode de fonctionnement:** ${crew.process === "sequential" ? "Séquentiel (les agents travaillent l'un après l'autre)" : "Hiérarchique (un manager coordonne les agents)"}
${crew.use_memory ? "L'équipe utilise une mémoire partagée entre les sessions." : ""}

**Membres de l'équipe:**
${membersList}

**Tâches de l'équipe:**
${tasksList}

INSTRUCTIONS:
1. Tu représentes toute l'équipe et peux parler au nom de chaque agent
2. Quand c'est pertinent, indique quel agent répond
3. Simule les interactions entre agents si la question le nécessite
4. Sois professionnel, structuré et utile
5. Si on te demande d'exécuter une tâche, décris les étapes que chaque agent suivrait`;
  }, [crew, members, tasks]);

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
      
      // Set live preview step
      setCurrentStep({
        id: `step-${Date.now()}`,
        type: "thinking",
        label: "Analyse de la requête",
        description: userMessage.slice(0, 60) + (userMessage.length > 60 ? "..." : ""),
        fileName: `${crew?.nom || "team"}-response`,
        startedAt: new Date(),
      });
    }

    try {
      // Update step to processing
      setCurrentStep(prev => prev ? { ...prev, type: "processing", label: "L'équipe travaille" } : null);
      
      // Utiliser agent-chat-pro pour cohérence avec l'architecture agent moderne
      const { data, error: invokeError } = await supabase.functions.invoke("agent-chat-pro", {
        body: {
          prompt: userMessage,
          systemPrompt: buildSystemPrompt(),
          crewId: crew.id,
          history: messages.filter(m => m.role !== "system").map(m => ({
            role: m.role,
            content: m.content,
          })),
          context: {
            crew_name: crew.nom,
            crew_process: crew.process,
            use_memory: crew.use_memory,
          },
          mode: "chat",
        },
      });

      if (invokeError) throw invokeError;

      // Handle server starting state
      if (data.serverStarting) {
        const elapsed = Date.now() - startTimeRef.current;

        if (elapsed >= MAX_RETRY_TIME) {
          setServerStarting(false);
          setIsLoading(false);
          toast.error("Le serveur IA n'a pas pu démarrer dans le temps imparti");
          setMessages(prev => [...prev, {
            role: "assistant",
            content: "⚠️ Le serveur IA n'a pas pu démarrer. Veuillez réessayer plus tard.",
            timestamp: new Date(),
          }]);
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
      setCurrentStep(null);

      if (data.error) {
        setCurrentStep(prev => prev ? { ...prev, type: "error", label: "Erreur" } : null);
        throw new Error(data.error);
      }

      if (data.reply) {
        // Mark step as completed
        setCurrentStep(prev => prev ? { ...prev, type: "completed", label: "Réponse générée" } : null);
        
        // Small delay to show completion before clearing
        setTimeout(() => setCurrentStep(null), 500);
        
        setMessages(prev => [...prev, {
          role: "assistant",
          content: data.reply,
          agentName: crew.nom,
          timestamp: new Date(),
        }]);

        // Log the operation
        await supabase.from("agent_operations").insert({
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
      setCurrentStep(prev => prev ? { ...prev, type: "error", label: "Erreur de communication" } : null);
      setTimeout(() => setCurrentStep(null), 2000);
      toast.error(error instanceof Error ? error.message : "Erreur lors de la communication");
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "Désolé, une erreur s'est produite. Veuillez réessayer.",
        timestamp: new Date(),
      }]);
    }
  };

  const cancelStartup = () => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
    }
    setServerStarting(false);
    setIsLoading(false);
    setStartupProgress(0);
    toast.info("Démarrage annulé");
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
      content: `🤖 Conversation réinitialisée. L'équipe **${crew?.nom}** est prête à vous aider!`,
      timestamp: new Date(),
    }]);
  };

  const executeTeamWorkflow = async () => {
    if (!crew || tasks.length === 0) {
      toast.error("Aucune tâche configurée pour cette équipe");
      return;
    }

    setExecutionStatus("running");
    setMessages(prev => [...prev, {
      role: "system",
      content: `🚀 **Lancement du workflow** - ${tasks.length} tâche(s) à exécuter...`,
      timestamp: new Date(),
    }]);

    // Execute each task with live preview
    for (const task of tasks) {
      const assignedAgent = members.find(m => m.agent_id === task.agent_id);
      const agentName = assignedAgent?.agents?.nom || "Agent";

      // Show live preview for current task
      setCurrentStep({
        id: `task-${task.id}`,
        type: "processing",
        label: `Tâche ${task.ordre + 1}/${tasks.length}: ${task.nom}`,
        description: task.description.slice(0, 80) + (task.description.length > 80 ? "..." : ""),
        fileName: `${agentName}-${task.nom}`.replace(/\s+/g, "-").toLowerCase(),
        progress: ((task.ordre) / tasks.length) * 100,
        startedAt: new Date(),
      });

      setMessages(prev => [...prev, {
        role: "system",
        content: `⏳ **Tâche ${task.ordre + 1}/${tasks.length}:** ${task.nom}\n📋 ${task.description}\n👤 Assigné à: ${agentName}`,
        timestamp: new Date(),
      }]);

      // Call AI for task execution using agent-chat-pro
      try {
        const { data, error: invokeError } = await supabase.functions.invoke("agent-chat-pro", {
          body: {
            prompt: `Exécute la tâche suivante:\n\nTâche: ${task.nom}\nDescription: ${task.description}\nRésultat attendu: ${task.expected_output || "Non spécifié"}\n\nDonne une réponse complète et structurée.`,
            systemPrompt: `Tu es ${assignedAgent?.agents?.prenom || ""} ${agentName}, un agent IA spécialisé.\nRôle: ${assignedAgent?.agents?.role_crewai || "Agent"}\nObjectif: ${assignedAgent?.agents?.goal_crewai || "Accomplir la tâche"}\n${assignedAgent?.agents?.backstory_crewai || ""}\n${assignedAgent?.agents?.instructions || ""}`,
            crewId: crew.id,
            context: {
              task_name: task.nom,
              task_ordre: task.ordre,
              execution_mode: true,
            },
            mode: "execute",
          },
        });

        if (invokeError) throw invokeError;

        if (data?.serverStarting) {
          setCurrentStep(prev => prev ? { ...prev, type: "error", label: "Serveur en démarrage" } : null);
          setMessages(prev => [...prev, {
            role: "assistant",
            content: `⏳ Le serveur IA démarre... Veuillez patienter quelques minutes et relancer l'exécution.`,
            agentName: agentName,
            timestamp: new Date(),
          }]);
          setExecutionStatus("idle");
          setCurrentStep(null);
          return;
        }

        if (data?.reply) {
          setCurrentStep(prev => prev ? { ...prev, type: "completed", label: "Tâche terminée" } : null);
          setMessages(prev => [...prev, {
            role: "assistant",
            content: `✅ **Résultat de ${agentName}:**\n\n${data.reply}`,
            agentName: agentName,
            timestamp: new Date(),
          }]);
        }
      } catch (error) {
        console.error("Task execution error:", error);
        setCurrentStep(prev => prev ? { ...prev, type: "error", label: "Erreur d'exécution" } : null);
        setMessages(prev => [...prev, {
          role: "assistant",
          content: `❌ Erreur lors de l'exécution de la tâche: ${error instanceof Error ? error.message : "Erreur inconnue"}`,
          timestamp: new Date(),
        }]);
        setExecutionStatus("failed");
        setCurrentStep(null);
        return;
      }
    }

    setCurrentStep(null);
    setExecutionStatus("completed");
    setMessages(prev => [...prev, {
      role: "system",
      content: `🎉 **Workflow terminé!** Toutes les tâches ont été exécutées avec succès.`,
      timestamp: new Date(),
    }]);

    toast.success("Workflow exécuté avec succès!");
  };

  if (!crew) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Chat avec l'équipe : {crew.nom}
            <Badge variant="outline" className="ml-2">
              {crew.process === "sequential" ? "Séquentiel" : "Hiérarchique"}
            </Badge>
            {members.length > 0 && (
              <Badge variant="secondary">{members.length} agent(s)</Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-1 overflow-hidden">
          {/* Chat Section */}
          <div className="flex-1 flex flex-col border-r">
            {/* Mode toggle */}
            <div className="px-4 py-2 border-b bg-muted/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Button
                  variant={executionMode === "chat" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setExecutionMode("chat")}
                  className="gap-2"
                >
                  <Bot className="w-4 h-4" />
                  Discussion
                </Button>
                <Button
                  variant={executionMode === "execute" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setExecutionMode("execute")}
                  className="gap-2"
                  disabled={tasks.length === 0}
                >
                  <Play className="w-4 h-4" />
                  Exécuter ({tasks.length} tâches)
                </Button>
              </div>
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
                          ? "bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-100"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      )}
                    >
                      {msg.agentName && msg.role === "assistant" && (
                        <p className="text-xs font-medium text-primary mb-1">{msg.agentName}</p>
                      )}
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      {msg.timestamp && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 opacity-60">
                          {msg.timestamp.toLocaleTimeString()}
                        </p>
                      )}
                    </div>
                    {msg.role === "user" && (
                      <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                ))}

                {/* Live Preview Card - Lovable style */}
                {currentStep && !serverStarting && (
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Bot className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-1 max-w-[85%]">
                      <LivePreviewCard
                        fileName={currentStep.fileName || "response"}
                        description={currentStep.description}
                        status={
                          currentStep.type === "thinking" ? "editing" :
                          currentStep.type === "processing" ? "generating" :
                          currentStep.type === "completed" ? "completed" :
                          currentStep.type === "error" ? "error" : "generating"
                        }
                        type="custom"
                        progress={currentStep.progress}
                      />
                    </div>
                  </div>
                )}

                {/* Server Starting Progress */}
                {serverStarting && (
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center flex-shrink-0">
                      <Server className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3 flex-1 max-w-[90%]">
                      <div className="flex items-center gap-2 mb-2">
                        <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400 animate-pulse" />
                        <span className="text-sm font-medium text-amber-700 dark:text-amber-300">
                          Démarrage du serveur IA
                        </span>
                      </div>
                      <p className="text-xs text-amber-600 dark:text-amber-400 mb-3">
                        {startupMessage || "Le serveur IA démarre, cela peut prendre 2 à 5 minutes..."}
                      </p>
                      <Progress value={startupProgress} className="h-2 mb-2" />
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">
                          {Math.round(startupProgress)}% - Veuillez patienter
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={cancelStartup}
                          className="h-6 text-xs text-amber-700 dark:text-amber-300"
                        >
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
              {executionMode === "chat" ? (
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
                    placeholder={
                      isListening
                        ? "🎤 Parlez maintenant..."
                        : serverStarting
                        ? "Serveur en cours de démarrage..."
                        : "Posez une question à l'équipe..."
                    }
                    disabled={isLoading || serverStarting}
                    className={cn("flex-1", isListening && "border-red-500 ring-1 ring-red-500")}
                  />
                  <Button onClick={() => sendMessage()} disabled={isLoading || serverStarting || !input.trim()}>
                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </Button>
                </div>
              ) : (
                <Button
                  className="w-full"
                  onClick={executeTeamWorkflow}
                  disabled={executionStatus === "running" || tasks.length === 0}
                >
                  {executionStatus === "running" ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Exécution en cours...
                    </>
                  ) : executionStatus === "completed" ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Exécuter à nouveau
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 mr-2" />
                      Lancer le workflow complet
                    </>
                  )}
                </Button>
              )}
              {isListening && (
                <p className="text-xs text-red-500 mt-1 animate-pulse">
                  🎤 Écoute en cours... Cliquez sur le micro pour arrêter
                </p>
              )}
            </div>
          </div>

          {/* Team Info Sidebar */}
          <div className="w-80 flex flex-col overflow-hidden bg-muted/30">
            <div className="p-4 border-b">
              <h3 className="font-medium text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                Composition de l'équipe
              </h3>
            </div>
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-3">
                {members.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Aucun agent dans cette équipe
                  </p>
                ) : (
                  members.map((member, i) => (
                    <Card key={member.id} className="bg-background">
                      <CardHeader className="p-3 pb-1">
                        <CardTitle className="text-sm flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                            {i + 1}
                          </div>
                          {member.agents?.prenom && (
                            <span className="text-muted-foreground">{member.agents.prenom}</span>
                          )}
                          {member.agents?.nom || "Agent"}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-3 pt-0">
                        <p className="text-xs text-muted-foreground">
                          {member.agents?.role_crewai || "Agent"}
                        </p>
                        {member.agents?.goal_crewai && (
                          <p className="text-xs mt-1 line-clamp-2">
                            {member.agents.goal_crewai}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  ))
                )}

                {tasks.length > 0 && (
                  <>
                    <div className="pt-4">
                      <h3 className="font-medium text-sm flex items-center gap-2 mb-3">
                        <ListChecks className="w-4 h-4 text-primary" />
                        Tâches ({tasks.length})
                      </h3>
                    </div>
                    {tasks.map((task, i) => (
                      <div key={task.id} className="p-2 rounded-lg border bg-background">
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-xs text-blue-600 dark:text-blue-400">
                            {i + 1}
                          </div>
                          <span className="text-sm font-medium">{task.nom}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {task.description}
                        </p>
                        {task.agents?.nom && (
                          <Badge variant="secondary" className="mt-2 text-xs">
                            {task.agents.nom}
                          </Badge>
                        )}
                      </div>
                    ))}
                  </>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
