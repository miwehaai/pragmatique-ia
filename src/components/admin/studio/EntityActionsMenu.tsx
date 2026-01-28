/**
 * EntityActionsMenu - Consolidated actions dropdown for agents, crews, deployments
 */
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  MoreHorizontal,
  Pencil,
  Trash2,
  Copy,
  Rocket,
  Upload,
  History,
  Eye,
  MessagesSquare,
  Activity,
  GraduationCap,
  Settings2,
  Users,
  Play,
  Pause,
  RefreshCw,
  Power,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface EntityAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  variant?: "default" | "destructive";
  disabled?: boolean;
  hidden?: boolean;
}

interface EntityActionsMenuProps {
  entityType: "agent" | "crew" | "deployment";
  entityName?: string;
  actions: EntityAction[];
  triggerClassName?: string;
  align?: "start" | "center" | "end";
}

export function EntityActionsMenu({
  entityType,
  entityName,
  actions,
  triggerClassName,
  align = "end",
}: EntityActionsMenuProps) {
  const visibleActions = actions.filter(a => !a.hidden);
  
  // Group actions by type
  const primaryActions = visibleActions.filter(a => 
    ["edit", "view", "settings", "configure"].includes(a.id)
  );
  const operationActions = visibleActions.filter(a => 
    ["deploy", "deploy-wizard", "quick-deploy", "chat", "monitoring", "training", "execute", "sync"].includes(a.id)
  );
  const utilityActions = visibleActions.filter(a => 
    ["duplicate", "history"].includes(a.id)
  );
  const dangerActions = visibleActions.filter(a => 
    ["delete", "pause", "killswitch"].includes(a.id)
  );
  const otherActions = visibleActions.filter(a => 
    ![...primaryActions, ...operationActions, ...utilityActions, ...dangerActions].map(x => x.id).includes(a.id)
  );

  if (visibleActions.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("h-8 w-8", triggerClassName)}
        >
          <MoreHorizontal className="w-4 h-4" />
          <span className="sr-only">Actions pour {entityName || entityType}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-52">
        {entityName && (
          <>
            <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
              {entityName}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
          </>
        )}
        
        {/* Primary actions */}
        {primaryActions.map(action => (
          <DropdownMenuItem
            key={action.id}
            onClick={action.onClick}
            disabled={action.disabled}
            className={cn(action.variant === "destructive" && "text-destructive")}
          >
            {action.icon}
            <span className="ml-2">{action.label}</span>
          </DropdownMenuItem>
        ))}
        
        {/* Operations */}
        {operationActions.length > 0 && primaryActions.length > 0 && (
          <DropdownMenuSeparator />
        )}
        {operationActions.map(action => (
          <DropdownMenuItem
            key={action.id}
            onClick={action.onClick}
            disabled={action.disabled}
            className={cn(action.variant === "destructive" && "text-destructive")}
          >
            {action.icon}
            <span className="ml-2">{action.label}</span>
          </DropdownMenuItem>
        ))}

        {/* Other actions */}
        {otherActions.length > 0 && (operationActions.length > 0 || primaryActions.length > 0) && (
          <DropdownMenuSeparator />
        )}
        {otherActions.map(action => (
          <DropdownMenuItem
            key={action.id}
            onClick={action.onClick}
            disabled={action.disabled}
            className={cn(action.variant === "destructive" && "text-destructive")}
          >
            {action.icon}
            <span className="ml-2">{action.label}</span>
          </DropdownMenuItem>
        ))}
        
        {/* Utility actions */}
        {utilityActions.length > 0 && (primaryActions.length > 0 || operationActions.length > 0 || otherActions.length > 0) && (
          <DropdownMenuSeparator />
        )}
        {utilityActions.map(action => (
          <DropdownMenuItem
            key={action.id}
            onClick={action.onClick}
            disabled={action.disabled}
          >
            {action.icon}
            <span className="ml-2">{action.label}</span>
          </DropdownMenuItem>
        ))}
        
        {/* Danger zone */}
        {dangerActions.length > 0 && (
          <>
            <DropdownMenuSeparator />
            {dangerActions.map(action => (
              <DropdownMenuItem
                key={action.id}
                onClick={action.onClick}
                disabled={action.disabled}
                className="text-destructive focus:text-destructive"
              >
                {action.icon}
                <span className="ml-2">{action.label}</span>
              </DropdownMenuItem>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// Preset action builders
export function buildAgentActions(agent: {
  id: string;
  nom: string;
  est_template?: boolean;
  usage_type?: string;
}, callbacks: {
  onEdit?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onDeploy?: () => void;
  onQuickDeploy?: () => void;
  onHistory?: () => void;
  onTraining?: () => void;
}): EntityAction[] {
  return [
    {
      id: "edit",
      label: "Modifier",
      icon: <Pencil className="w-4 h-4" />,
      onClick: callbacks.onEdit || (() => {}),
      hidden: !callbacks.onEdit,
    },
    {
      id: "deploy-wizard",
      label: "Déployer",
      icon: <Rocket className="w-4 h-4" />,
      onClick: callbacks.onDeploy || (() => {}),
      hidden: !callbacks.onDeploy,
    },
    {
      id: "quick-deploy",
      label: "Déploiement rapide",
      icon: <Upload className="w-4 h-4" />,
      onClick: callbacks.onQuickDeploy || (() => {}),
      hidden: !callbacks.onQuickDeploy || !["externe", "mixte"].includes(agent.usage_type || ""),
    },
    {
      id: "training",
      label: "Entraîner",
      icon: <GraduationCap className="w-4 h-4" />,
      onClick: callbacks.onTraining || (() => {}),
      hidden: !callbacks.onTraining || !agent.est_template,
    },
    {
      id: "duplicate",
      label: "Dupliquer",
      icon: <Copy className="w-4 h-4" />,
      onClick: callbacks.onDuplicate || (() => {}),
      hidden: !callbacks.onDuplicate,
    },
    {
      id: "history",
      label: "Historique",
      icon: <History className="w-4 h-4" />,
      onClick: callbacks.onHistory || (() => {}),
      hidden: !callbacks.onHistory,
    },
    {
      id: "delete",
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      onClick: callbacks.onDelete || (() => {}),
      variant: "destructive",
      hidden: !callbacks.onDelete,
    },
  ];
}

export function buildCrewActions(crew: {
  id: string;
  nom: string;
}, callbacks: {
  onView?: () => void;
  onEdit?: () => void;
  onDeploy?: () => void;
  onChat?: () => void;
  onMonitoring?: () => void;
  onHistory?: () => void;
  onDelete?: () => void;
  onSync?: () => void;
}): EntityAction[] {
  return [
    {
      id: "view",
      label: "Voir",
      icon: <Eye className="w-4 h-4" />,
      onClick: callbacks.onView || (() => {}),
      hidden: !callbacks.onView,
    },
    {
      id: "edit",
      label: "Modifier",
      icon: <Pencil className="w-4 h-4" />,
      onClick: callbacks.onEdit || (() => {}),
      hidden: !callbacks.onEdit,
    },
    {
      id: "deploy",
      label: "Déployer",
      icon: <Rocket className="w-4 h-4" />,
      onClick: callbacks.onDeploy || (() => {}),
      hidden: !callbacks.onDeploy,
    },
    {
      id: "chat",
      label: "Discuter",
      icon: <MessagesSquare className="w-4 h-4" />,
      onClick: callbacks.onChat || (() => {}),
      hidden: !callbacks.onChat,
    },
    {
      id: "monitoring",
      label: "Monitoring",
      icon: <Activity className="w-4 h-4" />,
      onClick: callbacks.onMonitoring || (() => {}),
      hidden: !callbacks.onMonitoring,
    },
    {
      id: "sync",
      label: "Synchroniser",
      icon: <RefreshCw className="w-4 h-4" />,
      onClick: callbacks.onSync || (() => {}),
      hidden: !callbacks.onSync,
    },
    {
      id: "history",
      label: "Historique",
      icon: <History className="w-4 h-4" />,
      onClick: callbacks.onHistory || (() => {}),
      hidden: !callbacks.onHistory,
    },
    {
      id: "delete",
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      onClick: callbacks.onDelete || (() => {}),
      variant: "destructive",
      hidden: !callbacks.onDelete,
    },
  ];
}

export function buildDeploymentActions(deployment: {
  id: string;
  nom: string;
  actif?: boolean;
  killswitch_activated?: boolean;
}, callbacks: {
  onConfigure?: () => void;
  onMonitoring?: () => void;
  onToggleStatus?: () => void;
  onKillswitch?: () => void;
  onSync?: () => void;
  onDelete?: () => void;
}): EntityAction[] {
  return [
    {
      id: "configure",
      label: "Configurer",
      icon: <Settings2 className="w-4 h-4" />,
      onClick: callbacks.onConfigure || (() => {}),
      hidden: !callbacks.onConfigure,
    },
    {
      id: "monitoring",
      label: "Monitoring",
      icon: <Activity className="w-4 h-4" />,
      onClick: callbacks.onMonitoring || (() => {}),
      hidden: !callbacks.onMonitoring,
    },
    {
      id: "sync",
      label: "Synchroniser",
      icon: <RefreshCw className="w-4 h-4" />,
      onClick: callbacks.onSync || (() => {}),
      hidden: !callbacks.onSync,
    },
    {
      id: "pause",
      label: deployment.actif ? "Pause" : "Activer",
      icon: deployment.actif ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />,
      onClick: callbacks.onToggleStatus || (() => {}),
      hidden: !callbacks.onToggleStatus,
    },
    {
      id: "killswitch",
      label: deployment.killswitch_activated ? "Désactiver killswitch" : "Activer killswitch",
      icon: <Power className="w-4 h-4" />,
      onClick: callbacks.onKillswitch || (() => {}),
      variant: deployment.killswitch_activated ? "default" : "destructive",
      hidden: !callbacks.onKillswitch,
    },
    {
      id: "delete",
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      onClick: callbacks.onDelete || (() => {}),
      variant: "destructive",
      hidden: !callbacks.onDelete,
    },
  ];
}
