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
  Shuffle,
  Plug,
  Mail,
  CreditCard,
  Database,
  FileText,
  Wrench,
  X,
  ChevronDown,
  ChevronUp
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

interface AgentTool {
  id: string;
  nom: string;
  type: "api" | "integration" | "interne";
  requires_config: boolean;
  config_keys?: string[];
}

interface TeamAgent {
  nom_agent: string;
  prenom?: string;
  role_crewai: string;
  goal_crewai: string;
  backstory_crewai: string;
  instructions: string;
  allow_delegation: boolean;
  tools?: AgentTool[];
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

// Liste complète des outils disponibles
const AVAILABLE_TOOLS: AgentTool[] = [
  // Email
  { id: "gmail", nom: "Gmail", type: "integration", requires_config: true, config_keys: ["GMAIL_API_KEY"] },
  { id: "outlook", nom: "Outlook", type: "integration", requires_config: true, config_keys: ["OUTLOOK_CLIENT_ID"] },
  // CRM
  { id: "hubspot", nom: "HubSpot", type: "integration", requires_config: true, config_keys: ["HUBSPOT_API_KEY"] },
  { id: "salesforce", nom: "Salesforce", type: "integration", requires_config: true, config_keys: ["SALESFORCE_CLIENT_ID"] },
  { id: "pipedrive", nom: "Pipedrive", type: "integration", requires_config: true, config_keys: ["PIPEDRIVE_API_KEY"] },
  // Finance
  { id: "qonto", nom: "Qonto", type: "integration", requires_config: true, config_keys: ["QONTO_API_KEY"] },
  { id: "stripe", nom: "Stripe", type: "integration", requires_config: true, config_keys: ["STRIPE_SECRET_KEY"] },
  { id: "quickbooks", nom: "QuickBooks", type: "integration", requires_config: true, config_keys: ["QUICKBOOKS_CLIENT_ID"] },
  { id: "pennylane", nom: "Pennylane", type: "integration", requires_config: true, config_keys: ["PENNYLANE_API_KEY"] },
  // Productivité
  { id: "notion", nom: "Notion", type: "integration", requires_config: true, config_keys: ["NOTION_API_KEY"] },
  { id: "slack", nom: "Slack", type: "integration", requires_config: true, config_keys: ["SLACK_BOT_TOKEN"] },
  { id: "google_drive", nom: "Google Drive", type: "integration", requires_config: true, config_keys: ["GOOGLE_DRIVE_API_KEY"] },
  { id: "trello", nom: "Trello", type: "integration", requires_config: true, config_keys: ["TRELLO_API_KEY"] },
  { id: "asana", nom: "Asana", type: "integration", requires_config: true, config_keys: ["ASANA_API_KEY"] },
  // Technique
  { id: "web_search", nom: "Recherche Web", type: "interne", requires_config: false },
  { id: "file_reader", nom: "Lecture fichiers", type: "interne", requires_config: false },
  { id: "code_executor", nom: "Exécution code", type: "interne", requires_config: false },
  { id: "database_query", nom: "Requêtes BDD", type: "interne", requires_config: false },
  { id: "api_caller", nom: "Appels API", type: "interne", requires_config: false },
  { id: "scraper", nom: "Web Scraping", type: "interne", requires_config: false },
];

// Groupes d'outils
const TOOL_CATEGORIES = {
  email: { label: "Email", icon: Mail, tools: ["gmail", "outlook"] },
  crm: { label: "CRM", icon: Database, tools: ["hubspot", "salesforce", "pipedrive"] },
  finance: { label: "Finance", icon: CreditCard, tools: ["qonto", "stripe", "quickbooks", "pennylane"] },
  productivity: { label: "Productivité", icon: FileText, tools: ["notion", "slack", "google_drive", "trello", "asana"] },
  technical: { label: "Technique", icon: Wrench, tools: ["web_search", "file_reader", "code_executor", "database_query", "api_caller", "scraper"] },
};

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
  const [conversationStep, setConversationStep] = useState(0);
  const [expandedAgents, setExpandedAgents] = useState<Set<number>>(new Set([0]));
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
        content: "👋 Bonjour ! Je vais vous aider à créer une équipe IA complète. Pour commencer, décrivez-moi :\n\n1. **L'objectif global** : que doit accomplir cette équipe ?\n2. **Le contexte métier** : quel est le domaine d'activité ?\n3. **Les utilisateurs** : qui va interagir avec cette équipe ?\n\nPar exemple : « Je veux une équipe qui gère le processus de recrutement : tri des CV, analyse des candidatures et suivi des candidats pour notre service RH. »"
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
      // Expand first agent by default
      setExpandedAgents(new Set([0]));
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

        // Track conversation step
        if (data.conversationStep) {
          setConversationStep(data.conversationStep);
        }

