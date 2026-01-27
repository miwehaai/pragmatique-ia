import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Cloud, Server, Globe, Cpu, RotateCcw, GitBranch, Shield, Activity } from "lucide-react";
import type { AgentFormData } from "../AgentUnifiedEditor";

interface DeploymentInfraTabProps {
  formData: AgentFormData;
  updateForm: <K extends keyof AgentFormData>(key: K, value: AgentFormData[K]) => void;
}

export function DeploymentInfraTab({ formData, updateForm }: DeploymentInfraTabProps) {
  const deploymentConfig = formData.deployment_config;

  const updateDeployment = <K extends keyof typeof deploymentConfig>(
    key: K,
    value: typeof deploymentConfig[K]
  ) => {
    updateForm("deployment_config", { ...deploymentConfig, [key]: value });
  };

  return (
    <div className="space-y-6">
      {/* Environment Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-primary" />
            Environnement de déploiement
          </CardTitle>
          <CardDescription>
            Choisissez où l'agent sera exécuté
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            {[
              {
                value: "sovereign",
                label: "Souverain",
                icon: Shield,
                desc: "GPU local sécurisé",
                color: "text-green-500",
              },
              {
                value: "cloud",
                label: "Cloud",
                icon: Cloud,
                desc: "Infrastructure cloud",
                color: "text-blue-500",
              },
              {
                value: "hybrid",
                label: "Hybride",
                icon: Globe,
                desc: "Mix local + cloud",
                color: "text-purple-500",
              },
            ].map((env) => {
              const Icon = env.icon;
              return (
                <button
                  key={env.value}
                  type="button"
                  onClick={() => updateDeployment("environment", env.value as any)}
                  className={`p-4 rounded-lg border-2 text-left transition-all ${
                    deploymentConfig.environment === env.value
                      ? "border-primary bg-primary/10"
                      : "border-muted hover:border-muted-foreground/50"
                  }`}
                >
                  <Icon className={`w-6 h-6 ${env.color} mb-2`} />
                  <div className="font-medium">{env.label}</div>
                  <p className="text-xs text-muted-foreground">{env.desc}</p>
                </button>
              );
            })}
          </div>

          {deploymentConfig.environment === "sovereign" && (
            <div className="mt-4 p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
              <div className="flex items-center gap-2 text-green-600 mb-2">
                <Shield className="w-5 h-5" />
                <span className="font-medium">Mode Souverain Actif</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Exécution sur le serveur GPU local (ollama.i-a.partners) avec données
                hébergées en France. Aucune donnée ne quitte l'infrastructure souveraine.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* GPU Resources */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-primary" />
            Ressources GPU
          </CardTitle>
          <CardDescription>
            Configuration des ressources de calcul
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Limite de concurrence</Label>
              <Input
                type="number"
                min={1}
                max={10}
                value={deploymentConfig.concurrency_limit}
                onChange={(e) =>
                  updateDeployment("concurrency_limit", parseInt(e.target.value) || 2)
                }
              />
              <p className="text-xs text-muted-foreground">
                Nombre max d'exécutions simultanées
              </p>
            </div>

            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg h-fit">
              <div>
                <Label className="font-medium">Auto-scaling</Label>
                <p className="text-xs text-muted-foreground">
                  Ajuste les ressources automatiquement
                </p>
              </div>
              <Switch
                checked={deploymentConfig.auto_scaling}
                onCheckedChange={(checked) => updateDeployment("auto_scaling", checked)}
              />
            </div>
          </div>

          {/* GPU Server info */}
          <div className="p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Server className="w-5 h-5 text-primary" />
                <span className="font-medium">Serveur GPU Principal</span>
              </div>
              <Badge variant="outline" className="text-green-500 border-green-500">
                <Activity className="w-3 h-3 mr-1" />
                En ligne
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Endpoint:</span>
                <p className="font-mono text-xs mt-1">ollama.i-a.partners</p>
              </div>
              <div>
                <span className="text-muted-foreground">Modèles chargés:</span>
                <div className="flex gap-1 mt-1 flex-wrap">
                  <Badge variant="secondary" className="text-xs">Mistral 7B</Badge>
                  <Badge variant="secondary" className="text-xs">BakLLaVA</Badge>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Versioning */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-primary" />
            Versioning & Rollback
          </CardTitle>
          <CardDescription>
            Gestion des versions de l'agent
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              <GitBranch className="w-5 h-5 text-blue-500" />
              <div>
                <Label className="font-medium">Versioning activé</Label>
                <p className="text-xs text-muted-foreground">
                  Conserve l'historique des modifications
                </p>
              </div>
            </div>
            <Switch
              checked={deploymentConfig.versioning_enabled}
              onCheckedChange={(checked) => updateDeployment("versioning_enabled", checked)}
            />
          </div>

          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              <RotateCcw className="w-5 h-5 text-amber-500" />
              <div>
                <Label className="font-medium">Rollback possible</Label>
                <p className="text-xs text-muted-foreground">
                  Permet de revenir à une version précédente
                </p>
              </div>
            </div>
            <Switch
              checked={deploymentConfig.rollback_enabled}
              onCheckedChange={(checked) => updateDeployment("rollback_enabled", checked)}
              disabled={!deploymentConfig.versioning_enabled}
            />
          </div>
        </CardContent>
      </Card>

      {/* Deployment modes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-primary" />
            Modes de déploiement
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            <div className="p-4 bg-muted/50 rounded-lg text-center">
              <div className="text-2xl mb-2">🏢</div>
              <div className="font-medium">SaaS</div>
              <p className="text-xs text-muted-foreground">Multi-tenant cloud</p>
              <Badge variant="outline" className="mt-2">Disponible</Badge>
            </div>
            <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg text-center">
              <div className="text-2xl mb-2">🛡️</div>
              <div className="font-medium">Souverain</div>
              <p className="text-xs text-muted-foreground">GPU local dédié</p>
              <Badge className="mt-2 bg-green-500">Actif</Badge>
            </div>
            <div className="p-4 bg-muted/50 rounded-lg text-center">
              <div className="text-2xl mb-2">🔀</div>
              <div className="font-medium">Hybride</div>
              <p className="text-xs text-muted-foreground">Mix intelligent</p>
              <Badge variant="outline" className="mt-2">Disponible</Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
