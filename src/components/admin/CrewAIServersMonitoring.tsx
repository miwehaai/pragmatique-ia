import { useState, useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Server,
  RefreshCw,
  Wifi,
  WifiOff,
  Clock,
  Activity,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Zap,
  TrendingUp,
  TrendingDown,
  Minus,
  Cloud,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ClientServer {
  id: string;
  nom_entreprise: string;
  crewai_endpoint: string | null;
  status: "online" | "offline" | "checking" | "unknown";
  latency: number | null;
  lastCheck: Date | null;
  errorMessage?: string;
}

interface ServerMetrics {
  totalServers: number;
  onlineServers: number;
  offlineServers: number;
  avgLatency: number;
  configuredServers: number;
}

export function CrewAIServersMonitoring() {
  const queryClient = useQueryClient();
  const [serverStatuses, setServerStatuses] = useState<Map<string, ClientServer>>(new Map());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Fetch all clients with crewai_endpoint
  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["crewai-clients-monitoring"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, nom_entreprise, crewai_endpoint")
        .order("nom_entreprise");
      if (error) throw error;
      return data;
    },
  });

  // Check a single server's status
  const checkServerStatus = useCallback(async (client: typeof clients[0]): Promise<ClientServer> => {
    if (!client.crewai_endpoint) {
      return {
        id: client.id,
        nom_entreprise: client.nom_entreprise,
        crewai_endpoint: null,
        status: "unknown",
        latency: null,
        lastCheck: new Date(),
      };
    }

    setServerStatuses(prev => {
      const newMap = new Map(prev);
      newMap.set(client.id, {
        ...newMap.get(client.id),
        id: client.id,
        nom_entreprise: client.nom_entreprise,
        crewai_endpoint: client.crewai_endpoint,
        status: "checking",
        latency: null,
        lastCheck: new Date(),
      } as ClientServer);
      return newMap;
    });

    const startTime = Date.now();
    
    try {
      const { data, error } = await supabase.functions.invoke("crewai-test-connection", {
        body: { endpoint: client.crewai_endpoint },
      });

      const latency = Date.now() - startTime;

      if (error || data?.error) {
        return {
          id: client.id,
          nom_entreprise: client.nom_entreprise,
          crewai_endpoint: client.crewai_endpoint,
          status: "offline",
          latency: null,
          lastCheck: new Date(),
          errorMessage: error?.message || data?.error,
        };
      }

      return {
        id: client.id,
        nom_entreprise: client.nom_entreprise,
        crewai_endpoint: client.crewai_endpoint,
        status: "online",
        latency,
        lastCheck: new Date(),
      };
    } catch (err) {
      return {
        id: client.id,
        nom_entreprise: client.nom_entreprise,
        crewai_endpoint: client.crewai_endpoint,
        status: "offline",
        latency: null,
        lastCheck: new Date(),
        errorMessage: err instanceof Error ? err.message : "Erreur inconnue",
      };
    }
  }, []);

  // Check all servers
  const checkAllServers = useCallback(async () => {
    if (clients.length === 0) return;
    
    setIsRefreshing(true);
    
    const results = await Promise.all(
      clients.map(client => checkServerStatus(client))
    );

    const newStatuses = new Map<string, ClientServer>();
    results.forEach(result => {
      newStatuses.set(result.id, result);
    });
    
    setServerStatuses(newStatuses);
    setIsRefreshing(false);
  }, [clients, checkServerStatus]);

  // Initial check and auto-refresh
  useEffect(() => {
    if (clients.length > 0) {
      checkAllServers();
    }
  }, [clients.length]);

  useEffect(() => {
    if (!autoRefresh) return;
    
    const interval = setInterval(() => {
      checkAllServers();
    }, 30000); // Refresh every 30 seconds

    return () => clearInterval(interval);
  }, [autoRefresh, checkAllServers]);

  // Calculate metrics
  const metrics: ServerMetrics = {
    totalServers: clients.length,
    configuredServers: clients.filter(c => c.crewai_endpoint).length,
    onlineServers: Array.from(serverStatuses.values()).filter(s => s.status === "online").length,
    offlineServers: Array.from(serverStatuses.values()).filter(s => s.status === "offline").length,
    avgLatency: (() => {
      const latencies = Array.from(serverStatuses.values())
        .map(s => s.latency)
        .filter((l): l is number => l !== null);
      return latencies.length > 0 ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;
    })(),
  };

  const getStatusIcon = (status: ClientServer["status"]) => {
    switch (status) {
      case "online":
        return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case "offline":
        return <XCircle className="w-4 h-4 text-red-500" />;
      case "checking":
        return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      default:
        return <AlertTriangle className="w-4 h-4 text-amber-500" />;
    }
  };

  const getStatusBadge = (status: ClientServer["status"]) => {
    switch (status) {
      case "online":
        return <Badge className="bg-green-500 hover:bg-green-600">En ligne</Badge>;
      case "offline":
        return <Badge variant="destructive">Hors ligne</Badge>;
      case "checking":
        return <Badge variant="secondary">Vérification...</Badge>;
      default:
        return <Badge variant="outline">Non configuré</Badge>;
    }
  };

  const getLatencyIndicator = (latency: number | null) => {
    if (latency === null) return <Minus className="w-4 h-4 text-muted-foreground" />;
    if (latency < 200) return <TrendingUp className="w-4 h-4 text-green-500" />;
    if (latency < 500) return <Minus className="w-4 h-4 text-amber-500" />;
    return <TrendingDown className="w-4 h-4 text-red-500" />;
  };

  const healthPercent = metrics.configuredServers > 0 
    ? Math.round((metrics.onlineServers / metrics.configuredServers) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-1">
              <Server className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Total clients</span>
            </div>
            <p className="text-2xl font-bold">{metrics.totalServers}</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-1">
              <Wifi className="w-4 h-4 text-green-500" />
              <span className="text-sm text-muted-foreground">En ligne</span>
            </div>
            <p className="text-2xl font-bold text-green-600">{metrics.onlineServers}</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-1">
              <WifiOff className="w-4 h-4 text-red-500" />
              <span className="text-sm text-muted-foreground">Hors ligne</span>
            </div>
            <p className="text-2xl font-bold text-red-600">{metrics.offlineServers}</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-1">
              <Zap className="w-4 h-4 text-amber-500" />
              <span className="text-sm text-muted-foreground">Latence moy.</span>
            </div>
            <p className="text-2xl font-bold">{metrics.avgLatency}ms</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-1">
              <Activity className="w-4 h-4 text-primary" />
              <span className="text-sm text-muted-foreground">Santé</span>
            </div>
            <div className="space-y-1">
              <p className="text-2xl font-bold">{healthPercent}%</p>
              <Progress value={healthPercent} className="h-1" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Server List */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Server className="w-5 h-5" />
            Serveurs CrewAI
          </CardTitle>
          <div className="flex items-center gap-2">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setAutoRefresh(!autoRefresh)}
                    className={cn(autoRefresh && "bg-green-50 border-green-200")}
                  >
                    <Clock className={cn("w-4 h-4", autoRefresh && "text-green-600")} />
                    {autoRefresh ? "Auto (30s)" : "Manuel"}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {autoRefresh ? "Cliquez pour désactiver le rafraîchissement automatique" : "Cliquez pour activer le rafraîchissement automatique (30s)"}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            
            <Button
              variant="outline"
              size="sm"
              onClick={checkAllServers}
              disabled={isRefreshing}
            >
              <RefreshCw className={cn("w-4 h-4 mr-1", isRefreshing && "animate-spin")} />
              Actualiser
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : clients.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Server className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Aucun client configuré</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Endpoint</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Latence</TableHead>
                  <TableHead>Dernière vérif.</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clients.map((client) => {
                  const serverStatus = serverStatuses.get(client.id) || null;
                  return (
                    <TableRow key={client.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {serverStatus && getStatusIcon(serverStatus.status)}
                          {client.nom_entreprise}
                        </div>
                      </TableCell>
                      <TableCell>
                        {client.crewai_endpoint ? (
                          <code className="text-xs bg-muted px-2 py-1 rounded">
                            {client.crewai_endpoint}
                          </code>
                        ) : (
                          <Badge variant="secondary" className="bg-blue-100 text-blue-800 flex items-center gap-1 w-fit">
                            <Cloud className="w-3 h-3" />
                            Serveur Central
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {serverStatus ? (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger>
                                {getStatusBadge(serverStatus.status)}
                              </TooltipTrigger>
                              {serverStatus.errorMessage && (
                                <TooltipContent className="max-w-xs">
                                  <p className="text-xs">{serverStatus.errorMessage}</p>
                                </TooltipContent>
                              )}
                            </Tooltip>
                          </TooltipProvider>
                        ) : (
                          <Badge variant="outline">-</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {serverStatus && getLatencyIndicator(serverStatus.latency)}
                          <span className={cn(
                            "text-sm",
                            serverStatus?.latency === null && "text-muted-foreground"
                          )}>
                            {serverStatus?.latency !== null ? `${serverStatus.latency}ms` : "-"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {serverStatus?.lastCheck 
                          ? format(serverStatus.lastCheck, "HH:mm:ss", { locale: fr })
                          : "-"
                        }
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
