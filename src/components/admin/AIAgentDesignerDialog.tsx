import { useState, useRef, useEffect, useCallback } from "react";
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
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { VoiceInputButton } from "@/components/ui/voice-input-button";
import { useElevenLabsSTT } from "@/hooks/useElevenLabsSTT";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Settings2,
  Wrench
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

interface AgentPersonality {
  tone?: string;
  personality_traits?: string[];
  communication_style?: string;
  expertise_domain?: string;
}

interface AgentDesign {
  id?: string;
  nom_agent: string;
  prenom?: string;
  description?: string;
  categorie?: string;
  mission?: string;
  role_crewai: string;
  goal_crewai: string;
  backstory_crewai: string;
  instructions: string;
  limites?: string;
  sources_donnees?: string;
  allow_delegation: boolean;
  max_iter?: number;
  max_rpm?: number | null;
  version?: string;
  est_public?: boolean;
  usage_type?: "internal" | "client" | "both";
  personality?: AgentPersonality;
  tasks: AgentTask[];
}

interface ExistingAgent {
  id: string;
  nom_agent: string;
  prenom?: string | null;
  description?: string | null;
  categorie?: string | null;
  mission?: string | null;
  role_crewai?: string | null;
  goal_crewai?: string | null;
  backstory_crewai?: string | null;
  instructions?: string | null;
  limites?: string | null;
  sources_donnees?: string | null;
  allow_delegation?: boolean;
  max_iter?: number;
  max_rpm?: number | null;
  version?: string;
  est_public?: boolean;
  usage_type?: "internal" | "client" | "both";
  config_crewai?: {
    tone?: string;
    personality_traits?: string[];
    communication_style?: string;
    expertise_domain?: string;
  };
}

interface AIAgentDesignerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAgentCreated: (agent: AgentDesign) => void;
  teams: { id: string; nom: string }[];
  editingAgent?: ExistingAgent | null;
}

const MAX_RETRY_TIME = 5 * 60 * 1000; // 5 minutes
const RETRY_INTERVAL = 10 * 1000; // 10 seconds

// Suggestions de ton pour l'IA
const TONE_SUGGESTIONS = [
  "Professionnel et courtois",
  "Amical et décontracté",
  "Expert et technique",
  "Empathique et patient",
  "Dynamique et enthousiaste",
  "Formel et précis",
];

// Suggestions de traits de personnalité
const PERSONALITY_SUGGESTIONS = [
  "Proactif - propose des solutions sans attendre",
  "Méthodique - structuré et organisé",
  "Créatif - pense différemment",
  "Analytique - basé sur les données",
  "Pragmatique - orienté résultats",
  "Pédagogue - explique clairement",
];

