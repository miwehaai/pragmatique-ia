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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type AgentHealthStatus = "online" | "offline" | "error" | "not_deployed" | "unknown" | "checking";

interface AgentHealthBadgeProps {
  agentId: string;
  agentName?: string;
  initialStatus?: AgentHealthStatus;
  showRefresh?: boolean;
  size?: "sm" | "md";
  className?: string;
}

const STATUS_CONFIG: Record<AgentHealthStatus, { 
  label: string; 
  color: string; 
  bgColor: string;
  icon: typeof CheckCircle2;
  description: string;
}> = {
  online: { 
    label: "Opérationnel", 
    color: "text-green-600", 
    bgColor: "bg-green-100 dark:bg-green-900/30",
    icon: CheckCircle2,
    description: "L'agent est déployé et répond correctement"
  },
  offline: { 
    label: "Hors ligne", 
    color: "text-red-600", 
    bgColor: "bg-red-100 dark:bg-red-900/30",
    icon: WifiOff,
    description: "L'agent est déployé mais ne répond pas"
  },
  error: { 
    label: "Erreur", 
    color: "text-orange-600", 
    bgColor: "bg-orange-100 dark:bg-orange-900/30",
    icon: AlertTriangle,
    description: "L'agent rencontre une erreur de configuration"
  },
  not_deployed: { 
    label: "Non déployé", 
    color: "text-slate-500", 
    bgColor: "bg-slate-100 dark:bg-slate-800",
    icon: Cloud,
    description: "Agent template - pas encore déployé chez un client"
  },
  unknown: { 
    label: "Inconnu", 
    color: "text-slate-400", 
    bgColor: "bg-slate-50 dark:bg-slate-900",
    icon: HelpCircle,
    description: "Statut non vérifié"
  },
  checking: { 
    label: "Vérification...", 
    color: "text-blue-600", 
    bgColor: "bg-blue-100 dark:bg-blue-900/30",
    icon: Loader2,
    description: "Vérification en cours"
  },
};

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
  const [latency, setLatency] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const checkHealth = async () => {
    setIsChecking(true);
    setStatus("checking");

    try {
      const { data, error } = await supabase.functions.invoke("agent-health-check", {
        body: { agentId },
      });

      if (error) throw error;

      if (data?.results?.[0]) {
        const result = data.results[0];
        setStatus(result.status);
        setLatency(result.latencyMs);
        setMessage(result.message);
        setLastCheck(new Date());
      }
    } catch (err) {
      console.error("Health check failed:", err);
      setStatus("error");
      setMessage("Erreur lors de la vérification");
      toast.error("Erreur lors de la vérification de l'agent");
    } finally {
      setIsChecking(false);
    }
  };

  const config = STATUS_CONFIG[status];
  const Icon = config.icon;
  const isSmall = size === "sm";

  return (
    <TooltipProvider>
      <div className={cn("flex items-center gap-1.5", className)}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge 
              variant="secondary"
              className={cn(
                "gap-1 cursor-default",
                config.bgColor,
                config.color,
                isSmall ? "text-xs px-1.5 py-0.5" : "text-sm"
              )}
            >
              <Icon className={cn(
                isSmall ? "w-3 h-3" : "w-3.5 h-3.5",
                status === "checking" && "animate-spin"
              )} />
              {!isSmall && config.label}
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs">
            <div className="space-y-1">
              <p className="font-medium">{agentName || "Agent"}: {config.label}</p>
              <p className="text-xs text-muted-foreground">{config.description}</p>
              {latency !== null && (
                <p className="text-xs">Latence: {latency}ms</p>
              )}
              {message && status !== "online" && status !== "not_deployed" && (
                <p className="text-xs text-orange-600">{message}</p>
              )}
              {lastCheck && (
                <p className="text-xs text-muted-foreground">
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
                className={cn(
                  "h-6 w-6",
                  isSmall && "h-5 w-5"
                )}
                onClick={checkHealth}
                disabled={isChecking}
              >
                <RefreshCw className={cn(
                  isSmall ? "w-3 h-3" : "w-3.5 h-3.5",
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
 * Compact version for tables/lists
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
            "w-6 h-6 rounded-full flex items-center justify-center",
            config.bgColor,
            className
          )}>
            <Icon className={cn("w-3.5 h-3.5", config.color)} />
          </div>
        </TooltipTrigger>
        <TooltipContent>{config.label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
