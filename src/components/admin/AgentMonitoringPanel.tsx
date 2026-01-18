import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Activity,
  Bot,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Search,
  Zap,
  Server,
  MessageSquare,
  Wrench,
  PlayCircle,
  StopCircle,
  Heart,
  TrendingUp,
  Timer,
  BarChart3,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AgentStatus {
  id: string;
  agent_id: string | null;
  deployment_id: string | null;
  client_id: string | null;
  status: "online" | "offline" | "error" | "starting" | "stopping" | "unknown";
  last_heartbeat: string | null;
  last_error: string | null;
  last_error_at: string | null;
  current_load: number;
  total_requests_today: number;
  avg_response_time_ms: number | null;
  error_rate_percent: number;
  endpoint_url: string | null;
  server_type: string | null;
  agents?: { nom: string; prenom: string | null };
  clients?: { nom_entreprise: string };
}

interface AgentOperation {
  id: string;
  agent_id: string | null;
  deployment_id: string | null;
  crew_id: string | null;
  client_id: string | null;
  operation_type: string;
  status: string;
  input_data: unknown;
  output_data: unknown;
  error_message: string | null;
  duration_ms: number | null;
  tokens_used: number | null;
  model_used: string | null;
  tool_name: string | null;
  started_at: string;
  completed_at: string | null;
  agents?: { nom: string; prenom: string | null };
  crews?: { nom: string };
  clients?: { nom_entreprise: string };
}

const STATUS_CONFIG = {
  online: { label: "En ligne", color: "bg-green-500", icon: CheckCircle2 },
  offline: { label: "Hors ligne", color: "bg-gray-500", icon: StopCircle },
  error: { label: "Erreur", color: "bg-red-500", icon: XCircle },
  starting: { label: "Démarrage", color: "bg-blue-500", icon: Loader2 },
  stopping: { label: "Arrêt", color: "bg-yellow-500", icon: Clock },
  unknown: { label: "Inconnu", color: "bg-gray-400", icon: AlertTriangle },
};

const OPERATION_CONFIG: Record<string, { label: string; icon: typeof MessageSquare; color: string }> = {
  chat: { label: "Chat", icon: MessageSquare, color: "text-blue-500" },
  task: { label: "Tâche", icon: Zap, color: "text-purple-500" },
  crew_execution: { label: "Exécution Crew", icon: Activity, color: "text-green-500" },
  tool_call: { label: "Appel outil", icon: Wrench, color: "text-orange-500" },
  error: { label: "Erreur", icon: XCircle, color: "text-red-500" },
  startup: { label: "Démarrage", icon: PlayCircle, color: "text-green-600" },
  shutdown: { label: "Arrêt", icon: StopCircle, color: "text-gray-500" },
  heartbeat: { label: "Heartbeat", icon: Heart, color: "text-pink-500" },
};

interface AgentMonitoringPanelProps {
  isAdmin?: boolean;
  clientId?: string;
}