        if (data.teamConfig) {
          setTeamConfig(data.teamConfig);
          toast.success(`Équipe "${data.teamConfig.nom}" configurée avec ${data.teamConfig.agents?.length || 0} agents !`);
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

  const toggleAgentExpanded = (index: number) => {
    setExpandedAgents(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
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

  const toggleAgentTool = (agentIndex: number, toolId: string) => {
    setEditedAgents(prev => prev.map((agent, ai) => {
      if (ai !== agentIndex) return agent;
      
      const currentTools = agent.tools || [];
      const existingTool = currentTools.find(t => t.id === toolId);
      
      if (existingTool) {
        return { ...agent, tools: currentTools.filter(t => t.id !== toolId) };
      } else {
        const toolDef = AVAILABLE_TOOLS.find(t => t.id === toolId);
        if (toolDef) {
          return { ...agent, tools: [...currentTools, toolDef] };
        }
      }
      return agent;
    }));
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
    setConversationStep(0);
    setExpandedAgents(new Set([0]));
    resetTranscript();
  };

  const getToolIcon = (toolId: string) => {
    for (const [, cat] of Object.entries(TOOL_CATEGORIES)) {
      if (cat.tools.includes(toolId)) {
        const Icon = cat.icon;
        return <Icon className="w-3 h-3" />;
      }
    }
    return <Plug className="w-3 h-3" />;
  };

  const quickPrompts = [
    "Équipe de gestion de projet agile",
    "Équipe d'analyse financière",
    "Équipe support client multicanal",
    "Équipe de création de contenu marketing"
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Créer une équipe IA avec l'assistant
            {conversationStep > 0 && !teamConfig && (
              <Badge variant="secondary" className="ml-2">
                Étape {conversationStep}/5
              </Badge>
            )}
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
                <p className="text-xs text-muted-foreground mb-2">Suggestions rapides :</p>
                <div className="flex flex-wrap gap-2">
                  {quickPrompts.map((prompt, i) => (
                    <Badge 
                      key={i}
                      variant="outline" 
                      className="cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors text-xs"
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
                  {teamConfig.nom} - {editedAgents.length} agents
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
                        <Badge variant={teamConfig.use_memory ? "default" : "secondary"}>
                          {teamConfig.use_memory ? "Mémoire partagée" : "Sans mémoire"}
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
                                <span>Mixte</span>
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Agents */}
                  {editedAgents.map((agent, agentIndex) => {
                    const isExpanded = expandedAgents.has(agentIndex);
                    const agentTools = agent.tools || [];
                    
                    return (
                      <Card key={agentIndex}>
                        <CardHeader 
                          className="pb-2 cursor-pointer hover:bg-muted/50 transition-colors"
                          onClick={() => toggleAgentExpanded(agentIndex)}
                        >
                          <CardTitle className="text-sm flex items-center gap-2">
                            <Bot className="w-4 h-4" />
                            <span className="flex-1">
                              {agent.prenom && `${agent.prenom} - `}{agent.nom_agent}
                            </span>
                            <Badge variant="secondary" className="text-xs">
                              {agent.tasks.length} tâche(s)
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {agentTools.length} outil(s)
                            </Badge>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-muted-foreground" />
                            )}
                          </CardTitle>
                        </CardHeader>
                        
                        {isExpanded && (
                          <CardContent className="space-y-3">
                            <div className="text-xs text-muted-foreground">
                              <strong>Rôle :</strong> {agent.role_crewai}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              <strong>Objectif :</strong> {agent.goal_crewai}
                            </div>
                            
                            {/* Agent Tools */}
                            <div className="pt-2 border-t">
                              <p className="text-xs font-medium flex items-center gap-1 mb-2">
                                <Plug className="w-3 h-3" /> Outils de l'agent
                              </p>
                              {agentTools.length > 0 ? (
                                <div className="flex flex-wrap gap-1 mb-2">
                                  {agentTools.map((tool) => (
                                    <Badge 
                                      key={tool.id} 
                                      variant="default"
                                      className="cursor-pointer text-xs gap-1"
                                      onClick={() => toggleAgentTool(agentIndex, tool.id)}
                                    >
                                      {getToolIcon(tool.id)}
                                      {tool.nom}
                                      <X className="w-2 h-2 ml-1" />
                                    </Badge>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-xs text-muted-foreground mb-2">Aucun outil. Cliquez pour ajouter :</p>
                              )}
                              <div className="flex flex-wrap gap-1">
                                {AVAILABLE_TOOLS
                                  .filter(t => !agentTools.find(at => at.id === t.id))
                                  .slice(0, 8)
                                  .map((tool) => (
                                    <Badge 
                                      key={tool.id} 
                                      variant="outline"
                                      className="cursor-pointer text-[10px] hover:bg-primary/10"
                                      onClick={() => toggleAgentTool(agentIndex, tool.id)}
                                    >
                                      + {tool.nom}
                                    </Badge>
                                  ))}
                              </div>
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
                        )}
                      </Card>
                    );
                  })}
                </div>
              </ScrollArea>

              <DialogFooter className="px-4 py-3 border-t">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  Annuler
                </Button>
                <Button onClick={handleSaveTeam} className="gap-2">
                  <Save className="w-4 h-4" />
                  Créer l'équipe et les {editedAgents.length} agents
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
