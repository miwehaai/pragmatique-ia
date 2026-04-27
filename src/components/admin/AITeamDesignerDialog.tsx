import { useState, useRef, useEffect, useCallback, useMemo } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { VoiceInputButton } from "@/components/ui/voice-input-button";
import { useElevenLabsSTT } from "@/hooks/useElevenLabsSTT";
import { useTeamComposition, canRemoveAgent } from "@/hooks/useTeamComposition";
import { AgentTypeSelector, AgentTypeBadge } from "@/components/admin/AgentTypeSelector";
import { TeamCompositionValidator } from "@/components/admin/TeamCompositionValidator";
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
  ChevronUp,
  Settings2,
  Plus,
  Trash2,
  Crown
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
  agent_type: "orchestrator" | "specialist";
}

interface TeamDesign {
  id?: string;
  nom: string;
  description: string;
  objectif: string;
  process: "sequential" | "hierarchical";
  use_memory: boolean;
  usage_type: "interne" | "externe" | "mixte";
  agents: TeamAgent[];
}

interface ExistingTeam {
  id: string;
  nom: string;
  description?: string | null;
  objectif?: string | null;
  process?: string | null;
  use_memory?: boolean | null;
  usage_type?: string | null;
  agents?: TeamAgent[];
}

interface AITeamDesignerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTeamCreated: (team: TeamDesign) => void;
  editingTeam?: ExistingTeam | null;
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
  { id: "document_writer", nom: "Rédaction documents", type: "interne", requires_config: false },
  { id: "calculator", nom: "Calculateur", type: "interne", requires_config: false },
];

// Groupes d'outils
const TOOL_CATEGORIES = {
  email: { label: "Email", icon: Mail, tools: ["gmail", "outlook"] },
  crm: { label: "CRM", icon: Database, tools: ["hubspot", "salesforce", "pipedrive"] },
  finance: { label: "Finance", icon: CreditCard, tools: ["qonto", "stripe", "quickbooks", "pennylane"] },
  productivity: { label: "Productivité", icon: FileText, tools: ["notion", "slack", "google_drive", "trello", "asana"] },
  technical: { label: "Technique", icon: Wrench, tools: ["web_search", "file_reader", "code_executor", "database_query", "api_caller", "scraper", "document_writer", "calculator"] },
};

