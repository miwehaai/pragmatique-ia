import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import {
  Brain, ArrowRight, RotateCcw, MessageSquare, CheckCircle2,
  Sparkles, AlertTriangle, ShieldCheck, Info, Lightbulb, Eye,
  Briefcase, Palette, Headphones, Code, Zap
} from "lucide-react";
import type { AgentFormData } from "../AgentUnifiedEditor";

interface AdvancedReasoningTabProps {
  formData: AgentFormData;
  updateForm: <K extends keyof AgentFormData>(key: K, value: AgentFormData[K]) => void;
}

const REASONING_MODES = [
  {
    value: "direct",
    label: "Direct",
    icon: ArrowRight,
    description: "Réponse rapide sans étapes intermédiaires",
    badge: "Rapide",
    badgeColor: "bg-green-500/10 text-green-600",
  },
  {
    value: "chain_of_thought",
    label: "Chain-of-Thought",
    icon: MessageSquare,
    description: "Raisonnement explicite étape par étape avant de conclure",
    badge: "Intelligent",
    badgeColor: "bg-blue-500/10 text-blue-600",
  },
  {
    value: "self_reflection",
    label: "Auto-réflexion",
    icon: Eye,
    description: "L'agent critique et améliore sa propre réponse avant de la soumettre",
    badge: "Pro",
    badgeColor: "bg-purple-500/10 text-purple-600",
  },
  {
    value: "deep_reasoning",
    label: "Raisonnement profond",
    icon: Brain,
    description: "Planification → Exécution → Vérification → Critique → Raffinement",
    badge: "Expert",
    badgeColor: "bg-amber-500/10 text-amber-600",
  },
];

// Profils métier pré-configurés
const BUSINESS_PROFILES = [
  {
    id: "analytical",
    label: "Analytique",
    icon: Briefcase,
    description: "Finance, Audit, Data - Précision et rigueur maximales",
    color: "text-blue-600 bg-blue-500/10",
    config: {
      reasoning_mode: "deep_reasoning",
      thinking_budget: 8,
      enable_self_critique: true,
      critique_iterations: 3,
      max_iterations: 15,
      steps: ["planification", "execution", "verification", "critique", "refinement", "output"],
      allow_loops: true,
      show_reasoning: false,
    },
  },
  {
    id: "creative",
    label: "Créatif",
    icon: Palette,
    description: "Marketing, Design, Contenu - Liberté et inspiration",
    color: "text-purple-600 bg-purple-500/10",
    config: {
      reasoning_mode: "self_reflection",
      thinking_budget: 6,
      enable_self_critique: true,
      critique_iterations: 2,
      max_iterations: 8,
      steps: ["reasoning", "output", "critique", "refinement"],
      allow_loops: true,
      show_reasoning: false,
    },
  },
  {
    id: "support",
    label: "Support",
    icon: Headphones,
    description: "Service client, FAQ, Assistance - Rapidité et clarté",
    color: "text-green-600 bg-green-500/10",
    config: {
      reasoning_mode: "chain_of_thought",
      thinking_budget: 3,
      enable_self_critique: false,
      critique_iterations: 1,
      max_iterations: 3,
      steps: ["reasoning", "output"],
      allow_loops: false,
      show_reasoning: false,
    },
  },
  {
    id: "technical",
    label: "Technique",
    icon: Code,
    description: "Dev, Ops, Infrastructure - Précision et vérification",
    color: "text-amber-600 bg-amber-500/10",
    config: {
      reasoning_mode: "deep_reasoning",
      thinking_budget: 7,
      enable_self_critique: true,
      critique_iterations: 2,
      max_iterations: 12,
      steps: ["planification", "execution", "verification", "critique", "refinement", "output"],
      allow_loops: true,
      show_reasoning: true, // Les techs veulent voir le raisonnement
    },
  },
];

