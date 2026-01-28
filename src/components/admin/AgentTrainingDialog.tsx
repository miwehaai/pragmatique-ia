import { useState, useCallback, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  GraduationCap,
  Send,
  Bot,
  User,
  Loader2,
  Brain,
  Lightbulb,
  ThumbsUp,
  ThumbsDown,
  Trash2,
  RefreshCw,
  BookOpen,
  Zap,
  Target,
  CheckCircle2,
  AlertCircle,
  Clock,
  TrendingUp,
  Users,
  History,
  Pencil,
  Save,
  X,
  MoreVertical,
} from "lucide-react";
import { useAgentChatSessions, saveMessageCorrectionAsLearning, ChatSessionMessage } from "@/hooks/useAgentChatSessions";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface AgentTrainingDialogProps {
  agentId: string;
  agentName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface TrainingMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  feedbackScore?: number;
  savedAsLearning?: boolean;
  correctedContent?: string;
}

interface AgentLearning {
  id: string;
  learning_type: string;
  content: string;
  category: string | null;
  confidence_score: number | null;
  success_count: number | null;
  failure_count: number | null;
  is_active: boolean;
  created_at: string;
}

export function AgentTrainingDialog({
  agentId,
  agentName,
  open,
  onOpenChange,
}: AgentTrainingDialogProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"training" | "history" | "knowledge" | "stats">("training");
  const [messages, setMessages] = useState<TrainingMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [saveResponses, setSaveResponses] = useState(true);
  const [trainingCategory, setTrainingCategory] = useState("general");
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const messageIdCounter = useRef(0);

  // Chat sessions hook for history
  const { sessions, saveSession, deleteSession } = useAgentChatSessions({
    agentId,
    sessionType: "training",
    enabled: open && !!agentId,
  });

  // Fetch existing learnings for this template
  const { data: learnings = [], isLoading: learningsLoading } = useQuery({
    queryKey: ["agent-template-learnings", agentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_learnings")
        .select("*")
        .eq("agent_id", agentId)
        .is("deployment_id", null) // Only template-level learnings
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as AgentLearning[];
    },
    enabled: open && !!agentId,
  });

  // Fetch deployment count to show propagation info
  const { data: deploymentCount = 0 } = useQuery({
    queryKey: ["agent-deployment-count", agentId],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("agent_deployments")
        .select("id", { count: "exact", head: true })
        .eq("source_agent_id", agentId)
        .eq("actif", true);
      if (error) throw error;
      return count || 0;
    },
    enabled: open && !!agentId,
  });

  // Fetch template agent config
  const { data: agentConfig } = useQuery({
    queryKey: ["agent-config", agentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select("*")
        .eq("id", agentId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: open && !!agentId,
  });

  const generateMessageId = useCallback(() => {
    messageIdCounter.current += 1;
    return `msg-${Date.now()}-${messageIdCounter.current}`;
  }, []);

  // Send training message
  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage: TrainingMessage = {
      id: generateMessageId(),
      role: "user",
      content: inputMessage.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputMessage("");
    setIsLoading(true);

    try {
      // Build training system prompt
      const trainingSystemPrompt = `${agentConfig?.instructions || "Tu es un assistant IA professionnel."}

## MODE ENTRAÎNEMENT
Tu es en mode entraînement. L'administrateur teste tes capacités et affine tes réponses.
- Réponds comme tu le ferais avec un vrai client
- Sois précis et professionnel
- Tes réponses validées seront apprises et propagées vers les instances déployées

Catégorie d'entraînement: ${trainingCategory}`;

      const { data, error } = await supabase.functions.invoke("agent-chat-pro", {
        body: {
          prompt: inputMessage.trim(),
          systemPrompt: trainingSystemPrompt,
          agentId,
          history: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          context: {
            training_mode: true,
            training_category: trainingCategory,
          },
          mode: "chat",
        },
      });

      if (error) throw error;

      const assistantMessage: TrainingMessage = {
        id: generateMessageId(),
        role: "assistant",
        content: data.reply || "Aucune réponse générée.",
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Training error:", error);
      toast.error("Erreur lors de l'entraînement");
      
      const errorMessage: TrainingMessage = {
        id: generateMessageId(),
        role: "assistant",
        content: "Désolé, une erreur s'est produite. Veuillez réessayer.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Save response as learning
  const saveAsLearning = useMutation({
    mutationFn: async ({ 
      userPrompt, 
      assistantResponse, 
      isPositive 
    }: { 
      userPrompt: string; 
      assistantResponse: string; 
      isPositive: boolean;
    }) => {
      const { error } = await supabase.from("agent_learnings").insert({
        agent_id: agentId,
        deployment_id: null, // Template-level learning
        learning_type: isPositive ? "success_pattern" : "improvement_needed",
        content: `Prompt: ${userPrompt}\n\nRéponse: ${assistantResponse}`,
        category: trainingCategory,
        confidence_score: isPositive ? 0.9 : 0.5,
        success_count: isPositive ? 1 : 0,
        failure_count: isPositive ? 0 : 1,
        is_active: true,
        context: {
          source: "admin_training",
          visibility: "all",
          propagate_to_deployments: true,
        },
      });
      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["agent-template-learnings", agentId] });
      toast.success(
        variables.isPositive 
          ? "✅ Réponse validée et enregistrée" 
          : "📝 Amélioration enregistrée pour correction"
      );
    },
    onError: () => {
      toast.error("Erreur lors de l'enregistrement");
    },
  });

  // Delete a learning
  const deleteLearning = useMutation({
    mutationFn: async (learningId: string) => {
      const { error } = await supabase
        .from("agent_learnings")
        .delete()
        .eq("id", learningId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agent-template-learnings", agentId] });
      toast.success("Apprentissage supprimé");
    },
    onError: () => {
      toast.error("Erreur lors de la suppression");
    },
  });

  // Toggle learning active state
  const toggleLearning = useMutation({
    mutationFn: async ({ learningId, isActive }: { learningId: string; isActive: boolean }) => {
      const { error } = await supabase
        .from("agent_learnings")
        .update({ is_active: isActive })
        .eq("id", learningId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agent-template-learnings", agentId] });
    },
  });

  // Handle feedback on a response
  const handleFeedback = (messageId: string, isPositive: boolean) => {
    const messageIndex = messages.findIndex((m) => m.id === messageId);
    if (messageIndex === -1 || messages[messageIndex].role !== "assistant") return;

    // Find the user prompt that preceded this response
    const userMessageIndex = messageIndex - 1;
    if (userMessageIndex < 0 || messages[userMessageIndex].role !== "user") return;

    const userPrompt = messages[userMessageIndex].content;
    const assistantResponse = messages[messageIndex].content;

    // Save as learning
    saveAsLearning.mutate({ userPrompt, assistantResponse, isPositive });

    // Mark message as saved
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? { ...m, feedbackScore: isPositive ? 1 : -1, savedAsLearning: true }
          : m
      )
    );
  };

  // Handle message correction
  const handleStartCorrection = (message: TrainingMessage) => {
    setEditingMessageId(message.id);
    setEditContent(message.content);
  };

  const handleSaveCorrection = async (message: TrainingMessage) => {
    if (!editContent.trim() || editContent === message.content) {
      setEditingMessageId(null);
      return;
    }

    try {
      // Save correction as learning
      await saveMessageCorrectionAsLearning({
        originalMessage: {
          id: message.id,
          role: message.role,
          content: message.content,
          timestamp: message.timestamp.toISOString(),
        },
        correctedContent: editContent,
        agentId,
        isAdmin: true,
      });

      // Update message in state
      setMessages((prev) =>
        prev.map((m) =>
          m.id === message.id
            ? { ...m, correctedContent: editContent, savedAsLearning: true }
            : m
        )
      );

      toast.success("✏️ Correction enregistrée comme apprentissage");
      queryClient.invalidateQueries({ queryKey: ["agent-template-learnings", agentId] });
    } catch (error) {
      toast.error("Erreur lors de l'enregistrement de la correction");
    }

    setEditingMessageId(null);
    setEditContent("");
  };

  // Save current session to history
  const handleSaveSession = async () => {
    if (messages.length === 0) return;

    const sessionMessages: ChatSessionMessage[] = messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      timestamp: m.timestamp.toISOString(),
      feedbackScore: m.feedbackScore,
      correctedContent: m.correctedContent,
    }));

    const sessionId = await saveSession.mutateAsync({
      sessionId: currentSessionId || undefined,
      messages: sessionMessages,
      contextSummary: `Session d'entraînement - ${trainingCategory}`,
      metadata: { category: trainingCategory },
    });

    setCurrentSessionId(sessionId);
    toast.success("Session sauvegardée");
  };

  // Load a session from history
  const loadSession = (session: typeof sessions[0]) => {
    const loadedMessages: TrainingMessage[] = session.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      timestamp: new Date(m.timestamp),
      feedbackScore: m.feedbackScore,
      savedAsLearning: !!m.feedbackScore,
      correctedContent: m.correctedContent,
    }));
    setMessages(loadedMessages);
    setCurrentSessionId(session.id);
    setActiveTab("training");
    toast.success("Session chargée");
  };

  // Start new session
  const handleNewSession = () => {
    setMessages([]);
    setCurrentSessionId(null);
  };

  // Scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Calculate stats
  const successPatterns = learnings.filter((l) => l.learning_type === "success_pattern").length;
  const improvementNeeded = learnings.filter((l) => l.learning_type === "improvement_needed").length;
  const userCorrections = learnings.filter((l) => l.learning_type === "user_correction").length;
  const activeLearnings = learnings.filter((l) => l.is_active).length;

  const TRAINING_CATEGORIES = [
    { value: "general", label: "Général" },
    { value: "sales", label: "Commercial" },
    { value: "support", label: "Support" },
    { value: "technical", label: "Technique" },
    { value: "hr", label: "RH" },
    { value: "finance", label: "Finance" },
    { value: "marketing", label: "Marketing" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-primary" />
            Training AI - {agentName}
            <Badge variant="secondary" className="ml-2">
              Template
            </Badge>
          </DialogTitle>
          {deploymentCount > 0 && (
            <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
              <Users className="h-3 w-3" />
              {deploymentCount} déploiement(s) actif(s) - Les apprentissages seront propagés automatiquement
            </p>
          )}
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between mx-6">
            <TabsList className="w-fit">
              <TabsTrigger value="training" className="gap-2">
                <Brain className="h-4 w-4" />
                Entraînement
              </TabsTrigger>
              <TabsTrigger value="history" className="gap-2">
                <History className="h-4 w-4" />
                Historique
                {sessions.length > 0 && (
                  <Badge variant="secondary" className="ml-1">{sessions.length}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="knowledge" className="gap-2">
                <BookOpen className="h-4 w-4" />
                Connaissances
                {activeLearnings > 0 && (
                  <Badge variant="secondary" className="ml-1">{activeLearnings}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="stats" className="gap-2">
                <TrendingUp className="h-4 w-4" />
                Stats
              </TabsTrigger>
            </TabsList>

            {/* Session actions */}
            {activeTab === "training" && (
              <div className="flex items-center gap-2">
                {messages.length > 0 && (
                  <>
                    <Button variant="outline" size="sm" onClick={handleSaveSession} disabled={saveSession.isPending}>
                      <Save className="h-4 w-4 mr-1" />
                      Sauvegarder
                    </Button>
                    <Button variant="ghost" size="sm" onClick={handleNewSession}>
                      <RefreshCw className="h-4 w-4 mr-1" />
                      Nouvelle
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Training Tab */}
          <TabsContent value="training" className="flex-1 flex flex-col overflow-hidden m-0 p-6 pt-4">
            {/* Training Controls */}
            <div className="flex items-center gap-4 mb-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="category">Catégorie:</Label>
                <select
                  id="category"
                  value={trainingCategory}
                  onChange={(e) => setTrainingCategory(e.target.value)}
                  className="h-8 px-2 rounded-md border bg-background text-sm"
                >
                  {TRAINING_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <Separator orientation="vertical" className="h-6" />
              <div className="flex items-center gap-2">
                <Switch
                  id="save-responses"
                  checked={saveResponses}
                  onCheckedChange={setSaveResponses}
                />
                <Label htmlFor="save-responses" className="text-sm">
                  Sauvegarder automatiquement les bonnes réponses
                </Label>
              </div>
            </div>

            {/* Chat Area */}
            <ScrollArea className="flex-1 border rounded-lg p-4" ref={scrollRef}>
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground">
                  <GraduationCap className="h-16 w-16 mb-4 opacity-20" />
                  <h3 className="font-medium text-lg mb-2">Mode Entraînement</h3>
                  <p className="max-w-md text-sm">
                    Testez les réponses de l'agent et validez celles qui correspondent 
                    à vos attentes. Les apprentissages seront propagés vers tous les 
                    déploiements lors de leur prochain appel API.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex gap-3 ${message.role === "user" ? "justify-end" : ""}`}
                    >
                      {message.role === "assistant" && (
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <Bot className="h-4 w-4 text-primary" />
                        </div>
                      )}
                      <div
                        className={`max-w-[80%] ${
                          message.role === "user"
                            ? "bg-primary text-primary-foreground rounded-2xl rounded-br-md px-4 py-2"
                            : "space-y-2"
                        }`}
                      >
                        {message.role === "assistant" ? (
                          <>
                            {editingMessageId === message.id ? (
                              <div className="space-y-2">
                                <Textarea
                                  value={editContent}
                                  onChange={(e) => setEditContent(e.target.value)}
                                  className="min-h-[100px] bg-background"
                                  placeholder="Corrigez la réponse..."
                                />
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    onClick={() => handleSaveCorrection(message)}
                                    className="gap-1"
                                  >
                                    <Save className="h-3 w-3" />
                                    Enregistrer correction
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setEditingMessageId(null)}
                                  >
                                    <X className="h-3 w-3" />
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className="relative group">
                                  <div className="bg-muted rounded-2xl rounded-tl-md px-4 py-2 whitespace-pre-wrap">
                                    {message.correctedContent ? (
                                      <>
                                        <p className="line-through text-muted-foreground text-sm">{message.content}</p>
                                        <p className="mt-2 border-t pt-2">{message.correctedContent}</p>
                                      </>
                                    ) : (
                                      message.content
                                    )}
                                  </div>
                                  {/* Correction button */}
                                  {!message.correctedContent && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                      onClick={() => handleStartCorrection(message)}
                                      title="Corriger la réponse"
                                    >
                                      <Pencil className="h-3 w-3" />
                                    </Button>
                                  )}
                                </div>
                                {/* Feedback buttons */}
                                {!message.savedAsLearning && !message.correctedContent && (
                                  <div className="flex items-center gap-2">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-7 text-xs gap-1 text-green-600 hover:text-green-700 hover:bg-green-50"
                                      onClick={() => handleFeedback(message.id, true)}
                                    >
                                      <ThumbsUp className="h-3 w-3" />
                                      Bonne réponse
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-7 text-xs gap-1 text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                                      onClick={() => handleFeedback(message.id, false)}
                                    >
                                      <ThumbsDown className="h-3 w-3" />
                                      À améliorer
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-7 text-xs gap-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                      onClick={() => handleStartCorrection(message)}
                                    >
                                      <Pencil className="h-3 w-3" />
                                      Corriger
                                    </Button>
                                  </div>
                                )}
                                {message.savedAsLearning && (
                                  <Badge variant="outline" className="text-xs">
                                    {message.correctedContent ? (
                                      <><Pencil className="h-3 w-3 mr-1 text-blue-500" /> Corrigé</>
                                    ) : message.feedbackScore === 1 ? (
                                      <><CheckCircle2 className="h-3 w-3 mr-1 text-green-500" /> Validé</>
                                    ) : (
                                      <><AlertCircle className="h-3 w-3 mr-1 text-orange-500" /> Noté pour amélioration</>
                                    )}
                                  </Badge>
                                )}
                              </>
                            )}
                          </>
                        ) : (
                          <span>{message.content}</span>
                        )}
                      </div>
                      {message.role === "user" && (
                        <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                          <User className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex gap-3">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Loader2 className="h-4 w-4 text-primary animate-spin" />
                      </div>
                      <div className="bg-muted rounded-2xl rounded-tl-md px-4 py-2">
                        <span className="text-muted-foreground">Réflexion en cours...</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>

            {/* Input */}
            <div className="flex gap-2 mt-4">
              <Textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Testez une interaction avec l'agent..."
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
                disabled={!inputMessage.trim() || isLoading}
                className="h-auto"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="flex-1 overflow-hidden m-0 p-6 pt-4">
            <ScrollArea className="h-full">
              {sessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
                  <History className="h-12 w-12 mb-2 opacity-20" />
                  <p>Aucune session enregistrée</p>
                  <p className="text-sm">Les sessions de training seront sauvegardées ici</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sessions.map((session) => (
                    <Card key={session.id} className="cursor-pointer hover:bg-muted/50 transition-colors">
                      <CardHeader className="py-3 px-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium text-sm">
                              {format(new Date(session.started_at), "d MMM yyyy 'à' HH:mm", { locale: fr })}
                            </span>
                            <Badge variant="outline" className="text-xs">
                              {session.messages.length} messages
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => loadSession(session)}
                            >
                              Charger
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={() => deleteSession.mutate(session.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      {session.context_summary && (
                        <CardContent className="py-2 px-4">
                          <p className="text-xs text-muted-foreground">{session.context_summary}</p>
                        </CardContent>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          {/* Knowledge Base Tab */}
          <TabsContent value="knowledge" className="flex-1 overflow-hidden m-0 p-6 pt-4">
            <ScrollArea className="h-full">
              {learningsLoading ? (
                <div className="flex items-center justify-center h-32">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : learnings.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
                  <BookOpen className="h-12 w-12 mb-2 opacity-20" />
                  <p>Aucun apprentissage enregistré</p>
                  <p className="text-sm">Entraînez l'agent pour enrichir sa base de connaissances</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {learnings.map((learning) => (
                    <Card key={learning.id} className={!learning.is_active ? "opacity-50" : ""}>
                      <CardHeader className="py-3 px-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {learning.learning_type === "success_pattern" ? (
                              <Badge className="bg-green-100 text-green-700">
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                Succès
                              </Badge>
                            ) : learning.learning_type === "user_correction" ? (
                              <Badge className="bg-blue-100 text-blue-700">
                                <Pencil className="h-3 w-3 mr-1" />
                                Correction
                              </Badge>
                            ) : (
                              <Badge className="bg-orange-100 text-orange-700">
                                <Lightbulb className="h-3 w-3 mr-1" />
                                Amélioration
                              </Badge>
                            )}
                            {learning.category && (
                              <Badge variant="outline">{learning.category}</Badge>
                            )}
                            <span className="text-xs text-muted-foreground">
                              {new Date(learning.created_at).toLocaleDateString("fr-FR")}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Switch
                              checked={learning.is_active}
                              onCheckedChange={(checked) =>
                                toggleLearning.mutate({ learningId: learning.id, isActive: checked })
                              }
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={() => deleteLearning.mutate(learning.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="py-2 px-4">
                        <pre className="text-xs whitespace-pre-wrap bg-muted p-2 rounded">
                          {learning.content.slice(0, 300)}
                          {learning.content.length > 300 && "..."}
                        </pre>
                        {learning.confidence_score && (
                          <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                            <Target className="h-3 w-3" />
                            Confiance: {Math.round(learning.confidence_score * 100)}%
                            {(learning.success_count || 0) > 0 && (
                              <span className="text-green-600">
                                +{learning.success_count} succès
                              </span>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          {/* Stats Tab */}
          <TabsContent value="stats" className="flex-1 overflow-hidden m-0 p-6 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-3xl font-bold text-primary">{learnings.length}</div>
                  <div className="text-sm text-muted-foreground">Apprentissages</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-3xl font-bold text-green-600">{successPatterns}</div>
                  <div className="text-sm text-muted-foreground">Patterns validés</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-3xl font-bold text-orange-600">{improvementNeeded}</div>
                  <div className="text-sm text-muted-foreground">À améliorer</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-3xl font-bold text-blue-600">{deploymentCount}</div>
                  <div className="text-sm text-muted-foreground">Déploiements</div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4" />
                  Propagation des apprentissages
                </CardTitle>
                <CardDescription>
                  Comment les apprentissages du template sont synchronisés vers les déploiements
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-start gap-3 p-3 bg-muted rounded-lg">
                    <Clock className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-medium">Synchronisation automatique</p>
                      <p className="text-sm text-muted-foreground">
                        Les apprentissages sont propagés vers les déploiements lors de leur 
                        prochain appel API (système TTL/jeton).
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 bg-muted rounded-lg">
                    <Zap className="h-5 w-5 text-yellow-500 mt-0.5" />
                    <div>
                      <p className="font-medium">Mise à jour en temps réel</p>
                      <p className="text-sm text-muted-foreground">
                        Chaque requête API vérifie les nouveaux apprentissages du template source 
                        et les intègre automatiquement au contexte de l'agent déployé.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 bg-muted rounded-lg">
                    <Target className="h-5 w-5 text-green-500 mt-0.5" />
                    <div>
                      <p className="font-medium">Apprentissage ciblé</p>
                      <p className="text-sm text-muted-foreground">
                        Les patterns de succès augmentent le score de confiance. Les corrections 
                        permettent d'améliorer les réponses futures.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
