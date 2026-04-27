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
  Wrench,
  Plug,
  Mail,
  CreditCard,
  Database,
  Globe,
  FileText,
  X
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
  tools?: AgentTool[];
  tasks: AgentTask[];
}

interface PartialAgentConfig {
  completion_percent: number;
  nom_agent: string | null;
  prenom: string | null;
  domain: string | null;
  mission: string | null;
  role_crewai: string | null;
  goal_crewai: string | null;
  backstory_crewai?: string | null;
  instructions?: string | null;
  tools_suggested: string[];
  next_questions: string[];
  ready_to_create: boolean;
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

const MAX_RETRY_TIME = 5 * 60 * 1000;
const RETRY_INTERVAL = 10 * 1000;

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

// Liste complète des outils disponibles avec catégories
const AVAILABLE_TOOLS: AgentTool[] = [
  // Email
  { id: "gmail", nom: "Gmail", type: "integration", requires_config: true, config_keys: ["GMAIL_API_KEY", "GMAIL_CLIENT_ID"] },
  { id: "outlook", nom: "Outlook", type: "integration", requires_config: true, config_keys: ["OUTLOOK_CLIENT_ID", "OUTLOOK_CLIENT_SECRET"] },
  // CRM
  { id: "hubspot", nom: "HubSpot", type: "integration", requires_config: true, config_keys: ["HUBSPOT_API_KEY"] },
  { id: "salesforce", nom: "Salesforce", type: "integration", requires_config: true, config_keys: ["SALESFORCE_CLIENT_ID", "SALESFORCE_CLIENT_SECRET"] },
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
  { id: "file_reader", nom: "Lecture de fichiers", type: "interne", requires_config: false },
  { id: "code_executor", nom: "Exécution de code", type: "interne", requires_config: false },
  { id: "database_query", nom: "Requêtes BDD", type: "interne", requires_config: false },
  { id: "api_caller", nom: "Appels API", type: "interne", requires_config: false },
  { id: "scraper", nom: "Web Scraping", type: "interne", requires_config: false },
  { id: "document_writer", nom: "Rédaction documents", type: "interne", requires_config: false },
  { id: "calculator", nom: "Calculateur", type: "interne", requires_config: false },
];

// Groupes d'outils pour l'affichage
const TOOL_CATEGORIES = {
  email: { label: "Email", icon: Mail, tools: ["gmail", "outlook"] },
  crm: { label: "CRM", icon: Database, tools: ["hubspot", "salesforce", "pipedrive"] },
  finance: { label: "Finance", icon: CreditCard, tools: ["qonto", "stripe", "quickbooks", "pennylane"] },
  productivity: { label: "Productivité", icon: FileText, tools: ["notion", "slack", "google_drive", "trello", "asana"] },
  technical: { label: "Technique", icon: Wrench, tools: ["web_search", "file_reader", "code_executor", "database_query", "api_caller", "scraper", "document_writer", "calculator"] },
};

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
  const [partialConfig, setPartialConfig] = useState<PartialAgentConfig | null>(null);
  const [editedTasks, setEditedTasks] = useState<AgentTask[]>([]);
  const [editedTools, setEditedTools] = useState<AgentTool[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");
  const [serverStarting, setServerStarting] = useState(false);
  const [startupProgress, setStartupProgress] = useState(0);
  const [startupMessage, setStartupMessage] = useState("");
  const [showManualEdit, setShowManualEdit] = useState(false);
  const [conversationStep, setConversationStep] = useState(0);
  const [showLivePreview, setShowLivePreview] = useState(true);
  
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
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
      setMessages([{
        role: "assistant",
        content: `📝 Vous modifiez l'agent **${editingAgent.nom_agent}**. Vous pouvez:\n\n1. **Modifier manuellement** les champs dans le panneau de droite\n2. **Me demander** des améliorations : "Rends le ton plus formel", "Ajoute une expertise en marketing", etc.\n\nQue souhaitez-vous modifier ?`
      }]);
    } else if (open && !editingAgent && messages.length === 0) {
      setMessages([{
        role: "assistant",
        content: "👋 Bonjour ! Je vais vous aider à créer un agent IA performant. Pour commencer, décrivez-moi :\n\n1. **Le contexte métier** : dans quel domaine l'agent va-t-il travailler ?\n2. **L'objectif principal** : que doit-il accomplir ?\n3. **Les utilisateurs** : qui va interagir avec cet agent ?\n\nPar exemple : « Je veux un agent qui analyse les retours clients et génère des rapports de satisfaction pour notre équipe marketing. »"
      }]);
    }
  }, [open, editingAgent]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Update edited tasks and tools when agent config changes
  useEffect(() => {
    if (agentConfig) {
      setEditedTasks(agentConfig.tasks || []);
      setEditedTools(agentConfig.tools || []);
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
      // Prepare editing agent data if in edit mode
      const editingAgentData = editingAgent ? {
        id: editingAgent.id,
        nom_agent: editingAgent.nom_agent,
        prenom: editingAgent.prenom,
        description: editingAgent.description,
        mission: editingAgent.mission,
        role_crewai: editingAgent.role_crewai,
        goal_crewai: editingAgent.goal_crewai,
        backstory_crewai: editingAgent.backstory_crewai,
        instructions: editingAgent.instructions,
        limites: editingAgent.limites,
        tools_crewai: (editingAgent.config_crewai as any)?.tools_crewai || [],
        tasks: [],
      } : null;

      const { data, error } = await supabase.functions.invoke("ai-agent-designer", {
        body: {
          message: userMessage,
          history: currentHistory,
          previousPartialConfig: partialConfig,
          editingAgent: editingAgentData
        }
      });

      if (error) throw error;

      // Check if server is starting
      if (data.serverStarting) {
        const elapsed = Date.now() - startTimeRef.current;
        
        if (elapsed >= MAX_RETRY_TIME) {
          setServerStarting(false);
          setIsLoading(false);
          toast.error("Le serveur IA n'a pas pu démarrer dans le temps imparti");
          setMessages(prev => [...prev, {
            role: "assistant",
            content: "⚠️ Le serveur IA n'a pas pu démarrer. Veuillez réessayer plus tard ou contacter le support."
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

      // Server is ready, process response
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

        // If agent config was extracted, save it
        if (data.agentConfig) {
          setAgentConfig(data.agentConfig);
          setPartialConfig(null); // Clear partial when full config is ready
          toast.success("Configuration d'agent complète ! Vous pouvez créer l'agent.");
        }
        
        // If partial config was extracted, update live preview
        if (data.partialConfig && !data.agentConfig) {
          setPartialConfig(data.partialConfig);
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

  const toggleEditedTool = (toolId: string) => {
    const existingTool = editedTools.find(t => t.id === toolId);
    if (existingTool) {
      setEditedTools(prev => prev.filter(t => t.id !== toolId));
    } else {
      const toolDef = AVAILABLE_TOOLS.find(t => t.id === toolId);
      if (toolDef) {
        setEditedTools(prev => [...prev, toolDef]);
      }
    }
  };

  const handleSaveAgent = () => {
    // If using manual edit mode, build config from form
    if (showManualEdit) {
      const selectedTools = AVAILABLE_TOOLS.filter(t => manualForm.tools_crewai.includes(t.id));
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
        tools: selectedTools,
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
      tasks: editedTasks,
      tools: editedTools,
    };

    onAgentCreated(finalConfig);
    handleReset();
    onOpenChange(false);
  };

  const handleReset = () => {
    setMessages([]);
    setAgentConfig(null);
    setPartialConfig(null);
    setEditedTasks([]);
    setEditedTools([]);
    setInput("");
    setSelectedTeamId("");
    setShowManualEdit(false);
    setShowLivePreview(true);
    setConversationStep(0);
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
    "Un agent pour analyser des données clients",
    "Un assistant pour la rédaction de contenus",
    "Un agent de support client automatisé",
    "Un agent pour gérer les emails et calendrier"
  ];

  const getToolIcon = (toolId: string) => {
    for (const [key, cat] of Object.entries(TOOL_CATEGORIES)) {
      if (cat.tools.includes(toolId)) {
        const Icon = cat.icon;
        return <Icon className="w-3 h-3" />;
      }
    }
    return <Plug className="w-3 h-3" />;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle className="flex items-center gap-2 flex-wrap">
            <Sparkles className="w-5 h-5 text-primary" />
            {editingAgent ? `Modifier l'agent : ${editingAgent.nom_agent}` : "Créer un agent avec l'IA"}
            {partialConfig && !agentConfig && (
              <Badge variant="secondary" className="ml-2">
                {partialConfig.completion_percent}% complété
              </Badge>
            )}
            {agentConfig && (
              <Badge variant="default" className="ml-2 bg-green-600">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Prêt à créer
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-1 overflow-hidden">
          {/* Chat Section */}
          <div className={cn(
            "flex flex-col transition-all duration-300",
            (agentConfig || showManualEdit || (partialConfig && showLivePreview)) ? "w-1/2 border-r" : "w-full"
          )}>
            {/* Mode toggle for editing */}
            {!editingAgent && messages.length <= 1 && (
              <div className="px-4 py-2 border-b bg-muted/30">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-muted-foreground">Suggestions rapides :</p>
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
                    Avancé
                  </TabsTrigger>
                  <TabsTrigger value="tools" className="text-xs">
                    <Plug className="w-3 h-3 mr-1" />
                    Outils
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="general" className="flex-1 overflow-hidden m-0">
                  <ScrollArea className="h-full p-4">
                    <div className="space-y-4">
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
                    </div>
                  </ScrollArea>
                </TabsContent>

                <TabsContent value="advanced" className="flex-1 overflow-hidden m-0">
                  <ScrollArea className="h-full p-4">
                    <div className="space-y-4">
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
                      {Object.entries(TOOL_CATEGORIES).map(([key, category]) => {
                        const CategoryIcon = category.icon;
                        const categoryTools = AVAILABLE_TOOLS.filter(t => category.tools.includes(t.id));
                        
                        return (
                          <Card key={key}>
                            <CardHeader className="pb-2">
                              <CardTitle className="text-sm flex items-center gap-2">
                                <CategoryIcon className="w-4 h-4" />
                                {category.label}
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="grid grid-cols-2 gap-2">
                                {categoryTools.map((tool) => {
                                  const isSelected = manualForm.tools_crewai.includes(tool.id);
                                  return (
                                    <div 
                                      key={tool.id}
                                      className={cn(
                                        "flex items-center justify-between p-2 border rounded-lg cursor-pointer transition-all",
                                        isSelected 
                                          ? "border-primary bg-primary/5" 
                                          : "hover:bg-muted/50"
                                      )}
                                      onClick={() => toggleTool(tool.id)}
                                    >
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-medium">{tool.nom}</span>
                                        {tool.requires_config && (
                                          <Badge variant="outline" className="text-[10px] px-1">API</Badge>
                                        )}
                                      </div>
                                      <Switch
                                        checked={isSelected}
                                        onCheckedChange={() => toggleTool(tool.id)}
                                        className="scale-75"
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}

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
                                    className="cursor-pointer gap-1"
                                    onClick={() => toggleTool(toolId)}
                                  >
                                    {getToolIcon(toolId)}
                                    {tool?.nom || toolId}
                                    <X className="w-3 h-3 ml-1" />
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

          {/* Live Preview Panel - Shows partial config during conversation */}
          {partialConfig && !agentConfig && !showManualEdit && showLivePreview && (
            <div className="w-1/2 flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b bg-blue-50 dark:bg-blue-950/20 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600 animate-pulse" />
                <span className="text-sm font-medium text-blue-700 dark:text-blue-400">
                  Template en construction
                </span>
                <Badge variant="outline" className="ml-2">
                  {partialConfig.completion_percent}%
                </Badge>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="ml-auto"
                  onClick={() => setShowLivePreview(false)}
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>

              <ScrollArea className="flex-1 p-4">
                <div className="space-y-4">
                  {/* Progress */}
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Progress value={partialConfig.completion_percent} className="flex-1 h-2" />
                        <span className="text-xs text-muted-foreground">
                          {partialConfig.completion_percent}%
                        </span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs text-muted-foreground">
                      <p>
                        {partialConfig.completion_percent < 40 && "📋 Définition du rôle et de la mission..."}
                        {partialConfig.completion_percent >= 40 && partialConfig.completion_percent < 60 && "🔧 Configuration des outils et intégrations..."}
                        {partialConfig.completion_percent >= 60 && partialConfig.completion_percent < 80 && "🛡️ Définition de la gouvernance..."}
                        {partialConfig.completion_percent >= 80 && "✅ Finalisation de la configuration..."}
                      </p>
                    </CardContent>
                  </Card>

                  {/* Collected Info */}
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Bot className="w-4 h-4" />
                        Informations collectées
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {partialConfig.nom_agent && (
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3 h-3 text-green-500" />
                          <span className="text-xs">
                            <span className="text-muted-foreground">Nom :</span> {partialConfig.prenom} {partialConfig.nom_agent}
                          </span>
                        </div>
                      )}
                      {partialConfig.domain && (
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3 h-3 text-green-500" />
                          <span className="text-xs">
                            <span className="text-muted-foreground">Domaine :</span> 
                            <Badge variant="secondary" className="ml-1">{partialConfig.domain}</Badge>
                          </span>
                        </div>
                      )}
                      {partialConfig.mission && (
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-3 h-3 text-green-500 mt-0.5" />
                          <span className="text-xs">
                            <span className="text-muted-foreground">Mission :</span> {partialConfig.mission}
                          </span>
                        </div>
                      )}
                      {partialConfig.role_crewai && (
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-3 h-3 text-green-500 mt-0.5" />
                          <span className="text-xs">
                            <span className="text-muted-foreground">Rôle :</span> {partialConfig.role_crewai}
                          </span>
                        </div>
                      )}
                      {partialConfig.goal_crewai && (
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-3 h-3 text-green-500 mt-0.5" />
                          <span className="text-xs">
                            <span className="text-muted-foreground">Objectif :</span> {partialConfig.goal_crewai}
                          </span>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Suggested Tools */}
                  {partialConfig.tools_suggested && partialConfig.tools_suggested.length > 0 && (
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2">
                          <Plug className="w-4 h-4" />
                          Outils suggérés
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex flex-wrap gap-1">
                          {partialConfig.tools_suggested.map((toolId, idx) => {
                            const tool = AVAILABLE_TOOLS.find(t => t.id === toolId);
                            return (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {getToolIcon(toolId)}
                                <span className="ml-1">{tool?.nom || toolId}</span>
                              </Badge>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Next Questions */}
                  {partialConfig.next_questions && partialConfig.next_questions.length > 0 && (
                    <Card className="bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2 text-amber-700 dark:text-amber-400">
                          <ListChecks className="w-4 h-4" />
                          Questions restantes
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-1">
                          {partialConfig.next_questions.map((q, idx) => (
                            <li key={idx} className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
                              <span className="text-amber-500">•</span>
                              {q}
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </ScrollArea>

              {/* Early Create Button - visible when ready_to_create is true */}
              {partialConfig.ready_to_create && (
                <div className="p-4 border-t bg-green-50 dark:bg-green-950/20">
                  <p className="text-xs text-green-700 dark:text-green-400 mb-2 text-center">
                    ✨ Vous avez fourni assez d'informations pour créer l'agent
                  </p>
                  <Button 
                    className="w-full" 
                    onClick={() => {
                      // Create agent from partial config
                      const quickConfig: AgentDesign = {
                        nom_agent: partialConfig.nom_agent || "Nouvel Agent",
                        prenom: partialConfig.prenom || undefined,
                        mission: partialConfig.mission || "",
                        role_crewai: partialConfig.role_crewai || "",
                        goal_crewai: partialConfig.goal_crewai || "",
                        backstory_crewai: partialConfig.backstory_crewai || `Agent spécialisé en ${partialConfig.domain || "assistance"}, configuré pour accomplir la mission: ${partialConfig.mission || "aide générale"}.`,
                        instructions: partialConfig.instructions || `Tu es ${partialConfig.prenom || "un assistant"}, ${partialConfig.role_crewai || "expert"}. Ta mission est de ${partialConfig.goal_crewai || "aider l'utilisateur"}.`,
                        allow_delegation: true,
                        tools: partialConfig.tools_suggested?.map(id => {
                          const tool = AVAILABLE_TOOLS.find(t => t.id === id);
                          return tool || { id, nom: id, type: "interne" as const, requires_config: false };
                        }) || [],
                        tasks: [],
                      };
                      onAgentCreated(quickConfig);
                      handleReset();
                      onOpenChange(false);
                    }}
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Créer maintenant (version rapide)
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Agent Config Preview from AI */}
          {agentConfig && !showManualEdit && (
            <div className="w-1/2 flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b bg-green-50 dark:bg-green-950/20 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                <span className="text-sm font-medium text-green-700 dark:text-green-400">
                  Configuration détectée - {agentConfig.prenom} {agentConfig.nom_agent}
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
                        {agentConfig.prenom && `${agentConfig.prenom} - `}{agentConfig.nom_agent}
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

                  {/* Tools */}
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Plug className="w-4 h-4" />
                        Outils et intégrations ({editedTools.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {editedTools.length > 0 ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-2">
                            {editedTools.map((tool) => (
                              <Badge 
                                key={tool.id} 
                                variant="default"
                                className="cursor-pointer gap-1"
                                onClick={() => toggleEditedTool(tool.id)}
                              >
                                {getToolIcon(tool.id)}
                                {tool.nom}
                                {tool.requires_config && (
                                  <span className="opacity-60 text-[10px]">(API)</span>
                                )}
                                <X className="w-3 h-3 ml-1" />
                              </Badge>
                            ))}
                          </div>
                          <Separator className="my-2" />
                          <p className="text-xs text-muted-foreground">Cliquez pour retirer un outil. Ajoutez-en via les catégories ci-dessous :</p>
                          <div className="flex flex-wrap gap-1">
                            {AVAILABLE_TOOLS.filter(t => !editedTools.find(et => et.id === t.id)).slice(0, 10).map((tool) => (
                              <Badge 
                                key={tool.id} 
                                variant="outline"
                                className="cursor-pointer text-xs hover:bg-primary/10"
                                onClick={() => toggleEditedTool(tool.id)}
                              >
                                + {tool.nom}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs text-muted-foreground mb-2">Aucun outil détecté. Ajoutez-en :</p>
                          <div className="flex flex-wrap gap-1">
                            {AVAILABLE_TOOLS.slice(0, 12).map((tool) => (
                              <Badge 
                                key={tool.id} 
                                variant="outline"
                                className="cursor-pointer text-xs hover:bg-primary/10"
                                onClick={() => toggleEditedTool(tool.id)}
                              >
                                + {tool.nom}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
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
                  Créer l'agent
                </Button>
              </div>
            </div>
          )}
        </div>

        {!agentConfig && !showManualEdit && !partialConfig && (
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