export function AIAgentDesignerDialog({ 
  open, 
  onOpenChange, 
  onAgentCreated,
  teams,
  editingAgent
}: AIAgentDesignerDialogProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [agentConfig, setAgentConfig] = useState<AgentDesign | null>(null);
  const [editedTasks, setEditedTasks] = useState<AgentTask[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");
  const [serverStarting, setServerStarting] = useState(false);
  const [startupProgress, setStartupProgress] = useState(0);
  const [startupMessage, setStartupMessage] = useState("");
  const [showManualEdit, setShowManualEdit] = useState(false);
  
  // Manual edit form state
  const [manualForm, setManualForm] = useState({
    nom_agent: "",
    prenom: "",
    description: "",
    categorie: "assistant",
    mission: "",
    instructions: "",
    limites: "",
    sources_donnees: "",
    role_crewai: "",
    goal_crewai: "",
    backstory_crewai: "",
    tone: "",
    personality_traits: [] as string[],
    communication_style: "",
    expertise_domain: "",
    allow_delegation: false,
    max_iter: 15,
    max_rpm: null as number | null,
    version: "1.0",
    usage_type: "both" as "internal" | "client" | "both",
    tools_crewai: [] as string[],
  });
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);

  // Voice to text hook (ElevenLabs)
  const { isListening, isSupported, isConnecting, toggleListening, resetTranscript } = useElevenLabsSTT({
    onResult: (text) => {
      setInput(prev => prev + (prev ? ' ' : '') + text);
    }
  });

  // Initialize with editing agent data
  useEffect(() => {
    if (open && editingAgent) {
      const config = editingAgent.config_crewai || {};
      setManualForm({
        nom_agent: editingAgent.nom_agent || "",
        prenom: editingAgent.prenom || "",
        description: editingAgent.description || "",
        categorie: editingAgent.categorie || "assistant",
        mission: editingAgent.mission || "",
        instructions: editingAgent.instructions || "",
        limites: editingAgent.limites || "",
        sources_donnees: editingAgent.sources_donnees || "",
        role_crewai: editingAgent.role_crewai || "",
        goal_crewai: editingAgent.goal_crewai || "",
        backstory_crewai: editingAgent.backstory_crewai || "",
        tone: config.tone || "",
        personality_traits: config.personality_traits || [],
        communication_style: config.communication_style || "",
        expertise_domain: config.expertise_domain || "",
        allow_delegation: editingAgent.allow_delegation || false,
        max_iter: editingAgent.max_iter || 15,
        max_rpm: editingAgent.max_rpm || null,
        version: editingAgent.version || "1.0",
        usage_type: editingAgent.usage_type || "both",
        tools_crewai: [],
      });
      setShowManualEdit(true);
      // Set initial message for editing mode
      setMessages([{
        role: "assistant",
        content: `📝 Vous modifiez l'agent **${editingAgent.nom_agent}**. Vous pouvez:\n\n1. **Modifier manuellement** les champs dans le panneau de droite\n2. **Me demander** des améliorations : "Rends le ton plus formel", "Ajoute une expertise en marketing", etc.\n\nQue souhaitez-vous modifier ?`
      }]);
    } else if (open && !editingAgent && messages.length === 0) {
      setMessages([{
        role: "assistant",
        content: "👋 Bonjour ! Je vais vous aider à créer un agent IA. Pour commencer, décrivez-moi :\n\n1. **Le contexte métier** : dans quel domaine l'agent va-t-il travailler ?\n2. **L'objectif principal** : que doit-il accomplir ?\n\nPar exemple : « Je veux un agent qui analyse les retours clients et génère des rapports de satisfaction. »"
      }]);
    }
  }, [open, editingAgent]);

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

  // Cleanup retry timeout on unmount
  useEffect(() => {
    return () => {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, []);

  // Update progress during server startup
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
      const { data, error } = await supabase.functions.invoke("ai-agent-designer", {
        body: {
          message: userMessage,
          history: currentHistory
        }
      });

      if (error) throw error;

      // Check if server is starting
      if (data.serverStarting) {
        const elapsed = Date.now() - startTimeRef.current;
        
        if (elapsed >= MAX_RETRY_TIME) {
          // Timeout reached
          setServerStarting(false);
          setIsLoading(false);
          toast.error("Le serveur IA n'a pas pu démarrer dans le temps imparti");
          setMessages(prev => [...prev, {
            role: "assistant",
            content: "⚠️ Le serveur IA n'a pas pu démarrer. Veuillez réessayer plus tard ou contacter le support."
          }]);
          return;
        }

        // Server is starting, show progress and retry
        setServerStarting(true);
        setStartupMessage(data.message || "Démarrage du serveur IA...");
        
        retryTimeoutRef.current = setTimeout(() => {
          sendMessageWithRetry(userMessage, currentHistory, true);
        }, RETRY_INTERVAL);
        return;
      }

      // Server is ready, process response
      setServerStarting(false);
      setIsLoading(false);

      if (data.reply) {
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

  const toggleTaskHumanInput = (index: number) => {
    setEditedTasks(prev => prev.map((task, i) => 
      i === index ? { ...task, human_input: !task.human_input } : task
    ));
  };

  const handleSaveAgent = () => {
    // If using manual edit mode, build config from form
    if (showManualEdit) {
      const finalConfig: AgentDesign = {
        id: editingAgent?.id,
        nom_agent: manualForm.nom_agent,
        prenom: manualForm.prenom,
        description: manualForm.description,
        categorie: manualForm.categorie,
        mission: manualForm.mission,
        role_crewai: manualForm.role_crewai,
        goal_crewai: manualForm.goal_crewai,
        backstory_crewai: manualForm.backstory_crewai,
        instructions: manualForm.instructions,
        limites: manualForm.limites,
        sources_donnees: manualForm.sources_donnees,
        allow_delegation: manualForm.allow_delegation,
        max_iter: manualForm.max_iter,
        max_rpm: manualForm.max_rpm,
        version: manualForm.version,
        usage_type: manualForm.usage_type,
        personality: {
          tone: manualForm.tone,
          personality_traits: manualForm.personality_traits,
          communication_style: manualForm.communication_style,
          expertise_domain: manualForm.expertise_domain,
        },
        tasks: editedTasks,
      };
      onAgentCreated(finalConfig);
      handleReset();
      onOpenChange(false);
      return;
    }
    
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
    setShowManualEdit(false);
    setManualForm({
      nom_agent: "",
      prenom: "",
      description: "",
      categorie: "assistant",
      mission: "",
      instructions: "",
      limites: "",
      sources_donnees: "",
      role_crewai: "",
      goal_crewai: "",
      backstory_crewai: "",
      tone: "",
      personality_traits: [],
      communication_style: "",
      expertise_domain: "",
      allow_delegation: false,
      max_iter: 15,
      max_rpm: null,
      version: "1.0",
      usage_type: "both",
      tools_crewai: [],
    });
    resetTranscript();
  };

  // Available tools list
  const AVAILABLE_TOOLS = [
    { id: "web_search", name: "Recherche Web", description: "Recherche d'informations sur internet" },
    { id: "file_reader", name: "Lecture de fichiers", description: "Lire et analyser des fichiers" },
    { id: "code_executor", name: "Exécution de code", description: "Exécuter du code Python" },
    { id: "email_sender", name: "Envoi d'emails", description: "Envoyer des emails automatiquement" },
    { id: "database_query", name: "Requêtes BDD", description: "Interroger des bases de données" },
    { id: "api_caller", name: "Appels API", description: "Appeler des APIs externes" },
    { id: "document_writer", name: "Rédaction documents", description: "Créer des documents structurés" },
    { id: "calculator", name: "Calculateur", description: "Effectuer des calculs complexes" },
    { id: "scraper", name: "Web Scraping", description: "Extraire des données de sites web" },
    { id: "scheduler", name: "Planificateur", description: "Planifier des tâches" },
  ];

  const toggleTool = (toolId: string) => {
    if (manualForm.tools_crewai.includes(toolId)) {
      setManualForm({
        ...manualForm,
        tools_crewai: manualForm.tools_crewai.filter(t => t !== toolId),
      });
    } else {
      setManualForm({
        ...manualForm,
        tools_crewai: [...manualForm.tools_crewai, toolId],
      });
    }
  };

  const togglePersonalityTrait = (trait: string) => {
    if (manualForm.personality_traits.includes(trait)) {
      setManualForm({
        ...manualForm,
        personality_traits: manualForm.personality_traits.filter(t => t !== trait),
      });
    } else {
      setManualForm({
        ...manualForm,
        personality_traits: [...manualForm.personality_traits, trait],
      });
    }
  };

  const quickPrompts = [
    "Créer un agent d'analyse de données",
    "Agent de rédaction de contenu",
    "Assistant de recherche",
    "Agent de support client"
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            {editingAgent ? `Modifier l'agent : ${editingAgent.nom_agent}` : "Créer un agent avec l'IA"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-1 overflow-hidden">
          {/* Chat Section */}
          <div className={cn(
            "flex flex-col transition-all duration-300",
            (agentConfig || showManualEdit) ? "w-1/2 border-r" : "w-full"
          )}>
            {/* Mode toggle for editing */}
            {!editingAgent && messages.length <= 1 && (
              <div className="px-4 py-2 border-b bg-muted/30">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-muted-foreground">Suggestions :</p>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => setShowManualEdit(!showManualEdit)}
                    className="text-xs"
                  >
                    {showManualEdit ? "Mode IA" : "Mode manuel"}
                  </Button>
                </div>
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
                          className="h-6 text-xs text-amber-700 dark:text-amber-300 hover:text-amber-800"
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
                        : editingAgent
                          ? "Demandez des modifications..."
                          : "Décrivez votre agent..."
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

          {/* Manual Edit Panel */}
          {showManualEdit && (
            <div className="w-1/2 flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b bg-blue-50 dark:bg-blue-950/20 flex items-center gap-2">
                <Bot className="w-4 h-4 text-blue-600" />
                <span className="text-sm font-medium text-blue-700 dark:text-blue-400">
                  {editingAgent ? "Modifier l'agent" : "Configuration manuelle"}
                </span>
                {!editingAgent && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="ml-auto"
                    onClick={handleReset}
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Réinitialiser
                  </Button>
                )}
              </div>

              <Tabs defaultValue="general" className="flex-1 flex flex-col overflow-hidden">
                <TabsList className="mx-4 mt-2 justify-start">
                  <TabsTrigger value="general" className="text-xs">
                    <Bot className="w-3 h-3 mr-1" />
                    Général
                  </TabsTrigger>
                  <TabsTrigger value="advanced" className="text-xs">
                    <Settings2 className="w-3 h-3 mr-1" />
                    Paramètres avancés
                  </TabsTrigger>
                  <TabsTrigger value="tools" className="text-xs">
                    <Wrench className="w-3 h-3 mr-1" />
                    Outils
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="general" className="flex-1 overflow-hidden m-0">
                  <ScrollArea className="h-full p-4">
                    <div className="space-y-4">
                      {/* Basic Info */}
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm">Identité de l'agent</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs">Prénom</Label>
                              <Input
                                value={manualForm.prenom}
                                onChange={(e) => setManualForm({ ...manualForm, prenom: e.target.value })}
                                placeholder="Ex: Sophie"
                                className="h-8 text-sm"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Nom / Fonction *</Label>
                              <Input
                                value={manualForm.nom_agent}
                                onChange={(e) => setManualForm({ ...manualForm, nom_agent: e.target.value })}
                                placeholder="Ex: Assistant Commercial"
                                className="h-8 text-sm"
                              />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Description</Label>
                            <Input
                              value={manualForm.description}
                              onChange={(e) => setManualForm({ ...manualForm, description: e.target.value })}
                              placeholder="Description courte..."
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Mission</Label>
                            <Input
                              value={manualForm.mission}
                              onChange={(e) => setManualForm({ ...manualForm, mission: e.target.value })}
                              placeholder="Mission principale..."
                              className="h-8 text-sm"
                            />
                          </div>
                        </CardContent>
                      </Card>

                      {/* CrewAI Config */}
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm">Configuration CrewAI</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="space-y-1">
                            <Label className="text-xs">Rôle</Label>
                            <Input
                              value={manualForm.role_crewai}
                              onChange={(e) => setManualForm({ ...manualForm, role_crewai: e.target.value })}
                              placeholder="Ex: Senior Research Analyst"
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Objectif / Goal</Label>
                            <Input
                              value={manualForm.goal_crewai}
                              onChange={(e) => setManualForm({ ...manualForm, goal_crewai: e.target.value })}
                              placeholder="Objectif principal..."
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Instructions</Label>
                            <textarea
                              value={manualForm.instructions}
                              onChange={(e) => setManualForm({ ...manualForm, instructions: e.target.value })}
                              placeholder="Instructions détaillées..."
                              className="w-full p-2 text-sm border rounded-md bg-background resize-none"
                              rows={3}
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <Label className="text-xs">Délégation autorisée</Label>
                            <Switch
                              checked={manualForm.allow_delegation}
                              onCheckedChange={(checked) => setManualForm({ ...manualForm, allow_delegation: checked })}
                            />
                          </div>
                        </CardContent>
                      </Card>

                      {/* Preview */}
                      {(manualForm.prenom || manualForm.nom_agent || manualForm.tone) && (
                        <Card className="bg-muted/50">
                          <CardHeader className="pb-2">
                            <CardTitle className="text-sm">Aperçu</CardTitle>
                          </CardHeader>
                          <CardContent className="text-xs space-y-1">
                            {manualForm.prenom && <p>👤 {manualForm.prenom} - {manualForm.nom_agent}</p>}
                            {manualForm.tone && <p>🗣️ {manualForm.tone}</p>}
                            {manualForm.expertise_domain && <p>🎯 {manualForm.expertise_domain}</p>}
                            {manualForm.personality_traits.length > 0 && (
                              <p>✨ {manualForm.personality_traits.map(t => t.split(" - ")[0]).join(", ")}</p>
                            )}
                            {manualForm.tools_crewai.length > 0 && (
                              <p>🔧 {manualForm.tools_crewai.length} outil(s) configuré(s)</p>
                            )}
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  </ScrollArea>
                </TabsContent>

                <TabsContent value="advanced" className="flex-1 overflow-hidden m-0">
                  <ScrollArea className="h-full p-4">
                    <div className="space-y-4">
                      {/* Personality */}
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-purple-500" />
                            Personnalité IA
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="space-y-1">
                            <Label className="text-xs">Ton de communication</Label>
                            <select
                              value={manualForm.tone}
                              onChange={(e) => setManualForm({ ...manualForm, tone: e.target.value })}
                              className="w-full h-8 px-2 text-sm border rounded-md bg-background"
                            >
                              <option value="">Sélectionner un ton</option>
                              {TONE_SUGGESTIONS.map((tone) => (
                                <option key={tone} value={tone}>{tone}</option>
                              ))}
                            </select>
                          </div>
                          
                          <div className="space-y-1">
                            <Label className="text-xs">Domaine d'expertise</Label>
                            <Input
                              value={manualForm.expertise_domain}
                              onChange={(e) => setManualForm({ ...manualForm, expertise_domain: e.target.value })}
                              placeholder="Ex: Marketing digital, Finance..."
                              className="h-8 text-sm"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label className="text-xs">Traits de personnalité</Label>
                            <div className="flex flex-wrap gap-1">
                              {PERSONALITY_SUGGESTIONS.map((trait) => {
                                const isSelected = manualForm.personality_traits.includes(trait);
                                return (
                                  <Badge
                                    key={trait}
                                    variant={isSelected ? "default" : "outline"}
                                    className={cn(
                                      "cursor-pointer text-xs transition-all",
                                      isSelected ? "bg-primary" : "hover:bg-primary/10"
                                    )}
                                    onClick={() => togglePersonalityTrait(trait)}
                                  >
                                    {isSelected && "✓ "}{trait.split(" - ")[0]}
                                  </Badge>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <Label className="text-xs">Style de communication</Label>
                            <Input
                              value={manualForm.communication_style}
                              onChange={(e) => setManualForm({ ...manualForm, communication_style: e.target.value })}
                              placeholder="Ex: Utilise des exemples concrets..."
                              className="h-8 text-sm"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label className="text-xs">Backstory</Label>
                            <textarea
                              value={manualForm.backstory_crewai}
                              onChange={(e) => setManualForm({ ...manualForm, backstory_crewai: e.target.value })}
                              placeholder="Histoire et contexte de l'agent..."
                              className="w-full p-2 text-sm border rounded-md bg-background resize-none"
                              rows={3}
                            />
                          </div>
                        </CardContent>
                      </Card>

                      {/* Advanced Settings */}
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm flex items-center gap-2">
                            <Settings2 className="w-4 h-4 text-muted-foreground" />
                            Paramètres techniques
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs">Max Itérations</Label>
                              <Input
                                type="number"
                                value={manualForm.max_iter}
                                onChange={(e) => setManualForm({ ...manualForm, max_iter: parseInt(e.target.value) || 15 })}
                                className="h-8 text-sm"
                                min={1}
                                max={100}
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Max RPM</Label>
                              <Input
                                type="number"
                                value={manualForm.max_rpm || ""}
                                onChange={(e) => setManualForm({ ...manualForm, max_rpm: e.target.value ? parseInt(e.target.value) : null })}
                                placeholder="Illimité"
                                className="h-8 text-sm"
                                min={1}
                              />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Limites</Label>
                            <textarea
                              value={manualForm.limites}
                              onChange={(e) => setManualForm({ ...manualForm, limites: e.target.value })}
                              placeholder="Ce que l'agent ne doit pas faire..."
                              className="w-full p-2 text-sm border rounded-md bg-background resize-none"
                              rows={2}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Sources de données</Label>
                            <textarea
                              value={manualForm.sources_donnees}
                              onChange={(e) => setManualForm({ ...manualForm, sources_donnees: e.target.value })}
                              placeholder="Les sources de données accessibles..."
                              className="w-full p-2 text-sm border rounded-md bg-background resize-none"
                              rows={2}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Type d'usage</Label>
                            <select
                              value={manualForm.usage_type}
                              onChange={(e) => setManualForm({ ...manualForm, usage_type: e.target.value as "internal" | "client" | "both" })}
                              className="w-full h-8 px-2 text-sm border rounded-md bg-background"
                            >
                              <option value="both">Interne + Client</option>
                              <option value="internal">Interne uniquement</option>
                              <option value="client">Client uniquement</option>
                            </select>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </ScrollArea>
                </TabsContent>

                <TabsContent value="tools" className="flex-1 overflow-hidden m-0">
                  <ScrollArea className="h-full p-4">
                    <div className="space-y-4">
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm flex items-center gap-2">
                            <Wrench className="w-4 h-4 text-orange-500" />
                            Outils disponibles
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-xs text-muted-foreground mb-4">
                            Sélectionnez les outils que cet agent pourra utiliser lors de ses tâches.
                          </p>
                          <div className="space-y-2">
                            {AVAILABLE_TOOLS.map((tool) => {
                              const isSelected = manualForm.tools_crewai.includes(tool.id);
                              return (
                                <div 
                                  key={tool.id}
                                  className={cn(
                                    "flex items-center justify-between p-3 border rounded-lg cursor-pointer transition-all",
                                    isSelected 
                                      ? "border-primary bg-primary/5" 
                                      : "hover:bg-muted/50"
                                  )}
                                  onClick={() => toggleTool(tool.id)}
                                >
                                  <div className="flex items-center gap-3">
                                    <div className={cn(
                                      "w-8 h-8 rounded-lg flex items-center justify-center",
                                      isSelected ? "bg-primary/10" : "bg-muted"
                                    )}>
                                      <Wrench className={cn(
                                        "w-4 h-4",
                                        isSelected ? "text-primary" : "text-muted-foreground"
                                      )} />
                                    </div>
                                    <div>
                                      <p className="text-sm font-medium">{tool.name}</p>
                                      <p className="text-xs text-muted-foreground">{tool.description}</p>
                                    </div>
                                  </div>
                                  <Switch
                                    checked={isSelected}
                                    onCheckedChange={() => toggleTool(tool.id)}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </CardContent>
                      </Card>

                      {manualForm.tools_crewai.length > 0 && (
                        <Card className="bg-muted/50">
                          <CardHeader className="pb-2">
                            <CardTitle className="text-sm">Outils sélectionnés ({manualForm.tools_crewai.length})</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="flex flex-wrap gap-2">
                              {manualForm.tools_crewai.map((toolId) => {
                                const tool = AVAILABLE_TOOLS.find(t => t.id === toolId);
                                return (
                                  <Badge 
                                    key={toolId} 
                                    variant="default"
                                    className="cursor-pointer"
                                    onClick={() => toggleTool(toolId)}
                                  >
                                    {tool?.name || toolId}
                                    <span className="ml-1 opacity-60">×</span>
                                  </Badge>
                                );
                              })}
                            </div>
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  </ScrollArea>
                </TabsContent>
              </Tabs>

              <div className="p-4 border-t">
                <Button 
                  className="w-full" 
                  onClick={handleSaveAgent}
                  disabled={!manualForm.nom_agent.trim()}
                >
                  <Save className="w-4 h-4 mr-2" />
                  {editingAgent ? "Mettre à jour l'agent" : "Créer l'agent"}
                </Button>
              </div>
            </div>
          )}

          {/* Agent Config Preview from AI */}
          {agentConfig && !showManualEdit && (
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
