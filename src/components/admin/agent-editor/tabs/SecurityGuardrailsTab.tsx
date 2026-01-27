import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Shield, Ban, AlertTriangle, FileText, Users, Plus, Trash2, CheckCircle2
} from "lucide-react";
import type { AgentFormData } from "../AgentUnifiedEditor";

interface SecurityGuardrailsTabProps {
  formData: AgentFormData;
  updateForm: <K extends keyof AgentFormData>(key: K, value: AgentFormData[K]) => void;
}

const COMMON_FORBIDDEN_ACTIONS = [
  { id: "delete_data", label: "Supprimer des données", severity: "high" },
  { id: "send_external_email", label: "Envoyer des emails externes", severity: "medium" },
  { id: "modify_config", label: "Modifier les configurations", severity: "high" },
  { id: "access_billing", label: "Accéder à la facturation", severity: "high" },
  { id: "execute_code", label: "Exécuter du code arbitraire", severity: "critical" },
  { id: "access_other_clients", label: "Accéder aux données d'autres clients", severity: "critical" },
];

export function SecurityGuardrailsTab({ formData, updateForm }: SecurityGuardrailsTabProps) {
  const guardrails = formData.guardrails_config;

  const updateGuardrails = <K extends keyof typeof guardrails>(
    key: K,
    value: typeof guardrails[K]
  ) => {
    updateForm("guardrails_config", { ...guardrails, [key]: value });
  };

  const toggleForbiddenAction = (actionId: string) => {
    const current = guardrails.forbidden_actions;
    if (current.includes(actionId)) {
      updateGuardrails("forbidden_actions", current.filter((a) => a !== actionId));
    } else {
      updateGuardrails("forbidden_actions", [...current, actionId]);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical": return "bg-red-500";
      case "high": return "bg-orange-500";
      case "medium": return "bg-amber-500";
      default: return "bg-blue-500";
    }
  };

  return (
    <div className="space-y-6">
      {/* Forbidden Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ban className="w-5 h-5 text-destructive" />
            Actions interdites
          </CardTitle>
          <CardDescription>
            Définissez les actions que cet agent ne peut jamais effectuer
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {COMMON_FORBIDDEN_ACTIONS.map((action) => {
              const isBlocked = guardrails.forbidden_actions.includes(action.id);
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => toggleForbiddenAction(action.id)}
                  className={`p-3 rounded-lg border-2 text-left transition-all flex items-center gap-3 ${
                    isBlocked
                      ? "border-destructive bg-destructive/10"
                      : "border-muted hover:border-muted-foreground/50"
                  }`}
                >
                  <div className={`w-2 h-2 rounded-full ${getSeverityColor(action.severity)}`} />
                  <div className="flex-1">
                    <div className="font-medium text-sm">{action.label}</div>
                    <Badge variant="outline" className="text-xs mt-1">
                      {action.severity}
                    </Badge>
                  </div>
                  {isBlocked && <Ban className="w-4 h-4 text-destructive" />}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2 border-t">
            <span className="text-sm text-muted-foreground">
              {guardrails.forbidden_actions.length} action(s) bloquée(s)
            </span>
            <div className="flex gap-2">
              <Badge
                variant="outline"
                className="cursor-pointer"
                onClick={() =>
                  updateGuardrails(
                    "forbidden_actions",
                    COMMON_FORBIDDEN_ACTIONS.map((a) => a.id)
                  )
                }
              >
                Tout bloquer
              </Badge>
              <Badge
                variant="outline"
                className="cursor-pointer"
                onClick={() => updateGuardrails("forbidden_actions", [])}
              >
                Tout autoriser
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Confidence Threshold */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Seuil de confiance
          </CardTitle>
          <CardDescription>
            Niveau minimum de confiance pour exécuter une action
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Seuil: {Math.round(guardrails.confidence_threshold * 100)}%</Label>
              <Badge variant="outline">
                {guardrails.confidence_threshold >= 0.9
                  ? "Très strict"
                  : guardrails.confidence_threshold >= 0.7
                  ? "Standard"
                  : "Permissif"}
              </Badge>
            </div>
            <Slider
              value={[guardrails.confidence_threshold]}
              min={0.5}
              max={1}
              step={0.05}
              onValueChange={([v]) => updateGuardrails("confidence_threshold", v)}
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>50% - Permissif</span>
              <span>80% - Standard</span>
              <span>100% - Strict</span>
            </div>
          </div>

          <div className="p-4 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground">
              En dessous de ce seuil, l'agent demandera une validation humaine avant d'agir.
              Un seuil élevé augmente la sécurité mais peut ralentir les opérations.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Validation & Logs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Validation & Traçabilité
          </CardTitle>
          <CardDescription>
            Contrôles de sécurité additionnels
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-blue-500" />
              <div>
                <Label className="font-medium">Validation humaine obligatoire</Label>
                <p className="text-xs text-muted-foreground">
                  Chaque action nécessite une approbation
                </p>
              </div>
            </div>
            <Switch
              checked={guardrails.require_human_validation}
              onCheckedChange={(checked) =>
                updateGuardrails("require_human_validation", checked)
              }
            />
          </div>

          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-green-500" />
              <div>
                <Label className="font-medium">Logs obligatoires</Label>
                <p className="text-xs text-muted-foreground">
                  Toutes les actions sont enregistrées
                </p>
              </div>
            </div>
            <Switch
              checked={guardrails.mandatory_logs}
              onCheckedChange={(checked) => updateGuardrails("mandatory_logs", checked)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Max actions autonomes</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={guardrails.max_autonomous_actions}
                onChange={(e) =>
                  updateGuardrails(
                    "max_autonomous_actions",
                    parseInt(e.target.value) || 5
                  )
                }
              />
              <p className="text-xs text-muted-foreground">
                Après ce nombre, validation requise
              </p>
            </div>

            <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg flex flex-col items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-green-500 mb-2" />
              <span className="text-sm font-medium text-green-600">Guardrails actifs</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Security Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Résumé sécurité
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold text-primary">
                {guardrails.forbidden_actions.length}
              </div>
              <div className="text-sm text-muted-foreground">Actions bloquées</div>
            </div>
            <div className="p-4 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold text-primary">
                {Math.round(guardrails.confidence_threshold * 100)}%
              </div>
              <div className="text-sm text-muted-foreground">Seuil confiance</div>
            </div>
            <div className="p-4 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold text-primary">
                {guardrails.max_autonomous_actions}
              </div>
              <div className="text-sm text-muted-foreground">Max actions auto</div>
            </div>
            <div className="p-4 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2">
                {guardrails.mandatory_logs ? (
                  <CheckCircle2 className="w-6 h-6 text-green-500" />
                ) : (
                  <AlertTriangle className="w-6 h-6 text-amber-500" />
                )}
                <span className="font-medium">
                  {guardrails.mandatory_logs ? "Logs actifs" : "Logs désactivés"}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