export function AITeamDesignerDialog({ 
  open, 
  onOpenChange, 
  onTeamCreated,
  editingTeam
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
  const [showManualEdit, setShowManualEdit] = useState(false);
  const [selectedAgentIndex, setSelectedAgentIndex] = useState(0);
  
  // Manual edit form state
  const [manualForm, setManualForm] = useState({
    nom: "",
    description: "",
    objectif: "",
    process: "sequential" as "sequential" | "hierarchical",
    use_memory: true,
    usage_type: "interne" as "interne" | "externe" | "mixte",
  });
  
  const [manualAgents, setManualAgents] = useState<TeamAgent[]>([{
    nom_agent: "Orchestrateur",
    prenom: "",
    role_crewai: "Coordinateur d'équipe",
    goal_crewai: "Analyser les demandes et coordonner les spécialistes",
    backstory_crewai: "",
    instructions: "",
    allow_delegation: true,
    tools: [],
    tasks: [],
    agent_type: "orchestrator"
  }]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startTimeRef = useRef<number>(0);

  // Team composition validation
  const teamComposition = useTeamComposition(
    manualAgents.map(a => ({ nom_agent: a.nom_agent, agent_type: a.agent_type }))
  );

  // Voice to text hook (ElevenLabs)
  const { isListening, isSupported, isConnecting, toggleListening, resetTranscript } = useElevenLabsSTT({
    onResult: (text) => {
      setInput(prev => prev + (prev ? ' ' : '') + text);
    }
  });

  // Initialize with editing team data
  useEffect(() => {
    if (open && editingTeam) {
      setManualForm({
        nom: editingTeam.nom || "",
        description: editingTeam.description || "",
        objectif: editingTeam.objectif || "",
        process: (editingTeam.process as "sequential" | "hierarchical") || "sequential",
        use_memory: editingTeam.use_memory ?? true,
        usage_type: (editingTeam.usage_type as "interne" | "externe" | "mixte") || "interne",
      });
      if (editingTeam.agents && editingTeam.agents.length > 0) {
        setManualAgents(editingTeam.agents);
      }
      setShowManualEdit(true);
      setMessages([{
        role: "assistant",
        content: `📝 Vous modifiez l'équipe **${editingTeam.nom}**. Vous pouvez:\n\n1. **Modifier manuellement** les champs dans le panneau de droite\n2. **Me demander** des améliorations : "Ajoute un agent de support", "Optimise le workflow", etc.\n\nQue souhaitez-vous modifier ?`
      }]);
    } else if (open && !editingTeam && messages.length === 0) {
      setMessages([{
        role: "assistant",
        content: "👋 Bonjour ! Je vais vous aider à créer une équipe IA complète. Pour commencer, décrivez-moi :\n\n1. **L'objectif global** : que doit accomplir cette équipe ?\n2. **Le contexte métier** : quel est le domaine d'activité ?\n3. **Les utilisateurs** : qui va interagir avec cette équipe ?\n\nPar exemple : « Je veux une équipe qui gère le processus de recrutement : tri des CV, analyse des candidatures et suivi des candidats pour notre service RH. »"
      }]);
    }
  }, [open, editingTeam]);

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
      // Prepare editing team data if in edit mode
      const editingTeamData = editingTeam ? {
        id: editingTeam.id,
        nom: editingTeam.nom,
        description: editingTeam.description,
        objectif: editingTeam.objectif,
        process: editingTeam.process,
        use_memory: editingTeam.use_memory,
        usage_type: editingTeam.usage_type,
        agents: editingTeam.agents || manualAgents,
      } : null;

      const { data, error } = await supabase.functions.invoke("ai-team-designer", {
        body: {
          message: userMessage,
          history: currentHistory,
          editingTeam: editingTeamData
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

  // Manual mode functions
  const toggleManualAgentTool = (agentIndex: number, toolId: string) => {
    setManualAgents(prev => prev.map((agent, ai) => {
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

  const addManualAgent = (type: "orchestrator" | "specialist" = "specialist") => {
    const newIndex = manualAgents.length;
    const isOrchestrator = type === "orchestrator";
    setManualAgents(prev => [...prev, {
      nom_agent: isOrchestrator ? "Orchestrateur" : `Spécialiste ${prev.filter(a => a.agent_type === "specialist").length + 1}`,
      prenom: "",
      role_crewai: isOrchestrator ? "Coordinateur d'équipe" : "",
      goal_crewai: isOrchestrator ? "Analyser les demandes et coordonner les spécialistes" : "",
      backstory_crewai: "",
      instructions: "",
      allow_delegation: isOrchestrator,
      tools: [],
      tasks: [],
      agent_type: type
    }]);
    setSelectedAgentIndex(newIndex);
  };

  const removeManualAgent = (index: number) => {
    const agentToRemove = manualAgents[index];
    const { canRemove, reason } = canRemoveAgent(
      manualAgents.map(a => ({ nom_agent: a.nom_agent, agent_type: a.agent_type })),
      { nom_agent: agentToRemove.nom_agent, agent_type: agentToRemove.agent_type }
    );
    
    if (!canRemove) {
      toast.error(reason || "Impossible de retirer cet agent");
      return;
    }
    
    setManualAgents(prev => prev.filter((_, i) => i !== index));
    if (selectedAgentIndex >= index && selectedAgentIndex > 0) {
      setSelectedAgentIndex(selectedAgentIndex - 1);
    }
  };

  const updateManualAgent = (index: number, field: keyof TeamAgent, value: any) => {
    setManualAgents(prev => prev.map((agent, i) => 
      i === index ? { ...agent, [field]: value } : agent
    ));
  };

  const addManualTask = (agentIndex: number) => {
    setManualAgents(prev => prev.map((agent, i) => 
      i === agentIndex 
        ? {
            ...agent,
            tasks: [...agent.tasks, {
              nom_task: `Tâche ${agent.tasks.length + 1}`,
              description: "",
              expected_output: "",
              human_input: false
            }]
          }
        : agent
    ));
  };

  const removeManualTask = (agentIndex: number, taskIndex: number) => {
    setManualAgents(prev => prev.map((agent, i) => 
      i === agentIndex 
        ? { ...agent, tasks: agent.tasks.filter((_, ti) => ti !== taskIndex) }
        : agent
    ));
  };

  const updateManualTask = (agentIndex: number, taskIndex: number, field: keyof AgentTask, value: any) => {
    setManualAgents(prev => prev.map((agent, ai) => 
      ai === agentIndex 
        ? {
            ...agent,
            tasks: agent.tasks.map((task, ti) => 
              ti === taskIndex ? { ...task, [field]: value } : task
            )
          }
        : agent
    ));
  };

  const handleSaveTeam = () => {
    // If using manual edit mode
    if (showManualEdit) {
      // Validate composition before saving
      if (!teamComposition.isValid) {
        toast.error(teamComposition.errors[0] || "Composition d'équipe invalide");
        return;
      }
      
      const finalConfig: TeamDesign = {
        id: editingTeam?.id,
        nom: manualForm.nom,
        description: manualForm.description,
        objectif: manualForm.objectif,
        process: manualForm.process,
        use_memory: manualForm.use_memory,
        usage_type: manualForm.usage_type,
        agents: manualAgents
      };
      onTeamCreated(finalConfig);
      handleReset();
      onOpenChange(false);
      return;
    }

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
    setShowManualEdit(false);
    setSelectedAgentIndex(0);
    setManualForm({
      nom: "",
      description: "",
      objectif: "",
      process: "sequential",
      use_memory: true,
      usage_type: "interne",
    });
    setManualAgents([{
      nom_agent: "Orchestrateur",
      prenom: "",
      role_crewai: "Coordinateur d'équipe",
      goal_crewai: "Analyser les demandes et coordonner les spécialistes",
      backstory_crewai: "",
      instructions: "",
      allow_delegation: true,
      tools: [],
      tasks: [],
      agent_type: "orchestrator"
    }]);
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

  const currentAgent = manualAgents[selectedAgentIndex];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            {editingTeam ? `Modifier l'équipe : ${editingTeam.nom}` : "Créer une équipe IA"}
            {conversationStep > 0 && !teamConfig && !showManualEdit && (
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
            (teamConfig || showManualEdit) ? "w-1/2 border-r" : "w-full"
          )}>
            {/* Mode toggle */}
            {!editingTeam && messages.length <= 1 && (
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
                        : editingTeam
                          ? "Demandez des modifications..."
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

          {/* Manual Edit Panel */}
          {showManualEdit && (
            <div className="w-1/2 flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b bg-blue-50 dark:bg-blue-950/20 flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <span className="text-sm font-medium text-blue-700 dark:text-blue-400">
                  {editingTeam ? "Modifier l'équipe" : "Configuration manuelle"}
                </span>
                {!editingTeam && (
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
                    <Users className="w-3 h-3 mr-1" />
                    Équipe
                  </TabsTrigger>
                  <TabsTrigger value="agents" className="text-xs">
                    <Bot className="w-3 h-3 mr-1" />
                    Agents ({manualAgents.length})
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
                          <CardTitle className="text-sm">Informations de l'équipe</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="space-y-1">
                            <Label className="text-xs">Nom de l'équipe *</Label>
                            <Input
                              value={manualForm.nom}
                              onChange={(e) => setManualForm({ ...manualForm, nom: e.target.value })}
                              placeholder="Ex: Équipe Support Client"
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Description</Label>
                            <textarea
                              value={manualForm.description}
                              onChange={(e) => setManualForm({ ...manualForm, description: e.target.value })}
                              placeholder="Description de l'équipe..."
                              className="w-full p-2 text-sm border rounded-md bg-background resize-none"
                              rows={2}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Objectif</Label>
                            <textarea
                              value={manualForm.objectif}
                              onChange={(e) => setManualForm({ ...manualForm, objectif: e.target.value })}
                              placeholder="Objectif principal de l'équipe..."
                              className="w-full p-2 text-sm border rounded-md bg-background resize-none"
                              rows={2}
                            />
                          </div>
                        </CardContent>
                      </Card>

                      {/* Team Composition Validator */}
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm flex items-center gap-2">
                            <Users className="w-4 h-4 text-muted-foreground" />
                            Composition de l'équipe
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <TeamCompositionValidator composition={teamComposition} />
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm flex items-center gap-2">
                            <Settings2 className="w-4 h-4 text-muted-foreground" />
                            Configuration
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="space-y-1">
                            <Label className="text-xs">Mode de travail</Label>
                            <Select 
                              value={manualForm.process} 
                              onValueChange={(value: "sequential" | "hierarchical") => setManualForm({ ...manualForm, process: value })}
                            >
                              <SelectTrigger className="h-8 text-sm">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="sequential">Séquentiel</SelectItem>
                                <SelectItem value="hierarchical">Hiérarchique</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Type d'usage</Label>
                            <Select 
                              value={manualForm.usage_type} 
                              onValueChange={(value: "interne" | "externe" | "mixte") => setManualForm({ ...manualForm, usage_type: value })}
                            >
                              <SelectTrigger className="h-8 text-sm">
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
                          <div className="flex items-center justify-between">
                            <Label className="text-xs">Mémoire partagée</Label>
                            <Switch
                              checked={manualForm.use_memory}
                              onCheckedChange={(checked) => setManualForm({ ...manualForm, use_memory: checked })}
                            />
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </ScrollArea>
                </TabsContent>

                <TabsContent value="agents" className="flex-1 overflow-hidden m-0">
                  <div className="flex flex-col h-full">
                    {/* Agent selector */}
                    <div className="px-4 py-2 border-b bg-muted/30">
                      <div className="flex items-center gap-2 flex-wrap">
                        {manualAgents.map((agent, index) => (
                          <Badge 
                            key={index}
                            variant={selectedAgentIndex === index ? "default" : "outline"}
                            className="cursor-pointer gap-1"
                            onClick={() => setSelectedAgentIndex(index)}
                          >
                            {agent.agent_type === "orchestrator" ? (
                              <Crown className="w-3 h-3 text-purple-600" />
                            ) : (
                              <Wrench className="w-3 h-3 text-blue-600" />
                            )}
                            {agent.prenom || agent.nom_agent}
                            {manualAgents.length > 1 && (
                              <X 
                                className="w-3 h-3 ml-1 hover:text-destructive" 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeManualAgent(index);
                                }}
                              />
                            )}
                          </Badge>
                        ))}
                        <Button variant="ghost" size="sm" onClick={() => addManualAgent("specialist")} className="h-6 text-xs text-blue-600">
                          <Plus className="w-3 h-3 mr-1" />
                          + Spécialiste
                        </Button>
                      </div>
                    </div>

                    {/* Agent editor */}
                    <ScrollArea className="flex-1 p-4">
                      {currentAgent && (
                        <div className="space-y-4">
                          <Card>
                            <CardHeader className="pb-2">
                              <CardTitle className="text-sm flex items-center justify-between">
                                <span>Identité de l'agent</span>
                                <AgentTypeBadge type={currentAgent.agent_type} size="sm" />
                              </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                              {/* Agent Type Selector */}
                              <div className="space-y-1">
                                <Label className="text-xs">Type d'agent *</Label>
                                <AgentTypeSelector
                                  value={currentAgent.agent_type}
                                  onChange={(type) => updateManualAgent(selectedAgentIndex, "agent_type", type)}
                                  showDescriptions={false}
                                />
                              </div>
                              
                              <Separator />
                              
                              <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                  <Label className="text-xs">Prénom</Label>
                                  <Input
                                    value={currentAgent.prenom || ""}
                                    onChange={(e) => updateManualAgent(selectedAgentIndex, "prenom", e.target.value)}
                                    placeholder="Ex: Sophie"
                                    className="h-8 text-sm"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-xs">Fonction *</Label>
                                  <Input
                                    value={currentAgent.nom_agent}
                                    onChange={(e) => updateManualAgent(selectedAgentIndex, "nom_agent", e.target.value)}
                                    placeholder={currentAgent.agent_type === "orchestrator" ? "Ex: Coordinateur" : "Ex: Analyste"}
                                    className="h-8 text-sm"
                                  />
                                </div>
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">Rôle CrewAI</Label>
                                <Input
                                  value={currentAgent.role_crewai}
                                  onChange={(e) => updateManualAgent(selectedAgentIndex, "role_crewai", e.target.value)}
                                  placeholder={currentAgent.agent_type === "orchestrator" ? "Ex: Team Coordinator" : "Ex: Senior Data Analyst"}
                                  className="h-8 text-sm"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">Objectif / Goal</Label>
                                <Input
                                  value={currentAgent.goal_crewai}
                                  onChange={(e) => updateManualAgent(selectedAgentIndex, "goal_crewai", e.target.value)}
                                  placeholder={currentAgent.agent_type === "orchestrator" ? "Coordonner l'équipe..." : "Objectif principal..."}
                                  className="h-8 text-sm"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">Instructions</Label>
                                <textarea
                                  value={currentAgent.instructions}
                                  onChange={(e) => updateManualAgent(selectedAgentIndex, "instructions", e.target.value)}
                                  placeholder="Instructions détaillées..."
                                  className="w-full p-2 text-sm border rounded-md bg-background resize-none"
                                  rows={3}
                                />
                              </div>
                              <div className="flex items-center justify-between">
                                <Label className="text-xs">Délégation autorisée</Label>
                                <Switch
                                  checked={currentAgent.allow_delegation}
                                  onCheckedChange={(checked) => updateManualAgent(selectedAgentIndex, "allow_delegation", checked)}
                                />
                              </div>
                            </CardContent>
                          </Card>

                          {/* Agent Tasks */}
                          <Card>
                            <CardHeader className="pb-2">
                              <CardTitle className="text-sm flex items-center justify-between">
                                <span className="flex items-center gap-2">
                                  <ListChecks className="w-4 h-4" />
                                  Tâches ({currentAgent.tasks.length})
                                </span>
                                <Button variant="ghost" size="sm" onClick={() => addManualTask(selectedAgentIndex)} className="h-6 text-xs">
                                  <Plus className="w-3 h-3 mr-1" />
                                  Ajouter
                                </Button>
                              </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2">
                              {currentAgent.tasks.length === 0 ? (
                                <p className="text-xs text-muted-foreground text-center py-2">
                                  Aucune tâche. Cliquez sur Ajouter pour en créer.
                                </p>
                              ) : (
                                currentAgent.tasks.map((task, taskIndex) => (
                                  <div key={taskIndex} className="border rounded-lg p-2 space-y-2">
                                    <div className="flex items-start gap-2">
                                      <Input
                                        value={task.nom_task}
                                        onChange={(e) => updateManualTask(selectedAgentIndex, taskIndex, "nom_task", e.target.value)}
                                        placeholder="Nom de la tâche"
                                        className="h-7 text-xs flex-1"
                                      />
                                      <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="h-7 w-7 p-0 text-destructive"
                                        onClick={() => removeManualTask(selectedAgentIndex, taskIndex)}
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </Button>
                                    </div>
                                    <textarea
                                      value={task.description}
                                      onChange={(e) => updateManualTask(selectedAgentIndex, taskIndex, "description", e.target.value)}
                                      placeholder="Description..."
                                      className="w-full p-1.5 text-xs border rounded bg-background resize-none"
                                      rows={2}
                                    />
                                    <div className="flex items-center justify-between pt-1 border-t">
                                      <Label className="flex items-center gap-1 text-xs cursor-pointer">
                                        <Hand className="w-3 h-3" />
                                        Validation humaine
                                      </Label>
                                      <Switch
                                        checked={task.human_input}
                                        onCheckedChange={(checked) => updateManualTask(selectedAgentIndex, taskIndex, "human_input", checked)}
                                        className="scale-75"
                                      />
                                    </div>
                                  </div>
                                ))
                              )}
                            </CardContent>
                          </Card>
                        </div>
                      )}
                    </ScrollArea>
                  </div>
                </TabsContent>

                <TabsContent value="tools" className="flex-1 overflow-hidden m-0">
                  <div className="flex flex-col h-full">
                    {/* Agent selector for tools */}
                    <div className="px-4 py-2 border-b bg-muted/30">
                      <p className="text-xs text-muted-foreground mb-2">Sélectionnez un agent pour gérer ses outils :</p>
                      <div className="flex items-center gap-2 flex-wrap">
                        {manualAgents.map((agent, index) => {
                          const toolCount = (agent.tools || []).length;
                          return (
                            <Badge 
                              key={index}
                              variant={selectedAgentIndex === index ? "default" : "outline"}
                              className="cursor-pointer gap-1"
                              onClick={() => setSelectedAgentIndex(index)}
                            >
                              <Bot className="w-3 h-3" />
                              {agent.prenom || agent.nom_agent}
                              {toolCount > 0 && (
                                <span className="bg-primary-foreground/20 px-1 rounded text-[10px]">{toolCount}</span>
                              )}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>

                    <ScrollArea className="flex-1 p-4">
                      <div className="space-y-4">
                        {Object.entries(TOOL_CATEGORIES).map(([key, category]) => {
                          const CategoryIcon = category.icon;
                          const categoryTools = AVAILABLE_TOOLS.filter(t => category.tools.includes(t.id));
                          const agentTools = currentAgent?.tools || [];
                          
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
                                    const isSelected = agentTools.some(t => t.id === tool.id);
                                    return (
                                      <div 
                                        key={tool.id}
                                        className={cn(
                                          "flex items-center justify-between p-2 border rounded-lg cursor-pointer transition-all",
                                          isSelected 
                                            ? "border-primary bg-primary/5" 
                                            : "hover:bg-muted/50"
                                        )}
                                        onClick={() => toggleManualAgentTool(selectedAgentIndex, tool.id)}
                                      >
                                        <div className="flex items-center gap-2">
                                          <span className="text-xs font-medium">{tool.nom}</span>
                                          {tool.requires_config && (
                                            <Badge variant="outline" className="text-[10px] px-1">API</Badge>
                                          )}
                                        </div>
                                        <Switch
                                          checked={isSelected}
                                          onCheckedChange={() => toggleManualAgentTool(selectedAgentIndex, tool.id)}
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

                        {/* Selected tools summary */}
                        {currentAgent && (currentAgent.tools || []).length > 0 && (
                          <Card className="bg-muted/50">
                            <CardHeader className="pb-2">
                              <CardTitle className="text-sm">
                                Outils de {currentAgent.prenom || currentAgent.nom_agent} ({(currentAgent.tools || []).length})
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="flex flex-wrap gap-2">
                                {(currentAgent.tools || []).map((tool) => (
                                  <Badge 
                                    key={tool.id} 
                                    variant="default"
                                    className="cursor-pointer gap-1"
                                    onClick={() => toggleManualAgentTool(selectedAgentIndex, tool.id)}
                                  >
                                    {getToolIcon(tool.id)}
                                    {tool.nom}
                                    <X className="w-3 h-3 ml-1" />
                                  </Badge>
                                ))}
                              </div>
                            </CardContent>
                          </Card>
                        )}
                      </div>
                    </ScrollArea>
                  </div>
                </TabsContent>
              </Tabs>

              <div className="p-4 border-t">
                <Button 
                  className="w-full" 
                  onClick={handleSaveTeam}
                  disabled={!manualForm.nom.trim() || manualAgents.length === 0}
                >
                  <Save className="w-4 h-4 mr-2" />
                  {editingTeam ? "Mettre à jour l'équipe" : `Créer l'équipe (${manualAgents.length} agent${manualAgents.length > 1 ? 's' : ''})`}
                </Button>
              </div>
            </div>
          )}

          {/* Team Config Preview from AI */}
          {teamConfig && !showManualEdit && (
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

        {!teamConfig && !showManualEdit && (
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
