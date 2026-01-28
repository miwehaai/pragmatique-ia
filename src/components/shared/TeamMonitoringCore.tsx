import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Activity, Bot, Brain, CheckCircle2, Clock, Loader2, MessageSquare,
  Users, Wrench, XCircle, Search, Sparkles, ChevronDown, ChevronUp,
  Send, RefreshCw, Lightbulb, AlertTriangle, BookOpen, GraduationCap,
  Eye, EyeOff, Shield, History, Pencil, Save, X, Trash2,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { fr } from "date-fns/locale";
import { useAgentChatSessions, saveMessageCorrectionAsLearning, ChatSessionMessage } from "@/hooks/useAgentChatSessions";

// Types
interface CrewMember {
  id: string;
  agent_id: string;
  role: string;
  agent_deployments?: {
    id: string;
    nom: string;
    prenom: string | null;
    mission: string | null;
    agent_type: string;
  };
  agents?: {
    id: string;
    nom: string;
    prenom: string | null;
    mission: string | null;
  };
}

interface AgentOperation {
  id: string;
  agent_id: string | null;
  deployment_id: string | null;
  operation_type: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  tool_name: string | null;
  error_message: string | null;
  output_data?: Record<string, unknown> | null;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isCorrection?: boolean;
  isLearning?: boolean;
  correctedContent?: string;
}

interface AgentLiveState {
  id: string;
  agentId: string;
  deploymentId: string;
  agentName: string;
  agentRole: string;
  agentType?: string;
  isActive: boolean;
  currentOperation: AgentOperation | null;
  recentOperations: AgentOperation[];
  status: AgentStatus;
}

type AgentStatus = "idle" | "thinking" | "processing" | "searching" | "generating" | "error" | "complete";

interface TeamMonitoringCoreProps {
  crewId?: string;              // For admin (library crews)
  crewDeploymentId?: string;    // For client (deployed crews)
  crewName: string;
  clientId?: string;            // For client context
  isAdmin: boolean;             // Controls visibility of admin-only features
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Status config
const STATUS_CONFIG = {
  idle: { icon: Clock, color: "text-gray-400", bg: "bg-gray-500/10", label: "En attente" },
  thinking: { icon: Brain, color: "text-blue-500", bg: "bg-blue-500/10", label: "Réflexion" },
  processing: { icon: Wrench, color: "text-cyan-500", bg: "bg-cyan-500/10", label: "Traitement" },
  searching: { icon: Search, color: "text-purple-500", bg: "bg-purple-500/10", label: "Recherche" },
  generating: { icon: Sparkles, color: "text-amber-500", bg: "bg-amber-500/10", label: "Génération" },
  error: { icon: XCircle, color: "text-red-500", bg: "bg-red-500/10", label: "Erreur" },
  complete: { icon: CheckCircle2, color: "text-green-500", bg: "bg-green-500/10", label: "Terminé" },
};

const OPERATION_TO_STATUS: Record<string, AgentStatus> = {
  chat: "thinking",
  generation: "generating",
  image_generation: "generating",
  search: "searching",
  tool_call: "processing",
  file_analysis: "processing",
  delegation: "processing",
  reasoning: "thinking",
  critique: "thinking",
};

const QUICK_ACTIONS = [
  { icon: Lightbulb, label: "Suggérer amélioration", prompt: "Je te suggère d'améliorer ta façon de " },
  { icon: AlertTriangle, label: "Signaler problème", prompt: "J'ai remarqué un problème : " },
  { icon: CheckCircle2, label: "Valider approche", prompt: "C'est très bien, continue comme ça pour " },
  { icon: Brain, label: "Modifier comportement", prompt: "À l'avenir, tu devrais plutôt " },
];

export function TeamMonitoringCore({
  crewId,
  crewDeploymentId,
  crewName,
  clientId,
  isAdmin,
  open,
  onOpenChange,
}: TeamMonitoringCoreProps) {
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);
  const [chatAgent, setChatAgent] = useState<AgentLiveState | null>(null);
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [activeTab, setActiveTab] = useState("chat");
  const [saveAsLearning, setSaveAsLearning] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  // Chat sessions hook for history
  const { sessions, saveSession, deleteSession } = useAgentChatSessions({
    deploymentId: isAdmin ? undefined : chatAgent?.deploymentId,
    agentId: isAdmin ? chatAgent?.agentId : undefined,
    clientId,
    sessionType: "monitoring",
    enabled: open && !!chatAgent,
  });

