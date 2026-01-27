import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  Brain, ArrowRight, RotateCcw, Users, CheckCircle2,
  Play, GitBranch, AlertTriangle, ShieldCheck
} from "lucide-react";
import type { AgentFormData } from "../AgentUnifiedEditor";

interface ReasoningOrchestrationTabProps {
  formData: AgentFormData;
  updateForm: <K extends keyof AgentFormData>(key: K, value: AgentFormData[K]) => void;
}

const REASONING_MODES = [
  {
    value: "direct",
    label: "Direct",
    icon: ArrowRight,
    description: "Réponse immédiate sans étapes intermédiaires",
  },
  {
    value: "sequential",
    label: "Planifier → Exécuter → Vérifier → Raffiner",
    icon: GitBranch,
    description: "Processus structuré avec étapes de validation",
  },
];

const VALIDATION_MODES = [
  { value: "never", label: "Jamais", icon: Play, color: "text-green-500" },
  { value: "on_risk", label: "Sur risque", icon: AlertTriangle, color: "text-amber-500" },
  { value: "always", label: "Toujours", icon: ShieldCheck, color: "text-blue-500" },
];

export function ReasoningOrchestrationTab({ formData, updateForm }: ReasoningOrchestrationTabProps) {
  const workflowConfig = formData.workflow_config;
  const guardrails = formData.guardrails_config;

  const updateWorkflow = <K extends keyof typeof workflowConfig>(
    key: K,
    value: typeof workflowConfig[K]
  ) => {
    updateForm("workflow_config", { ...workflowConfig, [key]: value });
  };

  const updateGuardrails = <K extends keyof typeof guardrails>(
    key: K,
    value: typeof guardrails[K]
  ) => {
    updateForm("guardrails_config", { ...guardrails, [key]: value });
  };

  // Déterminer le mode de validation humaine actuel
  const getValidationMode = () => {
    if (!guardrails.require_human_validation && !workflowConfig.human_in_the_loop) return "never";
    if (guardrails.confidence_threshold > 0.5) return "on_risk";
    return "always";
  };

  const setValidationMode = (mode: string) => {
    switch (mode) {
      case "never":
        updateGuardrails("require_human_validation", false);
        updateWorkflow("human_in_the_loop", false);
        break;
      case "on_risk":
        updateGuardrails("require_human_validation", true);
        updateGuardrails("confidence_threshold", 0.7);
        updateWorkflow("human_in_the_loop", true);
        break;
      case "always":
        updateGuardrails("require_human_validation", true);
        updateGuardrails("confidence_threshold", 0.0);
        updateWorkflow("human_in_the_loop", true);
        break;
    }
  };

  // Déterminer le mode de raisonnement
  const getReasoningMode = () => {
    return workflowConfig.process_type === "sequential" && workflowConfig.steps.length > 1
      ? "sequential"
      : "direct";
  };

  const setReasoningMode = (mode: string) => {
    if (mode === "direct") {
      updateWorkflow("process_type", "sequential");
      updateWorkflow("steps", ["output"]);
      updateWorkflow("allow_loops", false);
    } else {
      updateWorkflow("process_type", "sequential");
      updateWorkflow("steps", ["planification", "execution", "verification", "refinement", "output"]);
      updateWorkflow("allow_loops", true);
    }
  };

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
            Comment l'agent structure sa réflexion
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {REASONING_MODES.map((mode) => {
            const Icon = mode.icon;
            const isActive = getReasoningMode() === mode.value;
            return (
              <div
                key={mode.value}
                onClick={() => setReasoningMode(mode.value)}
                className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                  isActive
                    ? "border-primary bg-primary/5"
                    : "border-muted hover:border-muted-foreground/30"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${isActive ? "bg-primary/10" : "bg-muted/50"}`}>
                    <Icon className={`w-5 h-5 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                  </div>
                  <div className="flex-1">
                    <div className="font-medium">{mode.label}</div>
                    <p className="text-xs text-muted-foreground">{mode.description}</p>
                  </div>
                  {isActive && <CheckCircle2 className="w-5 h-5 text-primary" />}
                </div>
              </div>
            );
          })}

          {/* Visualisation du workflow si mode séquentiel */}
          {getReasoningMode() === "sequential" && (
            <div className="mt-4 p-4 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground mb-3">Pipeline de raisonnement</p>
              <div className="flex items-center gap-2 overflow-x-auto">
                {workflowConfig.steps.map((step, index) => (
                  <div key={step} className="flex items-center gap-2">
                    <Badge variant="secondary" className="whitespace-nowrap">
                      {step === "planification" && "📋 Planification"}
                      {step === "execution" && "⚡ Exécution"}
                      {step === "verification" && "✅ Vérification"}
                      {step === "refinement" && "🔄 Raffinement"}
                      {step === "output" && "📤 Sortie"}
                    </Badge>
                    {index < workflowConfig.steps.length - 1 && (
                      <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Délégation automatique */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Délégation vers sous-agents
          </CardTitle>
          <CardDescription>
            Permet à l'agent de déléguer des tâches spécialisées
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
            <div>
              <Label className="font-medium">Délégation automatique</Label>
              <p className="text-xs text-muted-foreground mt-1">
                L'agent peut confier des sous-tâches à d'autres agents spécialisés
              </p>
            </div>
            <Switch
              checked={workflowConfig.delegation_enabled}
              onCheckedChange={(checked) => updateWorkflow("delegation_enabled", checked)}
            />
          </div>

          {workflowConfig.delegation_enabled && (
            <>
              <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
                <div>
                  <Label className="font-medium">Autoriser la délégation CrewAI</Label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Flag allow_delegation pour les équipes CrewAI
                  </p>
                </div>
                <Switch
                  checked={formData.allow_delegation}
                  onCheckedChange={(checked) => updateForm("allow_delegation", checked)}
                />
              </div>

              <div className="p-4 bg-muted/30 rounded-lg space-y-3">
                <Label className="font-medium">Priorité des sous-agents</Label>
                <p className="text-xs text-muted-foreground">
                  Ordre de préférence lors de la sélection (1 = haute priorité)
                </p>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-muted-foreground">Basse</span>
                  <Slider
                    value={[formData.max_rpm > 100 ? 1 : formData.max_rpm > 50 ? 2 : 3]}
                    min={1}
                    max={3}
                    step={1}
                    className="flex-1"
                  />
                  <span className="text-xs text-muted-foreground">Haute</span>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Boucles de réflexion */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-primary" />
            Boucles de réflexion
          </CardTitle>
          <CardDescription>
            Permet à l'agent d'itérer pour améliorer ses résultats
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
            <div>
              <Label className="font-medium">Autoriser les boucles</Label>
              <p className="text-xs text-muted-foreground mt-1">
                L'agent peut réviser et améliorer ses réponses
              </p>
            </div>
            <Switch
              checked={workflowConfig.allow_loops}
              onCheckedChange={(checked) => updateWorkflow("allow_loops", checked)}
            />
          </div>

          {workflowConfig.allow_loops && (
            <div className="p-4 bg-muted/30 rounded-lg space-y-3">
              <Label className="font-medium">
                Nombre max d'itérations: {workflowConfig.max_iterations}
              </Label>
              <Slider
                value={[workflowConfig.max_iterations]}
                min={1}
                max={10}
                step={1}
                onValueChange={([v]) => updateWorkflow("max_iterations", v)}
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>1 (rapide)</span>
                <span>10 (approfondi)</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Validation humaine */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" />
            Validation humaine
          </CardTitle>
          <CardDescription>
            Quand demander une approbation avant d'agir
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-3">
            {VALIDATION_MODES.map((mode) => {
              const Icon = mode.icon;
              const isActive = getValidationMode() === mode.value;
              return (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => setValidationMode(mode.value)}
                  className={`p-4 rounded-lg border-2 text-center transition-all ${
                    isActive
                      ? "border-primary bg-primary/5"
                      : "border-muted hover:border-muted-foreground/30"
                  }`}
                >
                  <Icon className={`w-6 h-6 mx-auto mb-2 ${isActive ? mode.color : "text-muted-foreground"}`} />
                  <div className="font-medium text-sm">{mode.label}</div>
                </button>
              );
            })}
          </div>

          {getValidationMode() === "on_risk" && (
            <div className="mt-4 p-4 bg-muted/30 rounded-lg space-y-3">
              <Label className="font-medium">
                Seuil de confiance: {(guardrails.confidence_threshold * 100).toFixed(0)}%
              </Label>
              <p className="text-xs text-muted-foreground">
                Validation requise si la confiance est en dessous de ce seuil
              </p>
              <Slider
                value={[guardrails.confidence_threshold * 100]}
                min={50}
                max={95}
                step={5}
                onValueChange={([v]) => updateGuardrails("confidence_threshold", v / 100)}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