export function AgentMonitoringPanel({ isAdmin = true, clientId }: AgentMonitoringPanelProps) {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [operationTypeFilter, setOperationTypeFilter] = useState<string>("all");

  // Fetch agent statuses
  const { data: agentStatuses = [], isLoading: statusesLoading, refetch: refetchStatuses } = useQuery({
    queryKey: ["agent-statuses", isAdmin, clientId],
    queryFn: async () => {
      let query = supabase
        .from("agent_status")
        .select("*, agents(nom, prenom), clients(nom_entreprise)")
        .order("last_heartbeat", { ascending: false, nullsFirst: false });

      if (!isAdmin && clientId) {
        query = query.eq("client_id", clientId);
      } else if (isAdmin) {
        // Pour admin, on montre les agents internes (sans client_id) ou tous
        query = query.is("client_id", null);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as AgentStatus[];
    },
  });

  // Fetch recent operations
  const { data: operations = [], isLoading: operationsLoading, refetch: refetchOperations } = useQuery({
    queryKey: ["agent-operations", isAdmin, clientId, operationTypeFilter],
    queryFn: async () => {
      let query = supabase
        .from("agent_operations")
        .select("*, agents(nom, prenom), crews(nom), clients(nom_entreprise)")
        .order("created_at", { ascending: false })
        .limit(100);

      if (!isAdmin && clientId) {
        query = query.eq("client_id", clientId);
      } else if (isAdmin) {
        query = query.is("client_id", null);
      }

      if (operationTypeFilter !== "all") {
        query = query.eq("operation_type", operationTypeFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as AgentOperation[];
    },
  });

  // Subscribe to realtime updates
  useEffect(() => {
    const channel = supabase
      .channel("agent-monitoring")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "agent_status" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["agent-statuses"] });
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "agent_operations" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["agent-operations"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const filteredStatuses = agentStatuses.filter((status) => {
    const matchesSearch = 
      status.agents?.nom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      status.agents?.prenom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      status.endpoint_url?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || status.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Stats
  const stats = {
    total: agentStatuses.length,
    online: agentStatuses.filter((s) => s.status === "online").length,
    offline: agentStatuses.filter((s) => s.status === "offline").length,
    error: agentStatuses.filter((s) => s.status === "error").length,
    totalRequests: agentStatuses.reduce((sum, s) => sum + (s.total_requests_today || 0), 0),
    avgResponseTime: agentStatuses.length > 0 
      ? Math.round(agentStatuses.reduce((sum, s) => sum + (s.avg_response_time_ms || 0), 0) / agentStatuses.length)
      : 0,
  };

  const handleRefresh = () => {
    refetchStatuses();
    refetchOperations();
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Agents</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
              <Bot className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-green-500/30">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">En ligne</p>
                <p className="text-2xl font-bold text-green-500">{stats.online}</p>
              </div>
              <CheckCircle2 className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Hors ligne</p>
                <p className="text-2xl font-bold text-gray-500">{stats.offline}</p>
              </div>
              <StopCircle className="w-8 h-8 text-gray-500" />
            </div>
          </CardContent>
        </Card>
        <Card className={stats.error > 0 ? "border-red-500/30" : ""}>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">En erreur</p>
                <p className="text-2xl font-bold text-red-500">{stats.error}</p>
              </div>
              <XCircle className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Requêtes (24h)</p>
                <p className="text-2xl font-bold">{stats.totalRequests}</p>
              </div>
              <BarChart3 className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Temps moy.</p>
                <p className="text-2xl font-bold">{stats.avgResponseTime} ms</p>
              </div>
              <Timer className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="status" className="space-y-4">
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="status" className="gap-2">
              <Activity className="w-4 h-4" />
              Statut agents
            </TabsTrigger>
            <TabsTrigger value="operations" className="gap-2">
              <Zap className="w-4 h-4" />
              Opérations récentes
            </TabsTrigger>
          </TabsList>
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
        </div>

        <TabsContent value="status" className="space-y-4">
          {/* Filters */}
          <div className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un agent..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="online">En ligne</SelectItem>
                <SelectItem value="offline">Hors ligne</SelectItem>
                <SelectItem value="error">En erreur</SelectItem>
                <SelectItem value="unknown">Inconnu</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Agent Status Grid */}
          {statusesLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredStatuses.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Bot className="w-12 h-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">Aucun agent en fonctionnement</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Les agents apparaîtront ici une fois démarrés
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStatuses.map((status) => {
                const config = STATUS_CONFIG[status.status];
                const StatusIcon = config.icon;
                
                return (
                  <Card key={status.id} className={cn(
                    "relative overflow-hidden",
                    status.status === "online" && "border-green-500/30",
                    status.status === "error" && "border-red-500/30"
                  )}>
                    <div className={cn("absolute top-0 left-0 right-0 h-1", config.color)} />
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Bot className="w-5 h-5 text-primary" />
                          <CardTitle className="text-base">
                            {status.agents?.prenom && `${status.agents.prenom} `}
                            {status.agents?.nom || "Agent"}
                          </CardTitle>
                        </div>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger>
                              <Badge className={cn("gap-1", config.color, "text-white")}>
                                <StatusIcon className={cn("w-3 h-3", status.status === "starting" && "animate-spin")} />
                                {config.label}
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent>
                              {status.last_heartbeat && (
                                <p>Dernier signal: {formatDistanceToNow(new Date(status.last_heartbeat), { addSuffix: true, locale: fr })}</p>
                              )}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                      {status.clients && (
                        <CardDescription className="flex items-center gap-1">
                          <Server className="w-3 h-3" />
                          {status.clients.nom_entreprise}
                        </CardDescription>
                      )}
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Requêtes (24h)</p>
                          <p className="font-medium">{status.total_requests_today || 0}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Temps moy.</p>
                          <p className="font-medium">{status.avg_response_time_ms || 0} ms</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Charge</p>
                          <p className="font-medium">{status.current_load || 0} en cours</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Taux erreur</p>
                          <p className={cn("font-medium", (status.error_rate_percent || 0) > 5 && "text-red-500")}>
                            {status.error_rate_percent?.toFixed(1) || 0}%
                          </p>
                        </div>
                      </div>
                      {status.last_error && status.status === "error" && (
                        <div className="mt-3 p-2 bg-red-50 dark:bg-red-950/20 rounded text-xs text-red-600 dark:text-red-400">
                          <p className="font-medium">Dernière erreur:</p>
                          <p className="truncate">{status.last_error}</p>
                          {status.last_error_at && (
                            <p className="text-red-500/70 mt-1">
                              {formatDistanceToNow(new Date(status.last_error_at), { addSuffix: true, locale: fr })}
                            </p>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="operations" className="space-y-4">
          {/* Operation filters */}
          <div className="flex gap-4">
            <Select value={operationTypeFilter} onValueChange={setOperationTypeFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Type d'opération" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les opérations</SelectItem>
                <SelectItem value="chat">Chat</SelectItem>
                <SelectItem value="task">Tâches</SelectItem>
                <SelectItem value="crew_execution">Exécutions Crew</SelectItem>
                <SelectItem value="tool_call">Appels outils</SelectItem>
                <SelectItem value="error">Erreurs</SelectItem>
                <SelectItem value="startup">Démarrages</SelectItem>
                <SelectItem value="shutdown">Arrêts</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Operations Table */}
          {operationsLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : operations.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Zap className="w-12 h-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">Aucune opération récente</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <ScrollArea className="h-[500px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Agent</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Durée</TableHead>
                      <TableHead>Tokens</TableHead>
                      <TableHead>Heure</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {operations.map((op) => {
                      const opConfig = OPERATION_CONFIG[op.operation_type] || OPERATION_CONFIG.task;
                      const OpIcon = opConfig.icon;
                      
                      return (
                        <TableRow key={op.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <OpIcon className={cn("w-4 h-4", opConfig.color)} />
                              <span>{opConfig.label}</span>
                              {op.tool_name && (
                                <Badge variant="outline" className="text-xs">
                                  {op.tool_name}
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Bot className="w-4 h-4 text-muted-foreground" />
                              {op.agents?.prenom && `${op.agents.prenom} `}
                              {op.agents?.nom || "Agent"}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant={op.status === "completed" ? "default" : op.status === "failed" ? "destructive" : "secondary"}
                            >
                              {op.status === "completed" && <CheckCircle2 className="w-3 h-3 mr-1" />}
                              {op.status === "failed" && <XCircle className="w-3 h-3 mr-1" />}
                              {op.status === "running" && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                              {op.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {op.duration_ms ? `${op.duration_ms} ms` : "-"}
                          </TableCell>
                          <TableCell>
                            {op.tokens_used || "-"}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {formatDistanceToNow(new Date(op.started_at), { addSuffix: true, locale: fr })}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </ScrollArea>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