  // Fetch crew members - different query based on admin vs client
  const { data: crewMembers = [] } = useQuery({
    queryKey: isAdmin 
      ? ["crew-members-monitoring", crewId]
      : ["crew-deployment-members-monitoring", crewDeploymentId],
    queryFn: async () => {
      if (isAdmin && crewId) {
        const { data, error } = await supabase
          .from("crew_members")
          .select("id, agent_id, role, agents(id, nom, prenom, mission)")
          .eq("crew_id", crewId);
        if (error) throw error;
        return (data || []).map((m: any) => ({
          ...m,
          agents: Array.isArray(m.agents) ? m.agents[0] : m.agents,
        })) as CrewMember[];
      } else if (crewDeploymentId) {
        const { data, error } = await supabase
          .from("crew_deployment_members")
          .select(`
            id, role, custom_instructions,
            agent_deployments!crew_deployment_members_agent_deployment_id_fkey(
              id, nom, prenom, mission, agent_type
            )
          `)
          .eq("crew_deployment_id", crewDeploymentId);
        if (error) throw error;
        return (data || []).map((m: any) => ({
          ...m,
          agent_id: m.agent_deployments?.id || m.id,
          agent_deployments: Array.isArray(m.agent_deployments) ? m.agent_deployments[0] : m.agent_deployments,
        })) as CrewMember[];
      }
      return [];
    },
    enabled: open && (!!crewId || !!crewDeploymentId),
  });

  // Get IDs for operations query
  const entityIds = crewMembers.map(m => 
    isAdmin ? m.agent_id : m.agent_deployments?.id
  ).filter(Boolean) as string[];

