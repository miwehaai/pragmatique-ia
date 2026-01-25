import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { 
  Activity, 
  RefreshCw, 
  Search, 
  CheckCircle2, 
  XCircle, 
  Clock,
  Filter
} from "lucide-react";

interface ToolGatewayLog {
  id: string;
  client_id: string;
  api_key_id: string | null;
  deployment_id: string | null;
  tool_code: string;
  action: string | null;
  params_hash: string | null;
  request_origin: string | null;
  response_status: number;
  response_summary: string | null;
  duration_ms: number;
  error_message: string | null;
  created_at: string;
}

interface ToolGatewayLogsViewerProps {
  clientId?: string;
  limit?: number;
}

const getStatusBadge = (status: number) => {
  if (status >= 200 && status < 300) {
    return (
      <Badge variant="outline" className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
        <CheckCircle2 className="h-3 w-3 mr-1" />
        {status}
      </Badge>
    );
  } else if (status >= 400 && status < 500) {
    return (
      <Badge variant="outline" className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
        <XCircle className="h-3 w-3 mr-1" />
        {status}
      </Badge>
    );
  } else if (status >= 500) {
    return (
      <Badge variant="outline" className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300">
        <XCircle className="h-3 w-3 mr-1" />
        {status}
      </Badge>
    );
  }
  return <Badge variant="secondary">{status}</Badge>;
};

const getDurationColor = (ms: number) => {
  if (ms < 500) return "text-green-600";
  if (ms < 2000) return "text-orange-600";
  return "text-red-600";
};

export function ToolGatewayLogsViewer({ clientId, limit = 100 }: ToolGatewayLogsViewerProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [toolFilter, setToolFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: logs, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["tool-gateway-logs", clientId, limit],
    queryFn: async () => {
      let query = supabase
        .from("tool_gateway_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);

      if (clientId) {
        query = query.eq("client_id", clientId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ToolGatewayLog[];
    },
    refetchInterval: 30000, // Auto-refresh every 30s
  });

  // Get unique tools for filter
  const uniqueTools = Array.from(new Set(logs?.map(l => l.tool_code) || []));

  // Filter logs
  const filteredLogs = logs?.filter(log => {
    const matchesSearch = searchTerm === "" || 
      log.tool_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.error_message?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesTool = toolFilter === "all" || log.tool_code === toolFilter;

    const matchesStatus = statusFilter === "all" || 
      (statusFilter === "success" && log.response_status >= 200 && log.response_status < 300) ||
      (statusFilter === "error" && log.response_status >= 400);

    return matchesSearch && matchesTool && matchesStatus;
  }) || [];

  // Stats
  const totalCalls = logs?.length || 0;
  const successCalls = logs?.filter(l => l.response_status >= 200 && l.response_status < 300).length || 0;
  const avgDuration = logs?.length 
    ? Math.round(logs.reduce((acc, l) => acc + l.duration_ms, 0) / logs.length)
    : 0;

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Logs Tool Gateway
            </CardTitle>
            <CardDescription>
              Historique des appels d'outils via la gateway sécurisée
            </CardDescription>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} />
            Actualiser
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mt-4">
          <div className="bg-muted/50 rounded-lg p-3 text-center">
            <p className="text-2xl font-bold">{totalCalls}</p>
            <p className="text-xs text-muted-foreground">Total appels</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3 text-center">
            <p className="text-2xl font-bold text-green-600">
              {totalCalls > 0 ? Math.round((successCalls / totalCalls) * 100) : 0}%
            </p>
            <p className="text-xs text-muted-foreground">Taux de succès</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3 text-center">
            <p className="text-2xl font-bold">{avgDuration}ms</p>
            <p className="text-xs text-muted-foreground">Durée moyenne</p>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {/* Filters */}
        <div className="flex items-center gap-4 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={toolFilter} onValueChange={setToolFilter}>
            <SelectTrigger className="w-48">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="Outil" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les outils</SelectItem>
              {uniqueTools.map(tool => (
                <SelectItem key={tool} value={tool}>{tool}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous</SelectItem>
              <SelectItem value="success">Succès</SelectItem>
              <SelectItem value="error">Erreurs</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Logs table */}
        <ScrollArea className="h-[400px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Outil</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Durée</TableHead>
                <TableHead>Détails</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    Aucun log trouvé
                  </TableCell>
                </TableRow>
              ) : (
                filteredLogs.map(log => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap">
                      <span className="text-sm">
                        {format(new Date(log.created_at), "dd/MM HH:mm:ss", { locale: fr })}
                      </span>
                    </TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {log.tool_code}
                      </code>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {log.action || "-"}
                    </TableCell>
                    <TableCell>{getStatusBadge(log.response_status)}</TableCell>
                    <TableCell>
                      <span className={`flex items-center gap-1 text-sm ${getDurationColor(log.duration_ms)}`}>
                        <Clock className="h-3 w-3" />
                        {log.duration_ms}ms
                      </span>
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                      {log.error_message || log.response_summary || "-"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
