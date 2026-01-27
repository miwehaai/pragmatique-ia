import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  GitBranch, ArrowRight, RotateCcw, Users, CheckCircle2,
  Play, Pause, Plus, Trash2, GripVertical
} from "lucide-react";
import type { AgentFormData } from "../AgentUnifiedEditor";

interface WorkflowReasoningTabProps {
  formData: AgentFormData;
  updateForm: <K extends keyof AgentFormData>(key: K, value: AgentFormData[K]) => void;
}

const DEFAULT_STEPS = [
  { id: "planification", label: "Planification", icon: "📋" },
  { id: "execution", label: "Exécution", icon: "⚡" },
  { id: "verification", label: "Vérification", icon: "✅" },
  { id: "refinement", label: "Raffinement", icon: "🔄" },
  { id: "output", label: "Sortie", icon: "📤" },
];

export function WorkflowReasoningTab({ formData, updateForm }: WorkflowReasoningTabProps) {
  const workflowConfig = formData.workflow_config;

  const updateWorkflow = <K extends keyof typeof workflowConfig>(
    key: K,
    value: typeof workflowConfig[K]
  ) => {
    updateForm("workflow_config", { ...workflowConfig, [key]: value });
  };

  const toggleStep = (stepId: string) => {
    const steps = workflowConfig.steps;
    if (steps.includes(stepId)) {
      updateWorkflow("steps", steps.filter((s) => s !== stepId));
    } else {
      updateWorkflow("steps", [...steps, stepId]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Process Type */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-primary" />
            Type de processus
          </CardTitle>
          <CardDescription>
            Comment l'agent structure son raisonnement
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            {[
              {
                value: "sequential",
                label: "Séquentiel",
                icon: ArrowRight,
                desc: "Étapes une par une",
              },
              {
                value: "hierarchical",
                label: "Hiérarchique",
                icon: GitBranch,
                desc: "Avec sous-agents",
              },
              {
                value: "parallel",
                label: "Parallèle",
                icon: Users,
                desc: "Tâches simultanées",
              },
            ].map((type) => {
              const Icon = type.icon;
              return (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => updateWorkflow("process_type", type.value as any)}
                  className={`p-4 rounded-lg border-2 text-left transition-all ${
                    workflowConfig.process_type === type.value
                      ? "border-primary bg-primary/10"
                      : "border-muted hover:border-muted-foreground/50"
                  }`}
                >
                  <Icon className="w-6 h-6 text-primary mb-2" />
                  <div className="font-medium">{type.label}</div>
                  <p className="text-xs text-muted-foreground">{type.desc}</p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Workflow Steps */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Play className="w-5 h-5 text-primary" />
            Étapes du workflow
          </CardTitle>
          <CardDescription>
            Définissez les étapes du processus de raisonnement
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {DEFAULT_STEPS.map((step) => {
              const isActive = workflowConfig.steps.includes(step.id);
              return (
                <Badge
                  key={step.id}
                  variant={isActive ? "default" : "outline"}
                  className="cursor-pointer py-2 px-3"
                  onClick={() => toggleStep(step.id)}
                >
                  <span className="mr-1">{step.icon}</span>
                  {step.label}
                  {isActive && <CheckCircle2 className="w-3 h-3 ml-1" />}
                </Badge>
              );
            })}
          </div>

          {/* Current workflow visualization */}
          <div className="flex items-center gap-2 p-4 bg-muted/50 rounded-lg overflow-x-auto">
            {workflowConfig.steps.map((stepId, index) => {
              const step = DEFAULT_STEPS.find((s) => s.id === stepId);
              return (
                <div key={stepId} className="flex items-center gap-2">
                  <div className="flex items-center gap-2 px-3 py-2 bg-background rounded-lg border">
                    <span>{step?.icon}</span>
                    <span className="text-sm font-medium">{step?.label}</span>
                  </div>
                  {index < workflowConfig.steps.length - 1 && (
                    <ArrowRight className="w-4 h-4 text-muted-foreground" />
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Reasoning Parameters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-primary" />
            Paramètres de raisonnement
          </CardTitle>
          <CardDescription>
            Contrôlez le comportement du processus
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div>
                <Label className="font-medium">Boucles de réflexion</Label>
                <p className="text-xs text-muted-foreground">
                  Permet les itérations pour améliorer les résultats
                </p>
              </div>
              <Switch
                checked={workflowConfig.allow_loops}
                onCheckedChange={(checked) => updateWorkflow("allow_loops", checked)}
              />
            </div>

            <div className="space-y-2">
              <Label>Max itérations</Label>
              <Input
                type="number"
                min={1}
                max={10}
                value={workflowConfig.max_iterations}
                onChange={(e) =>
                  updateWorkflow("max_iterations", parseInt(e.target.value) || 3)
                }
                disabled={!workflowConfig.allow_loops}
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-blue-500" />
              <div>
                <Label className="font-medium">Human-in-the-loop</Label>
                <p className="text-xs text-muted-foreground">
                  Demande validation humaine à certaines étapes
                </p>
              </div>
            </div>
            <Switch
              checked={workflowConfig.human_in_the_loop}
              onCheckedChange={(checked) => updateWorkflow("human_in_the_loop", checked)}
            />
          </div>

          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              <GitBranch className="w-5 h-5 text-purple-500" />
              <div>
                <Label className="font-medium">Délégation vers sous-agents</Label>
                <p className="text-xs text-muted-foreground">
                  Peut déléguer des tâches à d'autres agents
                </p>
              </div>
            </div>
            <Switch
              checked={workflowConfig.delegation_enabled}
              onCheckedChange={(checked) => updateWorkflow("delegation_enabled", checked)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Conditional Rules */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-amber-500" />
            Règles conditionnelles
          </CardTitle>
          <CardDescription>
            Définir des comportements spécifiques selon le contexte
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6 text-muted-foreground">
            <GitBranch className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Éditeur de règles avancé</p>
            <p className="text-xs">Bientôt disponible</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