  // Fetch operations
  const { data: operations = [], refetch: refetchOperations } = useQuery({
    queryKey: ["team-agent-operations", entityIds, isAdmin],
    queryFn: async () => {
      if (entityIds.length === 0) return [];
      
      let query = supabase
        .from("agent_operations")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(100);

      if (isAdmin) {
        query = query.in("agent_id", entityIds);
      } else {
        query = query.in("deployment_id", entityIds);
        if (clientId) {
          query = query.eq("client_id", clientId);
        }
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as AgentOperation[];
    },
    enabled: open && entityIds.length > 0,
    refetchInterval: 3000,
  });

  // Realtime subscription
  useEffect(() => {
    if (!open || entityIds.length === 0) return;

    const channelName = isAdmin 
      ? `admin-crew-monitoring-${crewId}`
      : `client-crew-monitoring-${crewDeploymentId}`;

    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "agent_operations",
          ...(clientId && !isAdmin ? { filter: `client_id=eq.${clientId}` } : {}),
        },
        (payload) => {
          const op = payload.new as AgentOperation;
          const matchField = isAdmin ? op.agent_id : op.deployment_id;
          if (matchField && entityIds.includes(matchField)) {
            queryClient.invalidateQueries({ queryKey: ["team-agent-operations"] });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [open, crewId, crewDeploymentId, entityIds, clientId, isAdmin, queryClient]);

  // Build agent states
  const agentStates: AgentLiveState[] = crewMembers.map((member) => {
    const agentInfo = isAdmin ? member.agents : member.agent_deployments;
    const entityId = isAdmin ? member.agent_id : member.agent_deployments?.id || "";
    
    const agentOps = operations.filter(o => 
      isAdmin ? o.agent_id === entityId : o.deployment_id === entityId
    );
    const runningOp = agentOps.find(o => o.status === "running" || o.status === "pending");
    const recentCompleted = agentOps.filter(o => o.status === "completed" || o.status === "failed").slice(0, 5);

    let status: AgentStatus = "idle";
    if (runningOp) {
      status = OPERATION_TO_STATUS[runningOp.operation_type] || "processing";
    } else if (agentOps[0]?.status === "failed") {
      status = "error";
    } else if (agentOps[0]?.status === "completed" && 
               new Date(agentOps[0].completed_at || 0).getTime() > Date.now() - 30000) {
      status = "complete";
    }

    const agentName = agentInfo?.prenom 
      ? `${agentInfo.prenom} ${agentInfo.nom}` 
      : agentInfo?.nom || "Agent";

    return {
      id: member.id,
      agentId: member.agent_id || "",
      deploymentId: member.agent_deployments?.id || "",
      agentName,
      agentRole: member.role,
      agentType: member.agent_deployments?.agent_type,
      isActive: !!runningOp,
      currentOperation: runningOp || null,
      recentOperations: recentCompleted,
      status,
    };
  });

  const activeAgents = agentStates.filter(a => a.isActive).length;

  // Send message mutation
  const sendMutation = useMutation({
    mutationFn: async ({ content, agent }: { content: string; agent: AgentLiveState }) => {
      const systemPrompt = activeTab === "correction"
        ? `Tu es ${agent.agentName}. ${isAdmin ? "L'administrateur" : "Un utilisateur"} te donne une correction ou un feedback direct. 
           Tu dois:
           1. Confirmer que tu as compris la correction
           2. Expliquer comment tu vas l'appliquer
           3. Si demandé, mémoriser cette règle pour le futur
           
           Réponds de manière concise et professionnelle.`
        : `Tu es ${agent.agentName}. ${isAdmin ? "L'administrateur" : "Un utilisateur"} discute directement avec toi.
           Réponds de manière concise et professionnelle.
           Si on te donne des instructions, confirme-les et explique comment tu vas les appliquer.`;

      const { data, error } = await supabase.functions.invoke("agent-chat-pro", {
        body: {
          prompt: content,
          systemPrompt,
          agentId: isAdmin ? agent.agentId : undefined,
          deploymentId: !isAdmin ? agent.deploymentId : undefined,
          clientId,
          mode: "direct-instruction",
          context: {
            isAdminInstruction: isAdmin,
            isClientInstruction: !isAdmin,
            shouldLearn: saveAsLearning,
            instructionType: activeTab === "correction" ? "correction" : "chat",
          },
        },
      });

      if (error) throw error;

      // Store learning with visibility control
      if (saveAsLearning && activeTab === "correction") {
        await supabase.from("agent_learnings").insert({
          agent_id: isAdmin ? agent.agentId : null,
          deployment_id: !isAdmin ? agent.deploymentId : null,
          client_id: clientId,
          learning_type: isAdmin ? "admin_correction" : "client_correction",
          content: content,
          category: "instruction",
          context: {
            source: "direct_chat",
            source_type: isAdmin ? "admin" : "client",
            visibility: isAdmin ? "admin_only" : "all", // Key: admin edits are hidden from clients
            message: content,
            agent_response: data.reply,
          },
          confidence_score: 1.0,
          is_active: true,
        });
      }

      return data;
    },
    onSuccess: (data) => {
      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: data.reply || "Message reçu.",
        timestamp: new Date(),
      };
      setChatMessages(prev => [...prev, assistantMessage]);

      if (saveAsLearning && activeTab === "correction") {
        toast.success(
          isAdmin 
            ? "Correction enregistrée (invisible pour le client)" 
            : "Feedback enregistré"
        );
      }

      queryClient.invalidateQueries({ queryKey: ["agent-learnings"] });
    },
    onError: (error) => {
      toast.error("Erreur lors de l'envoi du message");
      console.error(error);
    },
  });

  const handleSendMessage = () => {
    if (!chatInput.trim() || !chatAgent || sendMutation.isPending) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: chatInput.trim(),
      timestamp: new Date(),
      isCorrection: activeTab === "correction",
      isLearning: saveAsLearning,
    };
    setChatMessages(prev => [...prev, userMessage]);

    sendMutation.mutate({
      content: chatInput.trim(),
      agent: chatAgent,
    });

    setChatInput("");
  };

  const openAgentChat = (agent: AgentLiveState) => {
    setChatAgent(agent);
    setChatMessages([]);
    setActiveTab("chat");
    setCurrentSessionId(null);
    setShowHistory(false);
  };

  // Handle message correction
  const handleStartCorrection = (message: Message) => {
    setEditingMessageId(message.id);
    setEditContent(message.content);
  };

  const handleSaveCorrection = async (message: Message) => {
    if (!editContent.trim() || editContent === message.content || !chatAgent) {
      setEditingMessageId(null);
      return;
    }

    try {
      await saveMessageCorrectionAsLearning({
        originalMessage: {
          id: message.id,
          role: message.role,
          content: message.content,
          timestamp: message.timestamp.toISOString(),
        },
        correctedContent: editContent,
        agentId: isAdmin ? chatAgent.agentId : undefined,
        deploymentId: !isAdmin ? chatAgent.deploymentId : undefined,
        clientId,
        isAdmin,
      });

      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === message.id
            ? { ...m, correctedContent: editContent, isLearning: true }
            : m
        )
      );

      toast.success(isAdmin ? "✏️ Correction enregistrée (invisible pour les clients)" : "✏️ Correction enregistrée");
      queryClient.invalidateQueries({ queryKey: ["agent-learnings"] });
    } catch (error) {
      toast.error("Erreur lors de l'enregistrement de la correction");
    }

