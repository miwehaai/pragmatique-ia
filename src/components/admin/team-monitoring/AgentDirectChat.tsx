import { useState, useRef, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, Bot, Loader2, Lightbulb, AlertTriangle, CheckCircle2,
  Brain, Wrench, BookOpen, Sparkles, MessageSquare, GraduationCap,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  isCorrection?: boolean;
  isLearning?: boolean;
}

interface AgentDirectChatProps {
  agentId: string;
  agentName: string;
  crewId?: string;
  deploymentId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const QUICK_ACTIONS = [
  { icon: Lightbulb, label: "Suggérer amélioration", prompt: "Je te suggère d'améliorer ta façon de " },
  { icon: AlertTriangle, label: "Signaler problème", prompt: "J'ai remarqué un problème : " },
  { icon: CheckCircle2, label: "Valider approche", prompt: "C'est très bien, continue comme ça pour " },
  { icon: Brain, label: "Modifier comportement", prompt: "À l'avenir, tu devrais plutôt " },
];

export function AgentDirectChat({
  agentId,
  agentName,
  crewId,
  deploymentId,
  open,
  onOpenChange,
}: AgentDirectChatProps) {
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [saveAsLearning, setSaveAsLearning] = useState(true);
  const [activeTab, setActiveTab] = useState("chat");

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Send message mutation
  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      // Add user message
      const userMessage: Message = {
        id: `user-${Date.now()}`,
        role: "user",
        content,
        timestamp: new Date(),
        isCorrection: activeTab === "correction",
        isLearning: saveAsLearning,
      };
      setMessages(prev => [...prev, userMessage]);

      // Build system prompt for direct agent communication
      const systemPrompt = activeTab === "correction"
        ? `Tu es ${agentName}. L'administrateur te donne une correction ou un feedback direct. 
           Tu dois:
           1. Confirmer que tu as compris la correction
           2. Expliquer comment tu vas l'appliquer
           3. Si demandé, mémoriser cette règle pour le futur
           
           Réponds de manière concise et professionnelle.`
        : `Tu es ${agentName}. L'administrateur discute directement avec toi.
           Réponds de manière concise et professionnelle.
           Si on te donne des instructions, confirme-les et explique comment tu vas les appliquer.`;

      // Call the edge function
      const { data, error } = await supabase.functions.invoke("agent-chat-pro", {
        body: {
          prompt: content,
          systemPrompt,
          agentId,
          crewId,
          mode: "direct-instruction",
          context: {
            isAdminInstruction: true,
            shouldLearn: saveAsLearning,
            instructionType: activeTab === "correction" ? "correction" : "chat",
          },
        },
      });

      if (error) throw error;

      // If learning is enabled, store the instruction
      if (saveAsLearning && activeTab === "correction") {
        await supabase.from("agent_learnings").insert({
          agent_id: agentId,
          deployment_id: deploymentId,
          learning_type: "admin_correction",
          content: content,
          category: "instruction",
          context: {
            source: "direct_chat",
            admin_message: content,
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
      setMessages(prev => [...prev, assistantMessage]);

      if (saveAsLearning && activeTab === "correction") {
        toast.success("Correction enregistrée dans la mémoire de l'agent");
      }

      queryClient.invalidateQueries({ queryKey: ["agent-learnings", agentId] });
    },
    onError: (error) => {
      toast.error("Erreur lors de l'envoi du message");
      console.error(error);
    },
  });

  const handleSend = () => {
    if (!input.trim() || sendMutation.isPending) return;
    sendMutation.mutate(input.trim());
    setInput("");
  };

  const handleQuickAction = (prompt: string) => {
    setInput(prompt);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-primary" />
            Chat direct avec {agentName}
          </DialogTitle>
          <DialogDescription>
            Envoyez des instructions, corrections ou feedback directement à cet agent
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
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

          <TabsContent value="chat" className="flex-1 flex flex-col mt-4">
            <ScrollArea ref={scrollRef} className="flex-1 h-[300px] pr-4">
              <div className="space-y-4">
                <AnimatePresence>
                  {messages.filter(m => !m.isCorrection).map((message) => (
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
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      )}>
                        <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                        <p className={cn(
                          "text-xs mt-1",
                          message.role === "user" ? "text-primary-foreground/70" : "text-muted-foreground"
                        )}>
                          {format(message.timestamp, "HH:mm", { locale: fr })}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {sendMutation.isPending && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex justify-start"
                  >
                    <div className="bg-muted rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span className="text-sm text-muted-foreground">
                          {agentName} réfléchit...
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="correction" className="flex-1 flex flex-col mt-4 space-y-4">
            {/* Quick actions */}
            <div className="grid grid-cols-2 gap-2">
              {QUICK_ACTIONS.map((action, i) => (
                <Button
                  key={i}
                  variant="outline"
                  size="sm"
                  className="justify-start"
                  onClick={() => handleQuickAction(action.prompt)}
                >
                  <action.icon className="w-4 h-4 mr-2" />
                  {action.label}
                </Button>
              ))}
            </div>

            {/* Learning toggle */}
            <Card>
              <CardContent className="py-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-primary" />
                    <Label htmlFor="save-learning" className="text-sm">
                      Enregistrer comme apprentissage permanent
                    </Label>
                  </div>
                  <Switch
                    id="save-learning"
                    checked={saveAsLearning}
                    onCheckedChange={setSaveAsLearning}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Si activé, l'agent mémorisera cette instruction pour les futures interactions
                </p>
              </CardContent>
            </Card>

            {/* Correction messages */}
            <ScrollArea ref={scrollRef} className="flex-1 h-[200px] pr-4">
              <div className="space-y-4">
                <AnimatePresence>
                  {messages.filter(m => m.isCorrection).map((message) => (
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
                          ? "bg-amber-500 text-white"
                          : "bg-muted"
                      )}>
                        {message.isLearning && message.role === "user" && (
                          <Badge className="mb-1 bg-white/20 text-white text-xs">
                            <GraduationCap className="w-3 h-3 mr-1" />
                            Apprentissage
                          </Badge>
                        )}
                        <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                        <p className={cn(
                          "text-xs mt-1",
                          message.role === "user" ? "text-white/70" : "text-muted-foreground"
                        )}>
                          {format(message.timestamp, "HH:mm", { locale: fr })}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {sendMutation.isPending && activeTab === "correction" && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex justify-start"
                  >
                    <div className="bg-muted rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span className="text-sm text-muted-foreground">
                          {agentName} intègre la correction...
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        {/* Input area */}
        <div className="flex gap-2 mt-4">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              activeTab === "correction"
                ? "Entrez votre correction ou instruction..."
                : "Envoyez un message à l'agent..."
            }
            className="min-h-[60px] resize-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || sendMutation.isPending}
            className="self-end"
          >
            {sendMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
