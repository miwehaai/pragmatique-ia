import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Wifi,
  WifiOff,
  Cloud,
  Server,
  HelpCircle,
  Zap,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

// 4 distinct states + checking + unknown
export type AgentHealthStatus = 
  | "operational"    // All tests passed - fully functional
  | "degraded"       // Partially working (ping ok but model/functional test failed)
  | "offline"        // Not responding at all
  | "not_deployed"   // Template only, no deployment
  | "unknown"        // Status not checked yet
  | "checking";      // Currently checking

interface AgentHealthBadgeProps {
  agentId: string;
  agentName?: string;
  initialStatus?: AgentHealthStatus;
  showRefresh?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const STATUS_CONFIG: Record<AgentHealthStatus, { 
  label: string; 
  color: string; 
  bgColor: string;
  borderColor: string;
  icon: typeof CheckCircle2;
  description: string;
  pulse?: boolean;
}> = {
  operational: { 
    label: "Opérationnel", 
    color: "text-green-700 dark:text-green-400", 
    bgColor: "bg-green-100 dark:bg-green-900/40",
    borderColor: "border-green-500/40",
    icon: CheckCircle2,
    description: "Agent déployé, modèle chargé, répond aux tests",
    pulse: true,
  },
  degraded: { 
    label: "Dégradé", 
    color: "text-amber-700 dark:text-amber-400", 
    bgColor: "bg-amber-100 dark:bg-amber-900/40",
    borderColor: "border-amber-500/40",
    icon: AlertTriangle,
    description: "Serveur accessible mais performances réduites ou test fonctionnel échoué",
  },
  offline: { 
    label: "Hors ligne", 
    color: "text-red-700 dark:text-red-400", 
    bgColor: "bg-red-100 dark:bg-red-900/40",
    borderColor: "border-red-500/40",
    icon: WifiOff,
    description: "Agent déployé mais le serveur ne répond pas",
  },
  not_deployed: { 
    label: "Non déployé", 
    color: "text-slate-600 dark:text-slate-400", 
    bgColor: "bg-slate-100 dark:bg-slate-800",
    borderColor: "border-slate-300 dark:border-slate-600",
    icon: Cloud,
    description: "Template bibliothèque - pas encore déployé chez un client",
  },
  unknown: { 
    label: "Inconnu", 
    color: "text-slate-500 dark:text-slate-400", 
    bgColor: "bg-slate-50 dark:bg-slate-900",
    borderColor: "border-slate-200 dark:border-slate-700",
    icon: HelpCircle,
    description: "Statut non vérifié - cliquez sur Rafraîchir",
  },
  checking: { 
    label: "Vérification...", 
    color: "text-blue-700 dark:text-blue-400", 
    bgColor: "bg-blue-100 dark:bg-blue-900/40",
    borderColor: "border-blue-500/40",
    icon: Loader2,
    description: "Test de santé en cours...",
  },
};

interface HealthCheckResult {
  status: AgentHealthStatus;
  latencyMs: number | null;
  message?: string;
  pingOk?: boolean;
  modelLoaded?: boolean | null;
  functionalTest?: boolean | null;
  errorDetails?: string;
  deploymentTarget?: string;
}

export function AgentHealthBadge({ 
  agentId, 
  agentName,
  initialStatus = "unknown",
  showRefresh = true,
  size = "md",
  className 
}: AgentHealthBadgeProps) {
  const [status, setStatus] = useState<AgentHealthStatus>(initialStatus);
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheck, setLastCheck] = useState<Date | null>(null);
  const [healthResult, setHealthResult] = useState<HealthCheckResult | null>(null);

  const checkHealth = async () => {
    setIsChecking(true);
    setStatus("checking");

    try {
      const { data, error } = await supabase.functions.invoke("agent-health-check", {
        body: { agentId, deepTest: true },
      });

      if (error) throw error;

      if (data?.results?.[0]) {
        const result = data.results[0];
        setStatus(result.status as AgentHealthStatus);
        setHealthResult({
          status: result.status,
          latencyMs: result.latencyMs,
          message: result.message,
          pingOk: result.pingOk,
          modelLoaded: result.modelLoaded,
          functionalTest: result.functionalTest,
          errorDetails: result.errorDetails,
          deploymentTarget: result.deploymentTarget,
        });
        setLastCheck(new Date());
      }
    } catch (err) {
      console.error("Health check failed:", err);
      setStatus("offline");
      setHealthResult({
        status: "offline",
        latencyMs: null,
        message: "Erreur lors de la vérification",
      });
      toast.error("Erreur lors de la vérification de l'agent");
    } finally {
      setIsChecking(false);
    }
  };

  const config = STATUS_CONFIG[status];
  const Icon = config.icon;
  
  const sizeClasses = {
    sm: { badge: "text-xs px-1.5 py-0.5", icon: "w-3 h-3", button: "h-5 w-5" },
    md: { badge: "text-sm px-2 py-0.5", icon: "w-3.5 h-3.5", button: "h-6 w-6" },
    lg: { badge: "text-sm px-3 py-1", icon: "w-4 h-4", button: "h-7 w-7" },
  };
  const sizes = sizeClasses[size];