export function AdvancedReasoningTab({ formData, updateForm }: AdvancedReasoningTabProps) {
  const workflowConfig = formData.workflow_config;
  const guardrails = formData.guardrails_config;
  
  // Extended workflow config with advanced reasoning
  const advancedConfig = {
    reasoning_mode: (workflowConfig as any).reasoning_mode || "direct",
    thinking_budget: (workflowConfig as any).thinking_budget || 3,
    enable_self_critique: (workflowConfig as any).enable_self_critique || false,
    critique_iterations: (workflowConfig as any).critique_iterations || 2,
    chain_of_thought_prompt: (workflowConfig as any).chain_of_thought_prompt || "",
    show_reasoning: (workflowConfig as any).show_reasoning || false,
    ...workflowConfig,
  };

  const updateWorkflow = (updates: Partial<typeof advancedConfig>) => {
    updateForm("workflow_config", { ...workflowConfig, ...updates });
  };

  const updateGuardrails = <K extends keyof typeof guardrails>(
    key: K,
    value: typeof guardrails[K]
  ) => {
    updateForm("guardrails_config", { ...guardrails, [key]: value });
  };

  const setReasoningMode = (mode: string) => {
    const modeConfigs: Record<string, Partial<typeof advancedConfig>> = {
      direct: {
        reasoning_mode: "direct",
        steps: ["output"],
        allow_loops: false,
        enable_self_critique: false,
        max_iterations: 1,
        thinking_budget: 1,
      },
      chain_of_thought: {
        reasoning_mode: "chain_of_thought",
        steps: ["reasoning", "output"],
        allow_loops: false,
        enable_self_critique: false,
        max_iterations: 1,
        thinking_budget: 3,
        show_reasoning: true,
      },
      self_reflection: {
        reasoning_mode: "self_reflection",
        steps: ["reasoning", "output", "critique", "refinement"],
        allow_loops: true,
        enable_self_critique: true,
        max_iterations: 3,
        thinking_budget: 5,
        critique_iterations: 2,
      },
      deep_reasoning: {
        reasoning_mode: "deep_reasoning",
        steps: ["planification", "execution", "verification", "critique", "refinement", "output"],
        allow_loops: true,
        enable_self_critique: true,
        max_iterations: 10,
        thinking_budget: 10,
        critique_iterations: 3,
      },
    };
    
    updateWorkflow(modeConfigs[mode] || modeConfigs.direct);
  };

  const applyBusinessProfile = (profileId: string) => {
    const profile = BUSINESS_PROFILES.find(p => p.id === profileId);
    if (profile) {
      updateWorkflow(profile.config);
      toast.success(`Profil "${profile.label}" appliqué`);
    }
  };

  // Detect current profile match
  const currentProfile = BUSINESS_PROFILES.find(
    p => p.config.reasoning_mode === advancedConfig.reasoning_mode &&
         p.config.thinking_budget === advancedConfig.thinking_budget
  );

  return (
    <div className="space-y-6">
      {/* Mode de raisonnement */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-primary" />
            Mode de raisonnement
          </CardTitle>
          <CardDescription>
            Choisissez comment l'agent structure sa réflexion - plus le mode est avancé, plus l'agent est intelligent mais lent
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {REASONING_MODES.map((mode) => {
              const Icon = mode.icon;
              const isActive = advancedConfig.reasoning_mode === mode.value;
              return (
                <div
                  key={mode.value}
                  onClick={() => setReasoningMode(mode.value)}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    isActive
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-muted hover:border-muted-foreground/30"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg ${isActive ? "bg-primary/10" : "bg-muted/50"}`}>
                      <Icon className={`w-5 h-5 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm">{mode.label}</span>
                        <Badge variant="outline" className={`text-xs ${mode.badgeColor}`}>
                          {mode.badge}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{mode.description}</p>
                    </div>
                    {isActive && <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Visualisation du workflow */}
          {advancedConfig.reasoning_mode !== "direct" && (
            <div className="p-4 bg-gradient-to-r from-muted/30 to-muted/10 rounded-lg border">
              <p className="text-xs text-muted-foreground mb-3 flex items-center gap-2">
                <Sparkles className="w-3 h-3" />
                Pipeline de raisonnement actif
              </p>
              <div className="flex items-center gap-2 overflow-x-auto pb-2">
                {advancedConfig.steps.map((step: string, index: number) => (
                  <div key={step} className="flex items-center gap-2">
                    <Badge variant="secondary" className="whitespace-nowrap py-1.5">
                      {step === "planification" && "📋 Planifier"}
                      {step === "execution" && "⚡ Exécuter"}
                      {step === "verification" && "✅ Vérifier"}
                      {step === "critique" && "🔍 Critiquer"}
                      {step === "refinement" && "🔄 Raffiner"}
                      {step === "reasoning" && "💭 Raisonner"}
                      {step === "output" && "📤 Répondre"}
                    </Badge>
                    {index < advancedConfig.steps.length - 1 && (
                      <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Profils métier pré-configurés */}
      <Card className="border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-primary" />
            Profils métier
            {currentProfile && (
              <Badge variant="secondary" className={currentProfile.color}>
                {currentProfile.label} actif
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            Appliquez une configuration optimisée selon le domaine d'activité de l'agent
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {BUSINESS_PROFILES.map((profile) => {
              const Icon = profile.icon;
              const isActive = currentProfile?.id === profile.id;
              return (
                <Button
                  key={profile.id}
                  variant={isActive ? "default" : "outline"}
                  className={`h-auto flex-col items-start p-4 gap-2 ${
                    isActive ? "" : "hover:border-primary/50"
                  }`}
                  onClick={() => applyBusinessProfile(profile.id)}
                >
                  <div className="flex items-center gap-2 w-full">
                    <Icon className={`w-4 h-4 ${isActive ? "" : profile.color.split(" ")[0]}`} />
                    <span className="font-medium text-sm">{profile.label}</span>
                  </div>
                  <p className="text-xs text-left opacity-70 line-clamp-2">
                    {profile.description}
                  </p>
                </Button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Paramètres avancés de réflexion */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-amber-500" />
            Profondeur de réflexion
          </CardTitle>
          <CardDescription>
            Contrôlez combien de temps l'agent peut "réfléchir" avant de répondre
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Thinking Budget */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Label className="font-medium">Budget de réflexion</Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="w-4 h-4 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      Nombre de "passes" de réflexion avant de répondre. Plus élevé = réponses plus réfléchies mais plus lentes.
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <Badge variant="outline" className="font-mono">
                {advancedConfig.thinking_budget}x
              </Badge>
            </div>
            <Slider
              value={[advancedConfig.thinking_budget]}
              min={1}
              max={10}
              step={1}
              onValueChange={([v]) => updateWorkflow({ thinking_budget: v })}
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>1 (rapide)</span>
              <span>5 (équilibré)</span>
              <span>10 (expert)</span>
            </div>
          </div>

          {/* Max iterations */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Label className="font-medium">Itérations max</Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="w-4 h-4 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      Nombre maximum de boucles de raffinement. Limite les agents pour éviter les boucles infinies.
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <Badge variant="outline" className="font-mono">
                max {advancedConfig.max_iterations}
              </Badge>
            </div>
            <Slider
              value={[advancedConfig.max_iterations]}
              min={1}
              max={25}
              step={1}
              onValueChange={([v]) => updateWorkflow({ max_iterations: v })}
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>1 (une passe)</span>
              <span>10 (normal)</span>
              <span>25 (intensif)</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Auto-réflexion et critique */}
      {(advancedConfig.reasoning_mode === "self_reflection" || 
        advancedConfig.reasoning_mode === "deep_reasoning") && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="w-5 h-5 text-purple-500" />
              Auto-critique
            </CardTitle>
            <CardDescription>
              L'agent analyse et améliore ses propres réponses avant de les soumettre
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
              <div>
                <Label className="font-medium">Auto-critique activée</Label>
                <p className="text-xs text-muted-foreground mt-1">
                  L'agent révise sa réponse en se posant: "Puis-je faire mieux?"
                </p>
              </div>
              <Switch
                checked={advancedConfig.enable_self_critique}
                onCheckedChange={(checked) => updateWorkflow({ enable_self_critique: checked })}
              />
            </div>

            {advancedConfig.enable_self_critique && (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="font-medium">Rounds de critique</Label>
                    <Badge variant="outline" className="font-mono">
                      {advancedConfig.critique_iterations}x
                    </Badge>
                  </div>
                  <Slider
                    value={[advancedConfig.critique_iterations]}
                    min={1}
                    max={5}
                    step={1}
                    onValueChange={([v]) => updateWorkflow({ critique_iterations: v })}
                  />
                </div>

                <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
                  <div>
                    <Label className="font-medium">Afficher le raisonnement</Label>
                    <p className="text-xs text-muted-foreground mt-1">
                      Montrer les étapes de réflexion dans la réponse (pour debug)
                    </p>
                  </div>
                  <Switch
                    checked={advancedConfig.show_reasoning}
                    onCheckedChange={(checked) => updateWorkflow({ show_reasoning: checked })}
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Chain-of-Thought custom prompt */}
      {advancedConfig.reasoning_mode === "chain_of_thought" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-blue-500" />
              Prompt Chain-of-Thought
            </CardTitle>
            <CardDescription>
              Instructions personnalisées pour guider le raisonnement étape par étape
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              value={advancedConfig.chain_of_thought_prompt}
              onChange={(e) => updateWorkflow({ chain_of_thought_prompt: e.target.value })}
              placeholder="Ex: Avant de répondre, liste les faits pertinents, identifie les hypothèses, évalue les options, puis conclus..."
              className="min-h-[100px]"
            />
            <p className="text-xs text-muted-foreground mt-2">
              Laissez vide pour utiliser le prompt CoT par défaut
            </p>
          </CardContent>
        </Card>
      )}

      {/* Kill-switch et garde-fous intelligents */}
      <Card className="border-amber-500/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-500" />
            Garde-fous intelligents
          </CardTitle>
          <CardDescription>
            Limites automatiques pour éviter les dérapages tout en laissant de la liberté
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Kill-switch intelligent */}
          <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-lg space-y-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <div>
                <Label className="font-medium">Kill-switch intelligent</Label>
                <p className="text-xs text-muted-foreground">
                  Arrêt automatique si l'agent détecte qu'il tourne en rond ou dépasse un budget
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm">Max actions autonomes</Label>
                <div className="flex items-center gap-2">
                  <Slider
                    value={[guardrails.max_autonomous_actions]}
                    min={1}
                    max={20}
                    step={1}
                    onValueChange={([v]) => updateGuardrails("max_autonomous_actions", v)}
                    className="flex-1"
                  />
                  <Badge variant="outline" className="font-mono w-12 justify-center">
                    {guardrails.max_autonomous_actions}
                  </Badge>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm">Seuil de confiance</Label>
                <div className="flex items-center gap-2">
                  <Slider
                    value={[guardrails.confidence_threshold * 100]}
                    min={50}
                    max={95}
                    step={5}
                    onValueChange={([v]) => updateGuardrails("confidence_threshold", v / 100)}
                    className="flex-1"
                  />
                  <Badge variant="outline" className="font-mono w-12 justify-center">
                    {Math.round(guardrails.confidence_threshold * 100)}%
                  </Badge>
                </div>
              </div>
            </div>
          </div>

          {/* Validation sur risque */}
          <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
            <div>
              <Label className="font-medium">Validation sur risque</Label>
              <p className="text-xs text-muted-foreground mt-1">
                Demander validation humaine uniquement si confiance {"<"} seuil
              </p>
            </div>
            <Switch
              checked={guardrails.require_human_validation}
              onCheckedChange={(checked) => updateGuardrails("require_human_validation", checked)}
            />
          </div>

          {/* Logs obligatoires */}
          <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
            <div>
              <Label className="font-medium">Historique d'activité</Label>
              <p className="text-xs text-muted-foreground mt-1">
                Logger toutes les actions pour suivi et annulation potentielle
              </p>
            </div>
            <Switch
              checked={guardrails.mandatory_logs}
              onCheckedChange={(checked) => updateGuardrails("mandatory_logs", checked)}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
