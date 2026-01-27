import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Cloud, Server, Shield, Activity, Cpu, GitBranch,
  Play, Pause, Square, Lock, Info
} from "lucide-react";

// Ce tab est visible UNIQUEMENT pour les agents/équipes DÉPLOYÉS
// Il affiche la configuration runtime en lecture seule (pas de modification du design)

export interface DeploymentInfo {
  id: string;
  status: "running" | "paused" | "stopped";
  environment: "sovereign" | "cloud" | "hybrid";
  mode: "saas" | "sovereign" | "hybrid";
  concurrency_limit: number;
  gpu_priority: number;
  models_used: string[];
  agent_version: string;
  models_version: string;
  deployed_at: string;
  endpoint_url?: string | null;
}

interface RuntimeDeploymentTabProps {
  deployment?: DeploymentInfo | null;
  isTemplate: boolean;
}

export function RuntimeDeploymentTab({ deployment, isTemplate }: RuntimeDeploymentTabProps) {
  // Si c'est un template, afficher un message d'information
  if (isTemplate || !deployment) {
    return (
      <div className="space-y-6">
        <Alert>
          <Info className="w-4 h-4" />
          <AlertDescription>
            Cet onglet affiche les informations de déploiement. 
            Seuls les agents et équipes déployés ont une configuration runtime.
          </AlertDescription>
        </Alert>

        <Card className="opacity-60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cloud className="w-5 h-5 text-muted-foreground" />
              Pas encore déployé
            </CardTitle>
            <CardDescription>
              Déployez cet agent pour voir sa configuration runtime
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const StatusIcon = {
    running: Play,
    paused: Pause,
    stopped: Square,
  }[deployment.status];

  const statusColors = {
    running: "text-green-500 bg-green-500/10 border-green-500/30",
    paused: "text-amber-500 bg-amber-500/10 border-amber-500/30",
    stopped: "text-red-500 bg-red-500/10 border-red-500/30",
  };

  const modeLabels = {
    saas: { label: "SaaS", icon: Cloud, color: "text-blue-500" },
    sovereign: { label: "Souverain", icon: Shield, color: "text-green-500" },
    hybrid: { label: "Hybride", icon: Server, color: "text-purple-500" },
  };

  const ModeConfig = modeLabels[deployment.mode];

  return (
    <div className="space-y-6">
      {/* Avertissement lecture seule */}
      <Alert className="border-amber-500/30 bg-amber-500/5">
        <Lock className="w-4 h-4 text-amber-500" />
        <AlertDescription className="text-amber-700 dark:text-amber-400">
          Configuration runtime en <strong>lecture seule</strong>. 
          Pour modifier le design de l'agent, utilisez les onglets précédents.
        </AlertDescription>
      </Alert>

      {/* Statut et environnement */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Statut du déploiement
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {/* Statut */}
            <div className={`p-4 rounded-lg border-2 ${statusColors[deployment.status]}`}>
              <div className="flex items-center gap-3">
                <StatusIcon className="w-6 h-6" />
                <div>
                  <Label className="font-medium capitalize">{deployment.status}</Label>
                  <p className="text-xs opacity-70">
                    {deployment.status === "running" && "Agent actif et opérationnel"}
                    {deployment.status === "paused" && "Agent en pause temporaire"}
                    {deployment.status === "stopped" && "Agent arrêté"}
                  </p>
                </div>
              </div>
            </div>

            {/* Mode */}
            <div className="p-4 rounded-lg border bg-muted/30">
              <div className="flex items-center gap-3">
                <ModeConfig.icon className={`w-6 h-6 ${ModeConfig.color}`} />
                <div>
                  <Label className="font-medium">{ModeConfig.label}</Label>
                  <p className="text-xs text-muted-foreground">
                    Mode de déploiement
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Environnement */}
          <div className="p-4 bg-muted/30 rounded-lg">
            <div className="flex items-center gap-3 mb-3">
              <Server className="w-5 h-5 text-primary" />
              <div>
                <Label className="font-medium">Environnement</Label>
                <p className="text-xs text-muted-foreground">
                  Infrastructure d'exécution
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="font-mono text-xs">
                ollama.i-a.partners
              </Badge>
              <Badge variant="outline" className="text-green-500 border-green-500">
                <Activity className="w-3 h-3 mr-1" />
                Connecté
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ressources */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-primary" />
            Ressources allouées
          </CardTitle>
          <CardDescription>
            Configuration de l'exécution (lecture seule)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-muted/30 rounded-lg">
              <Label className="text-xs text-muted-foreground">Limite de concurrence</Label>
              <p className="text-2xl font-bold">{deployment.concurrency_limit}</p>
              <p className="text-xs text-muted-foreground">exécutions simultanées max</p>
            </div>
            <div className="p-4 bg-muted/30 rounded-lg">
              <Label className="text-xs text-muted-foreground">Priorité GPU</Label>
              <p className="text-2xl font-bold">{deployment.gpu_priority}</p>
              <p className="text-xs text-muted-foreground">sur l'échelle 1-10</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modèles utilisés */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-primary" />
            Modèles effectivement utilisés
          </CardTitle>
          <CardDescription>
            Modèles GPU chargés pour cette instance
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {deployment.models_used.map((model) => (
              <Badge key={model} variant="secondary" className="py-1.5 px-3">
                <Cpu className="w-3 h-3 mr-1" />
                {model}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Versions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-primary" />
            Versions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-muted/30 rounded-lg">
              <Label className="text-xs text-muted-foreground">Version agent</Label>
              <p className="font-mono text-sm">{deployment.agent_version}</p>
            </div>
            <div className="p-4 bg-muted/30 rounded-lg">
              <Label className="text-xs text-muted-foreground">Version modèles</Label>
              <p className="font-mono text-sm">{deployment.models_version}</p>
            </div>
          </div>
          <div className="mt-4 p-3 bg-muted/20 rounded-lg text-xs text-muted-foreground">
            Déployé le {new Date(deployment.deployed_at).toLocaleDateString("fr-FR", {
              day: "numeric",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </div>
        </CardContent>
      </Card>

      {/* Actions interdites */}
      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <Lock className="w-5 h-5" />
            Modifications interdites (runtime)
          </CardTitle>
          <CardDescription>
            Ces éléments ne peuvent pas être modifiés sur un déploiement actif
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              <Lock className="w-3 h-3" /> Rôle de l'agent
            </li>
            <li className="flex items-center gap-2">
              <Lock className="w-3 h-3" /> Outils disponibles
            </li>
            <li className="flex items-center gap-2">
              <Lock className="w-3 h-3" /> Sous-agents assignés
            </li>
            <li className="flex items-center gap-2">
              <Lock className="w-3 h-3" /> Prompts système
            </li>
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            Pour modifier ces éléments, mettez à jour le template source puis resynchronisez.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
