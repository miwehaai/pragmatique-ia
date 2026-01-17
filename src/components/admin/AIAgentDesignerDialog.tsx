import { useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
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
  Save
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

interface AgentDesign {
  nom_agent: string;
  role_crewai: string;
  goal_crewai: string;
  backstory_crewai: string;
  instructions: string;
  allow_delegation: boolean;
  tasks: AgentTask[];
}

interface AIAgentDesignerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAgentCreated: (agent: AgentDesign) => void;
  teams: { id: string; nom: string }[];
}

export function AIAgentDesignerDialog({ 
  open, 
  onOpenChange, 
  onAgentCreated,
  teams 
}: AIAgentDesignerDialogProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [agentConfig, setAgentConfig] = useState<AgentDesign | null>(null);
  const [editedTasks, setEditedTasks] = useState<AgentTask[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Initial welcome message
  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([{
        role: "assistant",
        content: "👋 Bonjour ! Je vais vous aider à créer un agent IA. Pour commencer, décrivez-moi :\n\n1. **Le contexte métier** : dans quel domaine l'agent va-t-il travailler ?\n2. **L'objectif principal** : que doit-il accomplir ?\n\nPar exemple : « Je veux un agent qui analyse les retours clients et génère des rapports de satisfaction. »"
      }]);
    }
  }, [open, messages.length]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Update edited tasks when agent config changes
  useEffect(() => {
    if (agentConfig) {
      setEditedTasks(agentConfig.tasks);
    }
  }, [agentConfig]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke("ai-agent-designer", {
        body: {
          message: userMessage,
          history: messages
        }
      });

      if (error) throw error;

      const assistantMessage: Message = {
        role: "assistant",
        content: data.reply
      };
      setMessages(prev => [...prev, assistantMessage]);

      // If agent config was extracted, save it
      if (data.agentConfig) {
        setAgentConfig(data.agentConfig);
        toast.success("Configuration d'agent détectée !");
      }

    } catch (error) {
      console.error("Error calling AI:", error);
      toast.error("Erreur lors de la communication avec l'IA");
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "Désolé, une erreur s'est produite. Veuillez réessayer."
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const toggleTaskHumanInput = (index: number) => {
    setEditedTasks(prev => prev.map((task, i) => 
      i === index ? { ...task, human_input: !task.human_input } : task
    ));
  };

  const handleSaveAgent = () => {
    if (!agentConfig) return;
    
    const finalConfig: AgentDesign = {
      ...agentConfig,
      tasks: editedTasks
    };

    onAgentCreated(finalConfig);
    handleReset();
    onOpenChange(false);
  };

  const handleReset = () => {
    setMessages([]);
    setAgentConfig(null);
    setEditedTasks([]);
    setInput("");
    setSelectedTeamId("");
  };

  const quickPrompts = [
    "Créer un agent d'analyse de données",
    "Agent de rédaction de contenu",
    "Assistant de recherche",
    "Agent de support client"
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Créer un agent avec l'IA
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-1 overflow-hidden">
          {/* Chat Section */}
          <div className={cn(
            "flex flex-col transition-all duration-300",
            agentConfig ? "w-1/2 border-r" : "w-full"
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
                {isLoading && (
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <Bot className="w-4 h-4 text-primary" />
                    </div>
                    <div className="bg-muted rounded-lg px-4 py-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Input */}
            <div className="p-4 border-t">
              <div className="flex gap-2">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Décrivez votre agent..."
                  disabled={isLoading}
                  className="flex-1"
                />
                <Button onClick={sendMessage} disabled={isLoading || !input.trim()}>
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>

          {/* Agent Config Preview */}
          {agentConfig && (
            <div className="w-1/2 flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b bg-green-50 dark:bg-green-950/20 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                <span className="text-sm font-medium text-green-700 dark:text-green-400">
                  Configuration détectée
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
                  {/* Agent Info */}
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Bot className="w-4 h-4" />
                        {agentConfig.nom_agent}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Rôle : </span>
                        {agentConfig.role_crewai}
                      </div>
                      <div>
                        <span className="text-muted-foreground">Objectif : </span>
                        {agentConfig.goal_crewai}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">Délégation :</span>
                        <Badge variant={agentConfig.allow_delegation ? "default" : "secondary"}>
                          {agentConfig.allow_delegation ? "Oui" : "Non"}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Tasks */}
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <ListChecks className="w-4 h-4" />
                        Tâches ({editedTasks.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {editedTasks.map((task, index) => (
                        <div key={index} className="border rounded-lg p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1">
                              <p className="font-medium text-sm">{task.nom_task}</p>
                              <p className="text-xs text-muted-foreground line-clamp-2">
                                {task.description}
                              </p>
                            </div>
                          </div>
                          <Separator />
                          <div className="flex items-center justify-between">
                            <Label htmlFor={`human-${index}`} className="flex items-center gap-2 text-xs cursor-pointer">
                              <Hand className="w-3 h-3" />
                              Validation humaine
                            </Label>
                            <Switch
                              id={`human-${index}`}
                              checked={task.human_input}
                              onCheckedChange={() => toggleTaskHumanInput(index)}
                            />
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  {/* Team Selection */}
                  {teams.length > 0 && (
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Équipe (optionnel)</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <select
                          value={selectedTeamId}
                          onChange={(e) => setSelectedTeamId(e.target.value)}
                          className="w-full p-2 border rounded-md text-sm bg-background"
                        >
                          <option value="">Aucune équipe</option>
                          {teams.map((team) => (
                            <option key={team.id} value={team.id}>
                              {team.nom}
                            </option>
                          ))}
                        </select>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </ScrollArea>

              <div className="p-4 border-t">
                <Button className="w-full" onClick={handleSaveAgent}>
                  <Save className="w-4 h-4 mr-2" />
                  Créer l'agent et ses tâches
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
