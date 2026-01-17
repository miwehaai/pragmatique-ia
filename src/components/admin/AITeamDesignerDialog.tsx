import { useState, useRef, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { VoiceInputButton } from "@/components/ui/voice-input-button";
import { useElevenLabsSTT } from "@/hooks/useElevenLabsSTT";
import { 
  Bot, 
  Send, 
  Loader2, 
  User, 
  Sparkles, 
  CheckCircle2, 
  Hand,
  ListChecks,
  RefreshCw,
  Save,
  Server,
  Zap,
  Users,
  Building2,
  Globe,
  Shuffle
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface AgentTask {
  nom_task: string;
  description: string;
  expected_output: string;
  human_input: boolean;
}

interface TeamAgent {
  nom_agent: string;
  prenom?: string;
  role_crewai: string;
  goal_crewai: string;
  backstory_crewai: string;
  instructions: string;
  allow_delegation: boolean;
  tasks: AgentTask[];
}

interface TeamDesign {
  nom: string;
  description: string;
  objectif: string;
  process: "sequential" | "hierarchical";
  use_memory: boolean;
  usage_type: "interne" | "externe" | "mixte";
  agents: TeamAgent[];
}

interface AITeamDesignerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTeamCreated: (team: TeamDesign) => void;
}

const MAX_RETRY_TIME = 5 * 60 * 1000;
const RETRY_INTERVAL = 10 * 1000;

export function AITeamDesignerDialog({ 
  open, 
  onOpenChange, 
  onTeamCreated 
}: AITeamDesignerDialogProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [teamConfig, setTeamConfig] = useState<TeamDesign | null>(null);
  const [editedAgents, setEditedAgents] = useState<TeamAgent[]>([]);
  const [usageType, setUsageType] = useState<"interne" | "externe" | "mixte">("interne");
  const [serverStarting, setServerStarting] = useState(false);
  const [startupProgress, setStartupProgress] = useState(0);
  const [startupMessage, setStartupMessage] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);

  // Voice to text hook (ElevenLabs)
  const { isListening, isSupported, isConnecting, toggleListening, resetTranscript } = useElevenLabsSTT({
    onResult: (text) => {
      setInput(prev => prev + (prev ? ' ' : '') + text);
    }
  });

  // Initial welcome message
  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([{
        role: "assistant",
        content: "👋 Bonjour ! Je vais vous aider à créer une équipe IA complète. Décrivez-moi :\n\n1. **L'objectif global** : que doit accomplir cette équipe ?\n2. **Le contexte** : quel est le domaine d'activité ?\n3. **Les étapes clés** : quelles tâches principales doivent être réalisées ?\n\nPar exemple : « Je veux une équipe qui gère le processus de recrutement : tri des CV, analyse des candidatures, préparation des entretiens et suivi des candidats. »"
      }]);
    }
  }, [open, messages.length]);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Update edited agents when config changes
  useEffect(() => {
    if (teamConfig) {
      setEditedAgents(teamConfig.agents);
    }
  }, [teamConfig]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, []);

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

  const sendMessageWithRetry = useCallback(async (
    userMessage: string, 
    currentHistory: Message[],
    isRetry: boolean = false
  ): Promise<void> => {
    if (!isRetry) {
      setInput("");
      resetTranscript();
      setMessages(prev => [...prev, { role: "user", content: userMessage }]);
      setIsLoading(true);
      startTimeRef.current = Date.now();
    }

    try {
      const { data, error } = await supabase.functions.invoke("ai-team-designer", {
        body: {
          message: userMessage,
          history: currentHistory
        }
      });

      if (error) throw error;

      if (data.serverStarting) {
        const elapsed = Date.now() - startTimeRef.current;
        
        if (elapsed >= MAX_RETRY_TIME) {
          setServerStarting(false);
          setIsLoading(false);
          toast.error("Le serveur IA n'a pas pu démarrer dans le temps imparti");
          setMessages(prev => [...prev, {
            role: "assistant",
            content: "⚠️ Le serveur IA n'a pas pu démarrer. Veuillez réessayer plus tard."
          }]);
          return;
        }

        setServerStarting(true);
        setStartupMessage(data.message || "Démarrage du serveur IA...");
        
        retryTimeoutRef.current = setTimeout(() => {
          sendMessageWithRetry(userMessage, currentHistory, true);
        }, RETRY_INTERVAL);
        return;
      }

      setServerStarting(false);
      setIsLoading(false);

      if (data.reply) {
        const assistantMessage: Message = {
          role: "assistant",
          content: data.reply
        };
        setMessages(prev => [...prev, assistantMessage]);

        if (data.teamConfig) {
          setTeamConfig(data.teamConfig);
          toast.success("Configuration d'équipe détectée !");
        }
      }

    } catch (error) {
      console.error("Error calling AI:", error);
      setServerStarting(false);
      setIsLoading(false);
      toast.error("Erreur lors de la communication avec l'IA");
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "Désolé, une erreur s'est produite. Veuillez réessayer."
      }]);
    }
  }, [resetTranscript]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;
    const userMessage = input.trim();
    await sendMessageWithRetry(userMessage, messages, false);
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

  const toggleTaskHumanInput = (agentIndex: number, taskIndex: number) => {
    setEditedAgents(prev => prev.map((agent, ai) => 
      ai === agentIndex 
        ? {
            ...agent,
            tasks: agent.tasks.map((task, ti) => 
              ti === taskIndex ? { ...task, human_input: !task.human_input } : task
            )
          }
        : agent
    ));
  };

  const handleSaveTeam = () => {
    if (!teamConfig) return;
    
    const finalConfig: TeamDesign = {
      ...teamConfig,
      agents: editedAgents,
      usage_type: usageType
    };

    onTeamCreated(finalConfig);
    handleReset();
    onOpenChange(false);
  };

  const handleReset = () => {
    setMessages([]);
    setTeamConfig(null);
    setEditedAgents([]);
    setUsageType("interne");
    setInput("");
    resetTranscript();
  };

  const quickPrompts = [
    "Équipe d'analyse de données",
    "Équipe de gestion de projet",
    "Équipe de support client",
    "Équipe de création de contenu"
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Créer une équipe IA avec l'assistant
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-1 overflow-hidden">
          {/* Chat Section */}
          <div className={cn(
            "flex flex-col transition-all duration-300",
            teamConfig ? "w-1/2 border-r" : "w-full"
          )}>
            {/* Quick prompts */}
            {messages.length <= 1 && (
              <div className="px-4 py-2 border-b bg-muted/30">
                <p className="text-xs text-muted-foreground mb-2">Suggestions :</p>
                <div className="flex flex-wrap gap-2">
                  {quickPrompts.map((prompt, i) => (
                    <Badge 
                      key={i}
                      variant="outline" 
                      className="cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors"
                      onClick={() => setInput(prompt)}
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
                    <div className={cn(
                      "rounded-lg px-4 py-2 max-w-[80%]",
                      msg.role === "user" 
                        ? "bg-primary text-primary-foreground" 
                        : "bg-muted"
                    )}>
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

            {/* Input with Voice */}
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
                  placeholder={
                    isListening 
                      ? "🎤 Parlez maintenant..." 
                      : serverStarting 
                        ? "Serveur en cours de démarrage..." 
                        : "Décrivez votre équipe IA..."
                  }
                  disabled={isLoading || serverStarting}
                  className={cn("flex-1", isListening && "border-red-500 ring-1 ring-red-500")}
                />
                <Button onClick={sendMessage} disabled={isLoading || serverStarting || !input.trim()}>
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </Button>
              </div>
              {isListening && (
                <p className="text-xs text-red-500 mt-1 animate-pulse">
                  🎤 Écoute en cours... Cliquez sur le micro pour arrêter
                </p>
              )}
            </div>
          </div>

          {/* Team Config Preview */}
          {teamConfig && (
            <div className="w-1/2 flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b bg-green-50 dark:bg-green-950/20 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                <span className="text-sm font-medium text-green-700 dark:text-green-400">
                  Équipe configurée
                </span>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="ml-auto"
                  onClick={handleReset}
                >
                  <RefreshCw className="w-3 h-3 mr-1" />
                  Réinitialiser
                </Button>
              </div>

              <ScrollArea className="flex-1 p-4">
                <div className="space-y-4">
                  {/* Team Info */}
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        {teamConfig.nom}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Description : </span>
                        {teamConfig.description}
                      </div>
                      <div>
                        <span className="text-muted-foreground">Objectif : </span>
                        {teamConfig.objectif}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">Process :</span>
                        <Badge variant="outline">
                          {teamConfig.process === "sequential" ? "Séquentiel" : "Hiérarchique"}
                        </Badge>
                      </div>
                      
                      {/* Usage Type Selector */}
                      <div className="pt-2 border-t">
                        <Label className="text-xs text-muted-foreground mb-2 block">Type d'usage :</Label>
                        <Select value={usageType} onValueChange={(value: "interne" | "externe" | "mixte") => setUsageType(value)}>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="interne">
                              <div className="flex items-center gap-2">
                                <Building2 className="w-4 h-4" />
                                <span>Interne</span>
                              </div>
                            </SelectItem>
                            <SelectItem value="externe">
                              <div className="flex items-center gap-2">
                                <Globe className="w-4 h-4" />
                                <span>Externe</span>
                              </div>
                            </SelectItem>
                            <SelectItem value="mixte">
                              <div className="flex items-center gap-2">
                                <Shuffle className="w-4 h-4" />
                                <span>Mixte (les deux)</span>
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Agents */}
                  {editedAgents.map((agent, agentIndex) => (
                    <Card key={agentIndex}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2">
                          <Bot className="w-4 h-4" />
                          {agent.nom_agent}
                          <Badge variant="secondary" className="ml-auto">
                            {agent.tasks.length} tâche(s)
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="text-xs text-muted-foreground">
                          <strong>Rôle :</strong> {agent.role_crewai}
                        </div>
                        
                        <Separator />
                        
                        {/* Agent Tasks */}
                        <div className="space-y-2">
                          <p className="text-xs font-medium flex items-center gap-1">
                            <ListChecks className="w-3 h-3" /> Tâches
                          </p>
                          {agent.tasks.map((task, taskIndex) => (
                            <div key={taskIndex} className="border rounded p-2 space-y-2">
                              <p className="text-xs font-medium">{task.nom_task}</p>
                              <p className="text-xs text-muted-foreground line-clamp-2">
                                {task.description}
                              </p>
                              <div className="flex items-center justify-between pt-1 border-t">
                                <Label 
                                  htmlFor={`human-${agentIndex}-${taskIndex}`} 
                                  className="flex items-center gap-1 text-xs cursor-pointer"
                                >
                                  <Hand className="w-3 h-3" />
                                  Validation humaine
                                </Label>
                                <Switch
                                  id={`human-${agentIndex}-${taskIndex}`}
                                  checked={task.human_input}
                                  onCheckedChange={() => toggleTaskHumanInput(agentIndex, taskIndex)}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </ScrollArea>

              <DialogFooter className="px-4 py-3 border-t">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  Annuler
                </Button>
                <Button onClick={handleSaveTeam} className="gap-2">
                  <Save className="w-4 h-4" />
                  Créer l'équipe et les agents
                </Button>
              </DialogFooter>
            </div>
          )}
        </div>

        {!teamConfig && (
          <DialogFooter className="px-6 py-4 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Fermer
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