  return (
    <TooltipProvider>
      <div className={cn("flex items-center gap-1.5", className)}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge 
              variant="outline"
              className={cn(
                "gap-1.5 cursor-default font-medium border",
                config.bgColor,
                config.color,
                config.borderColor,
                sizes.badge,
                config.pulse && status === "operational" && "animate-pulse"
              )}
            >
              <Icon className={cn(
                sizes.icon,
                status === "checking" && "animate-spin"
              )} />
              {size !== "sm" && config.label}
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-sm p-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Icon className={cn("w-4 h-4", config.color)} />
                <p className="font-semibold">{agentName || "Agent"}</p>
              </div>
              
              <p className="text-xs text-muted-foreground">{config.description}</p>
              
              {healthResult && (
                <div className="pt-2 border-t space-y-1.5">
                  {/* Test details */}
                  <div className="flex items-center gap-4 text-xs">
                    <div className="flex items-center gap-1.5">
                      <Wifi className={cn("w-3 h-3", healthResult.pingOk ? "text-green-500" : "text-red-500")} />
                      <span>Ping</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Server className={cn("w-3 h-3", healthResult.modelLoaded ? "text-green-500" : healthResult.modelLoaded === false ? "text-red-500" : "text-slate-400")} />
                      <span>Modèle</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Zap className={cn("w-3 h-3", healthResult.functionalTest ? "text-green-500" : healthResult.functionalTest === false ? "text-amber-500" : "text-slate-400")} />
                      <span>Fonctionnel</span>
                    </div>
                  </div>
                  
                  {healthResult.latencyMs !== null && (
                    <p className="text-xs">
                      <span className="text-muted-foreground">Latence:</span>{" "}
                      <span className={cn(
                        "font-medium",
                        healthResult.latencyMs < 500 ? "text-green-600" :
                        healthResult.latencyMs < 2000 ? "text-amber-600" : "text-red-600"
                      )}>
                        {healthResult.latencyMs}ms
                      </span>
                    </p>
                  )}
                  
                  {healthResult.message && (
                    <p className="text-xs text-muted-foreground">{healthResult.message}</p>
                  )}
                  
                  {healthResult.errorDetails && (
                    <p className="text-xs text-red-600 flex items-start gap-1">
                      <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                      {healthResult.errorDetails}
                    </p>
                  )}
                  
                  {healthResult.deploymentTarget && (
                    <p className="text-xs">
                      <span className="text-muted-foreground">Cible:</span>{" "}
                      <span className="font-medium capitalize">{healthResult.deploymentTarget}</span>
                    </p>
                  )}
                </div>
              )}
              
              {lastCheck && (
                <p className="text-xs text-muted-foreground pt-1">
                  Vérifié: {lastCheck.toLocaleTimeString("fr-FR")}
                </p>
              )}
            </div>
          </TooltipContent>
        </Tooltip>

        {showRefresh && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={cn(sizes.button, "hover:bg-muted")}
                onClick={checkHealth}
                disabled={isChecking}
              >
                <RefreshCw className={cn(
                  sizes.icon,
                  isChecking && "animate-spin"
                )} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Vérifier la santé</TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  );
}

/**
 * Compact version for tables/lists - shows just the colored dot
 */
export function AgentHealthDot({ 
  status,
  className 
}: { 
  status: AgentHealthStatus;
  className?: string;
}) {
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger>
          <div className={cn(
            "w-6 h-6 rounded-full flex items-center justify-center border",
            config.bgColor,
            config.borderColor,
            className
          )}>
            <Icon className={cn("w-3.5 h-3.5", config.color)} />
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <div className="flex items-center gap-1.5">
            <Icon className={cn("w-3.5 h-3.5", config.color)} />
            {config.label}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * Inline status indicator for cards
 */
export function AgentStatusIndicator({
  status,
  showLabel = true,
  size = "sm",
}: {
  status: AgentHealthStatus;
  showLabel?: boolean;
  size?: "xs" | "sm" | "md";
}) {
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;
  
  const sizeClasses = {
    xs: "w-2 h-2",
    sm: "w-2.5 h-2.5",
    md: "w-3 h-3",
  };

  return (
    <div className="flex items-center gap-1.5">
      <span className={cn(
        "rounded-full",
        sizeClasses[size],
        status === "operational" && "bg-green-500",
        status === "degraded" && "bg-amber-500",
        status === "offline" && "bg-red-500",
        status === "not_deployed" && "bg-slate-400",
        status === "unknown" && "bg-slate-300",
        status === "checking" && "bg-blue-500 animate-pulse",
      )} />
      {showLabel && (
        <span className={cn("text-xs font-medium", config.color)}>
          {config.label}
        </span>
      )}
    </div>
  );
}
