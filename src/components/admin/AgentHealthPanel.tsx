import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import {
  Activity,
  Bot,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Server,
  Wifi,
  WifiOff,
  Cloud,
  Zap,
  Timer,
  HelpCircle,
  Loader2,
  Crown,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

interface HealthResult {
  agentId: string;
  agentName: string;
  status: "online" | "offline" | "error" | "not_deployed" | "unknown";
  latencyMs: number | null;
  message?: string;
  deploymentTarget?: string;
  lastChecked: string;
}

interface HealthSummary {
  total: number;
  online: number;
  offline: number;
  error: number;
  notDeployed: number;
  avgLatency: number;
}

const STATUS_CONFIG = {
  online: { 
    label: "Opérationnel", 
    color: "text-green-600", 
    bgColor: "bg-green-100 dark:bg-green-900/30",
    borderColor: "border-green-500/30",
    icon: CheckCircle2,
  },
  offline: { 
    label: "Hors ligne", 
    color: "text-red-600", 
    bgColor: "bg-red-100 dark:bg-red-900/30",
    borderColor: "border-red-500/30",
    icon: WifiOff,
  },
  error: { 
    label: "Erreur", 
    color: "text-orange-600", 
    bgColor: "bg-orange-100 dark:bg-orange-900/30",
    borderColor: "border-orange-500/30",
    icon: AlertTriangle,
  },
  not_deployed: { 
    label: "Template", 
    color: "text-slate-500", 
    bgColor: "bg-slate-100 dark:bg-slate-800",
    borderColor: "border-slate-300",
    icon: Cloud,
  },
  unknown: { 
    label: "Inconnu", 
    color: "text-slate-400", 
    bgColor: "bg-slate-50 dark:bg-slate-900",
    borderColor: "border-slate-200",
    icon: HelpCircle,
  },
};

interface AgentHealthPanelProps {
  className?: string;
}

export function AgentHealthPanel({ className }: AgentHealthPanelProps) {
  const queryClient = useQueryClient();
  const [isChecking, setIsChecking] = useState(false);
  const [results, setResults] = useState<HealthResult[]>([]);
  const [summary, setSummary] = useState<HealthSummary | null>(null);
  const [lastFullCheck, setLastFullCheck] = useState<Date | null>(null);

  // Fetch agents for display
  const { data: agents = [] } = useQuery({
    queryKey: ["agents-for-health"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select("id, nom, prenom, actif, agent_type, categorie")
        .eq("actif", true)
        .order("nom");
      if (error) throw error;
      return data;
    },
  });

  const runHealthCheck = async () => {
    setIsChecking(true);
    
    try {
      const { data, error } = await supabase.functions.invoke("agent-health-check", {
        body: { checkAll: true },
      });

      if (error) throw error;

      setResults(data.results || []);
      setSummary(data.summary || null);
      setLastFullCheck(new Date());
      
      // Invalidate agent-status queries
      queryClient.invalidateQueries({ queryKey: ["agent-statuses"] });
      
      const online = data.summary?.online || 0;
      const total = data.summary?.total || 0;
      toast.success(`Vérification terminée: ${online}/${total} agents opérationnels`);
      
    } catch (err) {
      console.error("Health check failed:", err);
      toast.error("Erreur lors de la vérification");
    } finally {
      setIsChecking(false);
    }
  };

  // Merge agents with results
  const agentHealthData = agents.map(agent => {
    const result = results.find(r => r.agentId === agent.id);
    return {
      ...agent,
      health: result || null,
    };
  });

  const healthPercent = summary 
    ? Math.round((summary.online / (summary.total - summary.notDeployed || 1)) * 100)
    : 0;

  return (
    <div className={cn("space-y-6", className)}>
      {/* Header with action */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Santé des Agents
          </h3>
          {lastFullCheck && (
            <p className="text-sm text-muted-foreground">
              Dernière vérification: {formatDistanceToNow(lastFullCheck, { addSuffix: true, locale: fr })}
            </p>
          )}
        </div>
        <Button onClick={runHealthCheck} disabled={isChecking}>
          <RefreshCw className={cn("w-4 h-4 mr-2", isChecking && "animate-spin")} />
          {isChecking ? "Vérification..." : "Vérifier tous les agents"}
        </Button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total</p>
                  <p className="text-2xl font-bold">{summary.total}</p>
                </div>
                <Bot className="w-8 h-8 text-primary" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-green-500/30">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Opérationnels</p>
                  <p className="text-2xl font-bold text-green-600">{summary.online}</p>
                </div>
                <CheckCircle2 className="w-8 h-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
          
          <Card className={summary.offline > 0 ? "border-red-500/30" : ""}>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Hors ligne</p>
                  <p className="text-2xl font-bold text-red-600">{summary.offline}</p>
                </div>
                <WifiOff className="w-8 h-8 text-red-500" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Templates</p>
                  <p className="text-2xl font-bold text-slate-500">{summary.notDeployed}</p>
                </div>
                <Cloud className="w-8 h-8 text-slate-400" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Latence moy.</p>
                  <p className="text-2xl font-bold">{summary.avgLatency}ms</p>
                </div>
                <Timer className="w-8 h-8 text-primary" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Health Progress */}
      {summary && summary.total > summary.notDeployed && (
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Taux de disponibilité</span>
              <span className={cn(
                "text-sm font-bold",
                healthPercent >= 80 ? "text-green-600" : 
                healthPercent >= 50 ? "text-orange-600" : "text-red-600"
              )}>
                {healthPercent}%
              </span>
            </div>
            <Progress 
              value={healthPercent} 
              className={cn(
                "h-3",
                healthPercent >= 80 ? "[&>div]:bg-green-500" : 
                healthPercent >= 50 ? "[&>div]:bg-orange-500" : "[&>div]:bg-red-500"
              )}
            />
          </CardContent>
        </Card>
      )}

      {/* Agent Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {agentHealthData.map((agent) => {
          const status = agent.health?.status || "unknown";
          const config = STATUS_CONFIG[status];
          const Icon = config.icon;
          
          return (
            <Card key={agent.id} className={cn("relative overflow-hidden", config.borderColor)}>
              <div className={cn("absolute top-0 left-0 right-0 h-1", config.bgColor)} />
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {agent.agent_type === "orchestrator" ? (
                      <Crown className="w-4 h-4 text-purple-500" />
                    ) : (
                      <Wrench className="w-4 h-4 text-blue-500" />
                    )}
                    <CardTitle className="text-base">
                      {agent.prenom && `${agent.prenom} `}{agent.nom}
                    </CardTitle>
                  </div>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger>
                        <Badge className={cn("gap-1", config.bgColor, config.color)}>
                          <Icon className="w-3 h-3" />
                          {config.label}
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent>
                        {agent.health?.message || "Cliquez sur 'Vérifier' pour tester"}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                {agent.categorie && (
                  <CardDescription>{agent.categorie}</CardDescription>
                )}
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-muted-foreground">Type</p>
                    <p className="font-medium capitalize">{agent.agent_type}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Latence</p>
                    <p className="font-medium">
                      {agent.health?.latencyMs !== null ? `${agent.health.latencyMs}ms` : "-"}
                    </p>
                  </div>
                  {agent.health?.deploymentTarget && (
                    <div className="col-span-2">
                      <p className="text-muted-foreground">Déploiement</p>
                      <div className="flex items-center gap-1.5">
                        {agent.health.deploymentTarget === "central" ? (
                          <Cloud className="w-3.5 h-3.5 text-blue-500" />
                        ) : (
                          <Server className="w-3.5 h-3.5 text-purple-500" />
                        )}
                        <p className="font-medium capitalize">{agent.health.deploymentTarget}</p>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {agents.length === 0 && !isChecking && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Bot className="w-12 h-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">Aucun agent actif à vérifier</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
