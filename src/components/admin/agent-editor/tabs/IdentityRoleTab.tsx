import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Bot, Crown, Users, Link2 } from "lucide-react";
import type { AgentFormData } from "../AgentUnifiedEditor";

interface IdentityRoleTabProps {
  formData: AgentFormData;
  updateForm: <K extends keyof AgentFormData>(key: K, value: AgentFormData[K]) => void;
  parentAgents: Array<{ id: string; nom: string; prenom: string | null; agent_type: string }>;
}

const DOMAINS = [
  "Marketing",
  "Finance",
  "RH",
  "Commercial",
  "Support",
  "Technique",
  "Juridique",
  "Communication",
  "Productivité",
  "Stratégie",
];

export function IdentityRoleTab({ formData, updateForm, parentAgents }: IdentityRoleTabProps) {
  return (
    <div className="space-y-6">
      {/* Basic Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-primary" />
            Identité de l'agent
          </CardTitle>
          <CardDescription>
            Informations de base et personnalité
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="prenom">Prénom</Label>
              <Input
                id="prenom"
                value={formData.prenom || ""}
                onChange={(e) => updateForm("prenom", e.target.value || null)}
                placeholder="Alex, Emma, Lucas..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nom">Nom / Fonction *</Label>
              <Input
                id="nom"
                value={formData.nom}
                onChange={(e) => updateForm("nom", e.target.value)}
                placeholder="Orchestrateur, Analyste Marketing..."
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description fonctionnelle</Label>
            <Textarea
              id="description"
              value={formData.description || ""}
              onChange={(e) => updateForm("description", e.target.value || null)}
              placeholder="Décrivez le rôle et les responsabilités de cet agent..."
              rows={3}
            />
          </div>

          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              <Switch
                checked={formData.actif}
                onCheckedChange={(checked) => updateForm("actif", checked)}
              />
              <div>
                <Label className="font-medium">Agent actif</Label>
                <p className="text-xs text-muted-foreground">
                  Un agent inactif ne sera pas disponible pour les missions
                </p>
              </div>
            </div>
            <Badge variant={formData.actif ? "default" : "secondary"}>
              {formData.actif ? "Actif" : "Inactif"}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Type & Hierarchy */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-500" />
            Type & Hiérarchie
          </CardTitle>
          <CardDescription>
            Définir le rôle de l'agent dans l'organisation
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Type d'agent</Label>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => updateForm("agent_type", "orchestrator")}
                className={`p-4 rounded-lg border-2 text-left transition-all ${
                  formData.agent_type === "orchestrator"
                    ? "border-amber-500 bg-amber-500/10"
                    : "border-muted hover:border-muted-foreground/50"
                }`}
              >
                <Crown className="w-6 h-6 text-amber-500 mb-2" />
                <div className="font-medium">Orchestrateur</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Coordonne les spécialistes, délègue les tâches
                </p>
              </button>
              <button
                type="button"
                onClick={() => updateForm("agent_type", "specialist")}
                className={`p-4 rounded-lg border-2 text-left transition-all ${
                  formData.agent_type === "specialist"
                    ? "border-primary bg-primary/10"
                    : "border-muted hover:border-muted-foreground/50"
                }`}
              >
                <Bot className="w-6 h-6 text-primary mb-2" />
                <div className="font-medium">Spécialiste</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Expertise métier, exécution des tâches
                </p>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="parent">Agent parent (optionnel)</Label>
              <Select
                value={formData.parent_agent_id || "none"}
                onValueChange={(v) => updateForm("parent_agent_id", v === "none" ? null : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Aucun parent" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">
                    <span className="flex items-center gap-2">
                      <Link2 className="w-4 h-4 text-muted-foreground" />
                      Aucun parent
                    </span>
                  </SelectItem>
                  {parentAgents
                    .filter((a) => a.id !== formData.id)
                    .map((agent) => (
                      <SelectItem key={agent.id} value={agent.id}>
                        <span className="flex items-center gap-2">
                          {agent.agent_type === "orchestrator" ? (
                            <Crown className="w-4 h-4 text-amber-500" />
                          ) : (
                            <Bot className="w-4 h-4 text-primary" />
                          )}
                          {agent.prenom} {agent.nom}
                        </span>
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Définir cet agent comme sous-agent d'un parent
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="domain">Domaine métier</Label>
              <Select
                value={formData.domaine_fonctionnel || "none"}
                onValueChange={(v) => updateForm("domaine_fonctionnel", v === "none" ? null : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Non spécifié</SelectItem>
                  {DOMAINS.map((domain) => (
                    <SelectItem key={domain} value={domain.toLowerCase()}>
                      {domain}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* CrewAI Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Configuration CrewAI
          </CardTitle>
          <CardDescription>
            Paramètres pour l'intégration CrewAI
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="role">Rôle (role_crewai)</Label>
            <Input
              id="role"
              value={formData.role_crewai || ""}
              onChange={(e) => updateForm("role_crewai", e.target.value || null)}
              placeholder="Senior Marketing Analyst"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="goal">Objectif (goal_crewai)</Label>
            <Textarea
              id="goal"
              value={formData.goal_crewai || ""}
              onChange={(e) => updateForm("goal_crewai", e.target.value || null)}
              placeholder="Analyser les tendances marketing et proposer des stratégies..."
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="backstory">Backstory</Label>
            <Textarea
              id="backstory"
              value={formData.backstory_crewai || ""}
              onChange={(e) => updateForm("backstory_crewai", e.target.value || null)}
              placeholder="Expert avec 10 ans d'expérience dans le marketing digital..."
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="mission">Mission</Label>
            <Textarea
              id="mission"
              value={formData.mission || ""}
              onChange={(e) => updateForm("mission", e.target.value || null)}
              placeholder="Votre mission principale est de..."
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="instructions">Instructions personnalisées</Label>
            <Textarea
              id="instructions"
              value={formData.instructions || ""}
              onChange={(e) => updateForm("instructions", e.target.value || null)}
              placeholder="Instructions spécifiques pour guider le comportement..."
              rows={3}
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="maxIter">Max Iterations</Label>
              <Input
                id="maxIter"
                type="number"
                min={1}
                max={50}
                value={formData.max_iter}
                onChange={(e) => updateForm("max_iter", parseInt(e.target.value) || 10)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxRpm">Max RPM</Label>
              <Input
                id="maxRpm"
                type="number"
                min={1}
                max={100}
                value={formData.max_rpm}
                onChange={(e) => updateForm("max_rpm", parseInt(e.target.value) || 60)}
              />
            </div>
            <div className="flex items-center justify-center pt-6">
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.allow_delegation}
                  onCheckedChange={(checked) => updateForm("allow_delegation", checked)}
                />
                <Label>Délégation</Label>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
