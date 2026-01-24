import { useState, useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Play,
  AlertCircle,
  Clock,
  TrendingUp,
  Shield,
  BarChart3,
  Power,
  Rocket,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { AgentHealthStatus, AgentStatusIndicator } from "./AgentHealthBadge";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Area, AreaChart } from "recharts";

interface HealthResult {
  agentId: string;
  agentName: string;
  status: AgentHealthStatus;
  latencyMs: number | null;
  message?: string;
  deploymentTarget?: string;
  lastChecked: string;
  pingOk: boolean;
  modelLoaded: boolean | null;
  functionalTest: boolean | null;
  errorDetails?: string;
}

interface HealthSummary {
  total: number;
  operational: number;
  degraded: number;
  offline: number;
  notDeployed: number;
  avgLatency: number;
  availabilityRate: number;
  centralServerStatus?: {
    endpoint: string;
    modelsLoaded: boolean;
    modelCount: number;
    functionalTestPassed: boolean | null;
    latencyMs: number | null;
  } | null;
}

interface ErrorLog {
  agentId: string;
  agentName: string;
  error: string;
  timestamp: string;
}

const STATUS_CONFIG: Record<Exclude<AgentHealthStatus, "checking">, {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: typeof CheckCircle2;
}> = {
  operational: {
    label: "Opérationnel",
    color: "text-green-600",
    bgColor: "bg-green-100 dark:bg-green-900/30",
    borderColor: "border-green-500/30",
    icon: CheckCircle2,
  },
  degraded: {
    label: "Dégradé",
    color: "text-amber-600",
    bgColor: "bg-amber-100 dark:bg-amber-900/30",
    borderColor: "border-amber-500/30",
    icon: AlertTriangle,
  },
  offline: {
    label: "Hors ligne",
    color: "text-red-600",
    bgColor: "bg-red-100 dark:bg-red-900/30",
    borderColor: "border-red-500/30",
    icon: WifiOff,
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
  const [errorLogs, setErrorLogs] = useState<ErrorLog[]>([]);
  const [latencyHistory, setLatencyHistory] = useState<{ time: string; latency: number; status: string }[]>([]);
  const [testingAgentId, setTestingAgentId] = useState<string | null>(null);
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

  const runHealthCheck = useCallback(async (deepTest = true) => {
    setIsChecking(true);

    try {
      const { data, error } = await supabase.functions.invoke("agent-health-check", {
        body: { checkAll: true, deepTest },
      });

      if (error) throw error;

      const typedResults = (data.results || []).map((r: HealthResult) => ({
        ...r,
        status: r.status as AgentHealthStatus,
      }));
      
      setResults(typedResults);
      setSummary(data.summary || null);
      setLastFullCheck(new Date());

      // Extract error logs
      const errors: ErrorLog[] = typedResults
        .filter((r: HealthResult) => r.status === "offline" || r.status === "degraded")
        .map((r: HealthResult) => ({
          agentId: r.agentId,
          agentName: r.agentName,
          error: r.errorDetails || r.message || "Erreur inconnue",
          timestamp: r.lastChecked,
        }));
      setErrorLogs(errors);

      // Add to latency history for graph
      if (data.summary?.avgLatency) {
        setLatencyHistory(prev => {
          const newEntry = {
            time: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
            latency: data.summary.avgLatency,
            status: data.summary.operational === (data.summary.total - data.summary.notDeployed) 
              ? "ok" : "degraded"
          };
          const updated = [...prev, newEntry].slice(-12); // Keep last 12 data points
          return updated;
        });
      }

      queryClient.invalidateQueries({ queryKey: ["agent-statuses"] });

      const operational = data.summary?.operational || 0;
      const total = data.summary?.total || 0;
      const deployed = total - (data.summary?.notDeployed || 0);
      
      if (operational === deployed) {
        toast.success(`✅ Tous les agents déployés sont opérationnels (${operational}/${deployed})`);
      } else {
        toast.warning(`⚠️ ${operational}/${deployed} agents opérationnels`);
      }
    } catch (err) {
      console.error("Health check failed:", err);
      toast.error("Erreur lors de la vérification");
    } finally {
      setIsChecking(false);
    }
  }, [queryClient]);

  // Single agent test
  const testSingleAgent = async (agentId: string) => {
    setTestingAgentId(agentId);
    try {
      const { data, error } = await supabase.functions.invoke("agent-health-check", {
        body: { agentId, deepTest: true },
      });

      if (error) throw error;

      if (data?.results?.[0]) {
        const result = data.results[0];
        setResults(prev => 
          prev.map(r => r.agentId === agentId ? { ...r, ...result } : r)
        );
        
        if (result.status === "operational") {
          toast.success(`${result.agentName} est opérationnel`);
        } else {
          toast.warning(`${result.agentName}: ${result.message}`);
        }
      }
    } catch (err) {
      toast.error("Erreur lors du test");
    } finally {
      setTestingAgentId(null);
    }
  };

  // Quick stats for health summary
  const healthStats = useMemo(() => {
    if (!summary) return null;
    const deployed = summary.total - summary.notDeployed;
    const criticalCount = summary.offline;
    const warningCount = summary.degraded;
    return { deployed, criticalCount, warningCount };
  }, [summary]);

  // Merge agents with results
  const agentHealthData = agents.map(agent => {
    const result = results.find(r => r.agentId === agent.id);
    return {
      ...agent,
      health: result || null,
    };
  });

  // Calculate availability
  const deployed = summary ? summary.total - summary.notDeployed : 0;
  const availabilityPercent = deployed > 0 
    ? Math.round((summary?.operational || 0) / deployed * 100) 
    : 0;

  return (
    <div className={cn("space-y-6", className)}>
      {/* Header with actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Santé des Agents IA
          </h3>
          {lastFullCheck && (
            <p className="text-sm text-muted-foreground">
              Dernière vérification complète: {formatDistanceToNow(lastFullCheck, { addSuffix: true, locale: fr })}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => runHealthCheck(false)} 
            disabled={isChecking}
          >
            <Wifi className="w-4 h-4 mr-2" />
            Test rapide
          </Button>
          <Button onClick={() => runHealthCheck(true)} disabled={isChecking}>
            <RefreshCw className={cn("w-4 h-4 mr-2", isChecking && "animate-spin")} />
            {isChecking ? "Test en cours..." : "Test complet"}
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Total</p>
                  <p className="text-2xl font-bold">{summary.total}</p>
                </div>
                <Bot className="w-7 h-7 text-primary" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-green-500/30">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Opérationnels</p>
                  <p className="text-2xl font-bold text-green-600">{summary.operational}</p>
                </div>
                <CheckCircle2 className="w-7 h-7 text-green-500" />
              </div>
            </CardContent>
          </Card>

          <Card className={summary.degraded > 0 ? "border-amber-500/30" : ""}>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Dégradés</p>
                  <p className="text-2xl font-bold text-amber-600">{summary.degraded}</p>
                </div>
                <AlertTriangle className="w-7 h-7 text-amber-500" />
              </div>
            </CardContent>
          </Card>

          <Card className={summary.offline > 0 ? "border-red-500/30" : ""}>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Hors ligne</p>
                  <p className="text-2xl font-bold text-red-600">{summary.offline}</p>
                </div>
                <WifiOff className="w-7 h-7 text-red-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Templates</p>
                  <p className="text-2xl font-bold text-slate-500">{summary.notDeployed}</p>
                </div>
                <Cloud className="w-7 h-7 text-slate-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Latence moy.</p>
                  <p className={cn(
                    "text-2xl font-bold",
                    summary.avgLatency < 500 ? "text-green-600" :
                    summary.avgLatency < 2000 ? "text-amber-600" : "text-red-600"
                  )}>
                    {summary.avgLatency}ms
                  </p>
                </div>
                <Timer className="w-7 h-7 text-primary" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Availability Progress */}
      {summary && deployed > 0 && (
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium">Taux de disponibilité</span>
              </div>
              <span className={cn(
                "text-lg font-bold",
                availabilityPercent >= 90 ? "text-green-600" :
                availabilityPercent >= 70 ? "text-amber-600" : "text-red-600"
              )}>
                {availabilityPercent}%
              </span>
            </div>
            <Progress
              value={availabilityPercent}
              className={cn(
                "h-3",
                availabilityPercent >= 90 ? "[&>div]:bg-green-500" :
                availabilityPercent >= 70 ? "[&>div]:bg-amber-500" : "[&>div]:bg-red-500"
              )}
            />
            <p className="text-xs text-muted-foreground mt-2">
              {summary.operational} opérationnels sur {deployed} déployés
            </p>
          </CardContent>
        </Card>
      )}

      {/* Latency History Chart */}
      {latencyHistory.length > 1 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" />
              Historique de latence
            </CardTitle>
            <CardDescription>Latence moyenne sur les dernières vérifications</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[150px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={latencyHistory}>
                  <defs>
                    <linearGradient id="latencyGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    dataKey="time" 
                    tick={{ fontSize: 10 }} 
                    className="text-muted-foreground"
                  />
                  <YAxis 
                    tick={{ fontSize: 10 }} 
                    className="text-muted-foreground"
                    tickFormatter={(v) => `${v}ms`}
                  />
                  <RechartsTooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-background border rounded-lg shadow-lg p-2 text-sm">
                            <p className="font-medium">{payload[0].payload.time}</p>
                            <p className={cn(
                              payload[0].value && Number(payload[0].value) < 500 ? "text-green-600" :
                              payload[0].value && Number(payload[0].value) < 2000 ? "text-amber-600" : "text-red-600"
                            )}>
                              {payload[0].value}ms
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="latency" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={2}
                    fill="url(#latencyGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Central Server Status */}
      {summary?.centralServerStatus && (
        <Card className="border-primary/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Server className="w-4 h-4 text-primary" />
              Serveur Central Ollama
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Statut</p>
                <div className="flex items-center gap-1.5">
                  {summary.centralServerStatus.modelsLoaded ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                      <span className="font-medium text-green-600">En ligne</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-red-500" />
                      <span className="font-medium text-red-600">Hors ligne</span>
                    </>
                  )}
                </div>
              </div>
              <div>
                <p className="text-muted-foreground">Modèles</p>
                <p className="font-medium">{summary.centralServerStatus.modelCount} chargés</p>
              </div>
              <div>
                <p className="text-muted-foreground">Test fonctionnel</p>
                <div className="flex items-center gap-1.5">
                  {summary.centralServerStatus.functionalTestPassed ? (
                    <>
                      <Zap className="w-4 h-4 text-green-500" />
                      <span className="font-medium text-green-600">OK</span>
                    </>
                  ) : summary.centralServerStatus.functionalTestPassed === false ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      <span className="font-medium text-amber-600">Échec</span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </div>
              </div>
              <div>
                <p className="text-muted-foreground">Latence</p>
                <p className="font-medium">
                  {summary.centralServerStatus.latencyMs 
                    ? `${summary.centralServerStatus.latencyMs}ms` 
                    : "-"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs: Agents Grid / Error Logs */}
      <Tabs defaultValue="agents" className="w-full">
        <TabsList>
          <TabsTrigger value="agents" className="gap-2">
            <Bot className="w-4 h-4" />
            Agents ({agents.length})
          </TabsTrigger>
          <TabsTrigger value="errors" className="gap-2">
            <AlertCircle className="w-4 h-4" />
            Erreurs ({errorLogs.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="agents" className="mt-4">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {agentHealthData.map((agent) => {
              const status: AgentHealthStatus = (agent.health?.status as AgentHealthStatus) || "unknown";
              const config = STATUS_CONFIG[status === "checking" ? "unknown" : status];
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
                      <AgentStatusIndicator status={status} size="md" />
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
                        <p className={cn(
                          "font-medium",
                          agent.health?.latencyMs && agent.health.latencyMs < 500 ? "text-green-600" :
                          agent.health?.latencyMs && agent.health.latencyMs < 2000 ? "text-amber-600" :
                          agent.health?.latencyMs ? "text-red-600" : ""
                        )}>
                          {agent.health?.latencyMs !== null && agent.health?.latencyMs !== undefined
                            ? `${agent.health.latencyMs}ms`
                            : "-"}
                        </p>
                      </div>

                      {/* Test indicators */}
                      {agent.health && status !== "not_deployed" && (
                        <div className="col-span-2 flex items-center gap-4 pt-2 border-t">
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger>
                                <div className="flex items-center gap-1">
                                  <Wifi className={cn(
                                    "w-3.5 h-3.5",
                                    agent.health.pingOk ? "text-green-500" : "text-red-500"
                                  )} />
                                  <span className="text-xs">Ping</span>
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                {agent.health.pingOk ? "Serveur accessible" : "Serveur inaccessible"}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>

                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger>
                                <div className="flex items-center gap-1">
                                  <Server className={cn(
                                    "w-3.5 h-3.5",
                                    agent.health.modelLoaded ? "text-green-500" :
                                    agent.health.modelLoaded === false ? "text-red-500" : "text-slate-400"
                                  )} />
                                  <span className="text-xs">Modèle</span>
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                {agent.health.modelLoaded
                                  ? "Modèle chargé"
                                  : agent.health.modelLoaded === false
                                  ? "Aucun modèle"
                                  : "Non testé"}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>

                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger>
                                <div className="flex items-center gap-1">
                                  <Zap className={cn(
                                    "w-3.5 h-3.5",
                                    agent.health.functionalTest ? "text-green-500" :
                                    agent.health.functionalTest === false ? "text-amber-500" : "text-slate-400"
                                  )} />
                                  <span className="text-xs">Fonctionnel</span>
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                {agent.health.functionalTest
                                  ? "Test réussi"
                                  : agent.health.functionalTest === false
                                  ? "Test échoué"
                                  : "Non testé"}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </div>
                      )}

                      {agent.health?.deploymentTarget && (
                        <div className="col-span-2 pt-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              {agent.health.deploymentTarget === "central" ? (
                                <Cloud className="w-3.5 h-3.5 text-blue-500" />
                              ) : (
                                <Server className="w-3.5 h-3.5 text-purple-500" />
                              )}
                              <span className="text-xs text-muted-foreground capitalize">
                                {agent.health.deploymentTarget}
                              </span>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => testSingleAgent(agent.id)}
                              disabled={testingAgentId === agent.id}
                            >
                              {testingAgentId === agent.id ? (
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              ) : (
                                <Play className="w-3 h-3 mr-1" />
                              )}
                              {testingAgentId === agent.id ? "Test..." : "Tester"}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>

                    {agent.health?.errorDetails && (
                      <div className="mt-3 p-2 bg-red-50 dark:bg-red-900/20 rounded text-xs text-red-600 flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                        {agent.health.errorDetails}
                      </div>
                    )}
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
        </TabsContent>

        <TabsContent value="errors" className="mt-4">
          {errorLogs.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-500" />
                  Dernières erreurs
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  <div className="space-y-3">
                    {errorLogs.map((log, idx) => (
                      <div
                        key={`${log.agentId}-${idx}`}
                        className="p-3 border rounded-lg bg-red-50/50 dark:bg-red-900/10"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-sm">{log.agentName}</span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(log.timestamp).toLocaleTimeString("fr-FR")}
                          </span>
                        </div>
                        <p className="text-sm text-red-600">{log.error}</p>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CheckCircle2 className="w-12 h-12 text-green-500 mb-4" />
                <p className="text-muted-foreground">Aucune erreur détectée</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