    setEditingMessageId(null);
    setEditContent("");
  };

  // Save current session
  const handleSaveSession = async () => {
    if (chatMessages.length === 0 || !chatAgent) return;

    const sessionMessages: ChatSessionMessage[] = chatMessages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      timestamp: m.timestamp.toISOString(),
      isCorrection: m.isCorrection,
      correctedContent: m.correctedContent,
    }));

    const sessionId = await saveSession.mutateAsync({
      sessionId: currentSessionId || undefined,
      messages: sessionMessages,
      contextSummary: `Session monitoring avec ${chatAgent.agentName}`,
      metadata: { agentName: chatAgent.agentName, isAdmin },
    });

    setCurrentSessionId(sessionId);
    toast.success("Session sauvegardée");
  };

  // Load session from history
  const loadSession = (session: typeof sessions[0]) => {
    const loadedMessages: Message[] = session.messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
        timestamp: new Date(m.timestamp),
        isCorrection: m.isCorrection,
        correctedContent: m.correctedContent,
        isLearning: !!m.correctedContent,
      }));
    setChatMessages(loadedMessages);
    setCurrentSessionId(session.id);
    setShowHistory(false);
    toast.success("Session chargée");
  };

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Monitoring en temps réel - {crewName}
            {activeAgents > 0 && (
              <Badge variant="outline" className="ml-2 bg-green-500/10 text-green-600 border-green-500/20 animate-pulse">
                <motion.span
                  className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5"
                  animate={{ opacity: [1, 0.3, 1] }}
                  transition={{ duration: 1, repeat: Infinity }}
                />
                {activeAgents} actif{activeAgents > 1 ? "s" : ""}
              </Badge>
            )}
            {isAdmin && (
              <Badge variant="outline" className="ml-2 bg-amber-500/10 text-amber-600 border-amber-500/20">
                <Shield className="w-3 h-3 mr-1" />
                Admin
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {isAdmin 
              ? "Surveillez et corrigez les agents - vos modifications sont invisibles pour les clients"
              : "Surveillez l'activité de votre équipe IA et envoyez des feedbacks"
            }
          </DialogDescription>
        </DialogHeader>

        <div className="flex justify-end mb-4">
          <Button variant="outline" size="sm" onClick={() => refetchOperations()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
        </div>

        {/* Agent Grid or Chat View */}
        {chatAgent ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-primary" />
                <span className="font-medium">Chat avec {chatAgent.agentName}</span>
              </div>
              <div className="flex items-center gap-2">
                {chatMessages.length > 0 && (
                  <>
                    <Button variant="outline" size="sm" onClick={handleSaveSession} disabled={saveSession.isPending}>
                      <Save className="w-4 h-4 mr-1" />
                      Sauvegarder
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setShowHistory(!showHistory)}>
                      <History className="w-4 h-4 mr-1" />
                      Historique
                      {sessions.length > 0 && (
                        <Badge variant="secondary" className="ml-1 text-xs">{sessions.length}</Badge>
                      )}
                    </Button>
                  </>
                )}
                <Button variant="ghost" size="sm" onClick={() => setChatAgent(null)}>
                  Retour à l'équipe
                </Button>
              </div>
            </div>

            {/* History Panel */}
            <AnimatePresence>
              {showHistory && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                >
                  <Card className="mb-4">
                    <CardHeader className="py-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <History className="w-4 h-4" />
                        10 dernières sessions
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="py-2">
                      {sessions.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Aucune session enregistrée</p>
                      ) : (
                        <div className="space-y-2 max-h-[150px] overflow-y-auto">
                          {sessions.map((session) => (
                            <div 
                              key={session.id} 
                              className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 cursor-pointer"
                              onClick={() => loadSession(session)}
                            >
                              <div className="flex items-center gap-2">
                                <Clock className="w-3 h-3 text-muted-foreground" />
                                <span className="text-xs">
                                  {format(new Date(session.started_at), "d MMM HH:mm", { locale: fr })}
                                </span>
                                <Badge variant="outline" className="text-xs">
                                  {session.messages.length} msg
                                </Badge>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteSession.mutate(session.id);
                                }}
                              >
                                <Trash2 className="w-3 h-3 text-destructive" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="chat" className="gap-2">
                  <MessageSquare className="w-4 h-4" />
                  Discussion
                </TabsTrigger>
                <TabsTrigger value="correction" className="gap-2">
                  <GraduationCap className="w-4 h-4" />
                  Correction & Apprentissage
                </TabsTrigger>
              </TabsList>

              <TabsContent value="chat" className="mt-4">
                <ScrollArea ref={scrollRef} className="h-[300px] pr-4">
                  <div className="space-y-4">
                    <AnimatePresence>
                      {chatMessages.filter(m => !m.isCorrection).map((message) => (
                        <motion.div
                          key={message.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={cn(
                            "flex",
                            message.role === "user" ? "justify-end" : "justify-start"
                          )}
                        >
                          <div className={cn(
                            "max-w-[80%] rounded-lg p-3 relative group",
                            message.role === "user"
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted"
                          )}>
                            {message.role === "assistant" && editingMessageId === message.id ? (
                              <div className="space-y-2">
                                <Textarea
                                  value={editContent}
                                  onChange={(e) => setEditContent(e.target.value)}
                                  className="min-h-[80px] bg-background text-sm"
                                />
                                <div className="flex gap-2">
                                  <Button size="sm" onClick={() => handleSaveCorrection(message)}>
                                    <Save className="w-3 h-3 mr-1" />
                                    Enregistrer
                                  </Button>
                                  <Button size="sm" variant="ghost" onClick={() => setEditingMessageId(null)}>
                                    <X className="w-3 h-3" />
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <>
                                {message.correctedContent ? (
                                  <>
                                    <p className="text-sm line-through text-muted-foreground">{message.content}</p>
                                    <p className="text-sm whitespace-pre-wrap mt-1 border-t pt-1">{message.correctedContent}</p>
                                  </>
                                ) : (
                                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                                )}
                                <p className={cn(
                                  "text-xs mt-1",
                                  message.role === "user" ? "text-primary-foreground/70" : "text-muted-foreground"
                                )}>
                                  {format(message.timestamp, "HH:mm", { locale: fr })}
                                  {message.isLearning && (
                                    <Badge variant="outline" className="ml-2 text-xs">
                                      <Pencil className="w-2 h-2 mr-1" />
                                      Corrigé
                                    </Badge>
                                  )}
                                </p>
                                {/* Correction button on hover for assistant messages */}
                                {message.role === "assistant" && !message.correctedContent && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={() => handleStartCorrection(message)}
                                    title="Corriger cette réponse"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </Button>
                                )}
                              </>
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>

                    {sendMutation.isPending && (
                      <div className="flex justify-start">
                        <div className="bg-muted rounded-lg p-3">
                          <div className="flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span className="text-sm text-muted-foreground">
                              {chatAgent.agentName} réfléchit...
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="correction" className="mt-4 space-y-4">
                {/* Quick actions */}
                <div className="grid grid-cols-2 gap-2">
                  {QUICK_ACTIONS.map((action, i) => (
                    <Button
                      key={i}
                      variant="outline"
                      size="sm"
                      className="justify-start"
                      onClick={() => setChatInput(action.prompt)}
                    >
                      <action.icon className="w-4 h-4 mr-2" />
                      {action.label}
                    </Button>
                  ))}
                </div>

                {/* Learning toggle with visibility info */}
                <Card>
                  <CardContent className="py-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-primary" />
                        <Label htmlFor="save-learning" className="text-sm">
                          Enregistrer comme apprentissage
                        </Label>
                      </div>
                      <Switch
                        id="save-learning"
                        checked={saveAsLearning}
                        onCheckedChange={setSaveAsLearning}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      {isAdmin ? (
                        <>
                          <EyeOff className="w-3 h-3" />
                          Vos corrections seront invisibles pour les clients
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3" />
                          Vos feedbacks seront visibles par l'équipe support
                        </>
                      )}
                    </p>
                  </CardContent>
                </Card>

                {/* Correction messages */}
                <ScrollArea ref={scrollRef} className="h-[200px] pr-4">
                  <div className="space-y-4">
                    <AnimatePresence>
                      {chatMessages.filter(m => m.isCorrection).map((message) => (
                        <motion.div
                          key={message.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={cn(
                            "flex",
                            message.role === "user" ? "justify-end" : "justify-start"
                          )}
                        >
                          <div className={cn(
                            "max-w-[80%] rounded-lg p-3",
                            message.role === "user"
                              ? isAdmin ? "bg-amber-500 text-white" : "bg-blue-500 text-white"
                              : "bg-muted"
                          )}>
                            {message.isLearning && message.role === "user" && (
                              <Badge className="mb-1 bg-white/20 text-white text-xs">
                                <GraduationCap className="w-3 h-3 mr-1" />
                                {isAdmin ? "Admin" : "Client"}
                              </Badge>
                            )}
                            <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                            <p className="text-xs mt-1 opacity-70">
                              {format(message.timestamp, "HH:mm", { locale: fr })}
                            </p>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </ScrollArea>
              </TabsContent>
            </Tabs>

            {/* Chat input */}
            <div className="flex gap-2">
              <Textarea
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  activeTab === "correction"
                    ? isAdmin ? "Entrez votre correction (invisible pour le client)..." : "Entrez votre feedback..."
                    : "Envoyez un message à l'agent..."
                }
                className="min-h-[60px] resize-none"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
              />
              <Button
                onClick={handleSendMessage}
                disabled={!chatInput.trim() || sendMutation.isPending}
                className="self-end"
              >
                {sendMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
        ) : (
          /* Agents Grid */
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {agentStates.map((agent) => {
              const statusConfig = STATUS_CONFIG[agent.status];
              const StatusIcon = statusConfig.icon;
              const isExpanded = expandedAgent === agent.id;

              return (
                <Card 
                  key={agent.id}
                  className={cn(
                    "relative overflow-hidden transition-all duration-300",
                    agent.isActive && "ring-2 ring-primary/30",
                    agent.status === "error" && "border-red-500/30"
                  )}
                >
                  {/* Active indicator bar */}
                  <motion.div 
                    className={cn("absolute top-0 left-0 right-0 h-1", statusConfig.bg.replace("/10", ""))}
                    animate={agent.isActive ? { opacity: [1, 0.5, 1] } : { opacity: 1 }}
                    transition={{ duration: 1.5, repeat: agent.isActive ? Infinity : 0 }}
                  />

                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={cn(
                          "w-8 h-8 rounded-lg flex items-center justify-center",
                          statusConfig.bg
                        )}>
                          {agent.isActive ? (
                            <motion.div
                              animate={{ rotate: agent.status === "thinking" ? 0 : 360 }}
                              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                            >
                              <StatusIcon className={cn("w-4 h-4", statusConfig.color)} />
                            </motion.div>
                          ) : (
                            <StatusIcon className={cn("w-4 h-4", statusConfig.color)} />
                          )}
                        </div>
                        <div>
                          <h3 className="font-medium text-sm">{agent.agentName}</h3>
                          <p className="text-xs text-muted-foreground capitalize">
                            {agent.agentRole === "orchestrator" || agent.agentType === "orchestrator" 
                              ? "Orchestrateur" 
                              : "Spécialiste"}
                          </p>
                        </div>
                      </div>
                      <Badge className={cn("text-xs", statusConfig.bg, statusConfig.color, "border-0")}>
                        {statusConfig.label}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    {/* Current operation */}
                    {agent.currentOperation && (
                      <motion.div
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-2 bg-primary/5 rounded-lg border border-primary/10"
                      >
                        <div className="flex items-center gap-2 text-xs">
                          <Loader2 className="w-3 h-3 animate-spin text-primary" />
                          <span className="font-medium">
                            {agent.currentOperation.operation_type === "chat" && "Réflexion en cours..."}
                            {agent.currentOperation.operation_type === "tool_call" && `Outil: ${agent.currentOperation.tool_name}`}
                            {agent.currentOperation.operation_type === "search" && "Recherche en cours..."}
                            {agent.currentOperation.operation_type === "generation" && "Génération..."}
                            {!["chat", "tool_call", "search", "generation"].includes(agent.currentOperation.operation_type) && "Traitement..."}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Démarré {formatDistanceToNow(new Date(agent.currentOperation.started_at), { addSuffix: true, locale: fr })}
                        </p>
                      </motion.div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1"
                              onClick={() => openAgentChat(agent)}
                            >
                              <MessageSquare className="w-3.5 h-3.5 mr-1" />
                              Chat direct
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            {isAdmin 
                              ? "Envoyer des instructions (invisibles pour le client)"
                              : "Envoyer un feedback à cet agent"
                            }
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setExpandedAgent(isExpanded ? null : agent.id)}
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </Button>
                    </div>

                    {/* Expanded history */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <ScrollArea className="h-[150px] mt-2">
                            <div className="space-y-2">
                              <p className="text-xs font-medium text-muted-foreground">Historique récent</p>
                              {agent.recentOperations.length === 0 ? (
                                <p className="text-xs text-muted-foreground italic">Aucune opération récente</p>
                              ) : (
                                agent.recentOperations.map((op) => (
                                  <div
                                    key={op.id}
                                    className={cn(
                                      "p-2 rounded text-xs",
                                      op.status === "completed" ? "bg-green-500/5" : "bg-red-500/5"
                                    )}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="font-medium">
                                        {op.operation_type === "chat" && "💬 Chat"}
                                        {op.operation_type === "tool_call" && `🔧 ${op.tool_name}`}
                                        {op.operation_type === "search" && "🔍 Recherche"}
                                        {op.operation_type === "generation" && "✨ Génération"}
                                        {!["chat", "tool_call", "search", "generation"].includes(op.operation_type) && `⚡ ${op.operation_type}`}
                                      </span>
                                      <span className="text-muted-foreground">
                                        {op.duration_ms ? `${op.duration_ms}ms` : ""}
                                      </span>
                                    </div>
                                    {op.error_message && (
                                      <p className="text-red-500 mt-1 truncate">{op.error_message}</p>
                                    )}
                                  </div>
                                ))
                              )}
                            </div>
                          </ScrollArea>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}