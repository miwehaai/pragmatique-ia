import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Cpu, Clock, Zap, AlertTriangle, TrendingUp, TrendingDown, Minus, Database } from "lucide-react";
import { format, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";

const COLORS = ["hsl(var(--primary))", "hsl(var(--secondary))", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899"];

type PeriodFilter = "7d" | "30d" | "90d";

export default function AdminOllamaMonitoring() {
  const [period, setPeriod] = useState<PeriodFilter>("7d");
  const [selectedClient, setSelectedClient] = useState<string>("all");
  const [selectedModel, setSelectedModel] = useState<string>("all");
  const [selectedSource, setSelectedSource] = useState<string>("all");

  const periodDays = period === "7d" ? 7 : period === "30d" ? 30 : 90;
  const startDate = subDays(new Date(), periodDays).toISOString();

  // Fetch metrics data
  const { data: metricsData, isLoading: metricsLoading } = useQuery({
    queryKey: ["ollama-metrics", period, selectedClient, selectedModel, selectedSource],
    queryFn: async () => {
      let query = supabase
        .from("ollama_metrics")
        .select(`
          *,
          clients (nom_entreprise),
          agents_ia (nom_agent),
          crews_crewai (nom_crew)
        `)
        .gte("created_at", startDate)
        .order("created_at", { ascending: false });

      if (selectedClient !== "all") {
        query = query.eq("client_id", selectedClient);
      }
      if (selectedModel !== "all") {
        query = query.eq("model_name", selectedModel);
      }
      if (selectedSource !== "all") {
        query = query.eq("source", selectedSource);
      }

      const { data, error } = await query.limit(1000);
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch clients for filter
  const { data: clients } = useQuery({
    queryKey: ["clients-filter"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, nom_entreprise")
        .order("nom_entreprise");
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch unique models
  const { data: models } = useQuery({
    queryKey: ["ollama-models"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ollama_metrics")
        .select("model_name")
        .gte("created_at", subDays(new Date(), 90).toISOString());
      if (error) throw error;
      const uniqueModels = [...new Set((data || []).map(d => d.model_name))];
      return uniqueModels.sort();
    },
  });

  // Calculate stats
  const stats = {
    totalRequests: metricsData?.length || 0,
    successfulRequests: metricsData?.filter(m => m.status === "success").length || 0,
    errorRequests: metricsData?.filter(m => m.status === "error").length || 0,
    timeoutRequests: metricsData?.filter(m => m.status === "timeout").length || 0,
    avgLatency: metricsData?.length 
      ? Math.round(metricsData.reduce((acc, m) => acc + (m.total_latency_ms || 0), 0) / metricsData.length)
      : 0,
    totalTokens: metricsData?.reduce((acc, m) => acc + (m.total_tokens || 0), 0) || 0,
    errorRate: metricsData?.length 
      ? ((metricsData.filter(m => m.status !== "success").length / metricsData.length) * 100).toFixed(2)
      : "0",
  };

  // Prepare chart data - Latency by day
  const latencyByDay = metricsData?.reduce((acc: Record<string, { date: string; latency: number[]; count: number }>, m) => {
    const date = format(new Date(m.created_at), "dd/MM", { locale: fr });
    if (!acc[date]) {
      acc[date] = { date, latency: [], count: 0 };
    }
    if (m.total_latency_ms) {
      acc[date].latency.push(m.total_latency_ms);
      acc[date].count++;
    }
    return acc;
  }, {});

  const latencyChartData = Object.values(latencyByDay || {})
    .map(d => ({
      date: d.date,
      avgLatency: Math.round(d.latency.reduce((a, b) => a + b, 0) / d.latency.length),
      requests: d.count,
    }))
    .reverse();

  // Model distribution
  const modelDistribution = metricsData?.reduce((acc: Record<string, number>, m) => {
    acc[m.model_name] = (acc[m.model_name] || 0) + 1;
    return acc;
  }, {});

  const modelPieData = Object.entries(modelDistribution || {}).map(([name, value]) => ({
    name,
    value,
  }));

  // Source distribution
  const sourceDistribution = metricsData?.reduce((acc: Record<string, number>, m) => {
    acc[m.source] = (acc[m.source] || 0) + 1;
    return acc;
  }, {});

  const sourcePieData = Object.entries(sourceDistribution || {}).map(([name, value]) => ({
    name: name === "crewai" ? "CrewAI" : name === "lovable_ai" ? "Lovable AI" : name === "api" ? "API" : name,
    value,
  }));

  // Model comparison table
  const modelStats = metricsData?.reduce((acc: Record<string, {
    requests: number;
    success: number;
    errors: number;
    totalLatency: number;
    totalTokens: number;
  }>, m) => {
    if (!acc[m.model_name]) {
      acc[m.model_name] = { requests: 0, success: 0, errors: 0, totalLatency: 0, totalTokens: 0 };
    }
    acc[m.model_name].requests++;
    if (m.status === "success") acc[m.model_name].success++;
    if (m.status !== "success") acc[m.model_name].errors++;
    acc[m.model_name].totalLatency += m.total_latency_ms || 0;
    acc[m.model_name].totalTokens += m.total_tokens || 0;
    return acc;
  }, {});

  const modelComparisonData = Object.entries(modelStats || {}).map(([name, data]) => ({
    model: name,
    requests: data.requests,
    avgLatency: Math.round(data.totalLatency / data.requests),
    tokens: data.totalTokens,
    errorRate: ((data.errors / data.requests) * 100).toFixed(1),
  })).sort((a, b) => b.requests - a.requests);

  // Client stats
  const clientStats = metricsData?.reduce((acc: Record<string, {
    name: string;
    requests: number;
    tokens: number;
    latency: number;
  }>, m) => {
    const clientId = m.client_id;
    const clientName = (m as any).clients?.nom_entreprise || "Inconnu";
    if (!acc[clientId]) {
      acc[clientId] = { name: clientName, requests: 0, tokens: 0, latency: 0 };
    }
    acc[clientId].requests++;
    acc[clientId].tokens += m.total_tokens || 0;
    acc[clientId].latency += m.total_latency_ms || 0;
    return acc;
  }, {});

  const clientComparisonData = Object.entries(clientStats || {}).map(([id, data]) => ({
    id,
    name: data.name,
    requests: data.requests,
    tokens: data.tokens,
    avgLatency: Math.round(data.latency / data.requests),
  })).sort((a, b) => b.requests - a.requests).slice(0, 10);

  // Error details
  const errorDetails = metricsData
    ?.filter(m => m.status !== "success")
    .slice(0, 20)
    .map(m => ({
      date: format(new Date(m.created_at), "dd/MM HH:mm", { locale: fr }),
      model: m.model_name,
      client: (m as any).clients?.nom_entreprise || "—",
      type: m.error_type || "unknown",
      message: m.error_message?.substring(0, 100) || "—",
      status: m.status,
    }));

  // Tokens by day chart
  const tokensByDay = metricsData?.reduce((acc: Record<string, number>, m) => {
    const date = format(new Date(m.created_at), "dd/MM", { locale: fr });
    acc[date] = (acc[date] || 0) + (m.total_tokens || 0);
    return acc;
  }, {});

  const tokensChartData = Object.entries(tokensByDay || {})
    .map(([date, tokens]) => ({ date, tokens }))
    .reverse();

  const getTrendIcon = (value: number) => {
    if (value > 5) return <TrendingUp className="w-4 h-4 text-green-500" />;
    if (value < -5) return <TrendingDown className="w-4 h-4 text-red-500" />;
    return <Minus className="w-4 h-4 text-muted-foreground" />;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Monitoring Performances Ollama</h1>
        <p className="text-muted-foreground">
          Analysez les performances des modèles LLM utilisés par vos clients
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <Select value={period} onValueChange={(v: PeriodFilter) => setPeriod(v)}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Période" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">7 derniers jours</SelectItem>
            <SelectItem value="30d">30 derniers jours</SelectItem>
            <SelectItem value="90d">90 derniers jours</SelectItem>
          </SelectContent>
        </Select>

        <Select value={selectedClient} onValueChange={setSelectedClient}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Client" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les clients</SelectItem>
            {clients?.map(c => (
              <SelectItem key={c.id} value={c.id}>{c.nom_entreprise}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={selectedModel} onValueChange={setSelectedModel}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Modèle" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les modèles</SelectItem>
            {models?.map(m => (
              <SelectItem key={m} value={m}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={selectedSource} onValueChange={setSelectedSource}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes sources</SelectItem>
            <SelectItem value="crewai">CrewAI</SelectItem>
            <SelectItem value="sandbox">Sandbox</SelectItem>
            <SelectItem value="api">API</SelectItem>
            <SelectItem value="lovable_ai">Lovable AI</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Requêtes totales</CardTitle>
            <Cpu className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalRequests.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              {stats.successfulRequests} succès, {stats.errorRequests} erreurs
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Latence moyenne</CardTitle>
            <Clock className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgLatency} ms</div>
            <p className="text-xs text-muted-foreground">
              Temps de réponse moyen
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Tokens consommés</CardTitle>
            <Zap className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.totalTokens >= 1000000 
                ? `${(stats.totalTokens / 1000000).toFixed(1)}M`
                : stats.totalTokens >= 1000
                  ? `${(stats.totalTokens / 1000).toFixed(1)}K`
                  : stats.totalTokens}
            </div>
            <p className="text-xs text-muted-foreground">
              Sur la période sélectionnée
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Taux d'erreur</CardTitle>
            <AlertTriangle className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.errorRate}%</div>
            <p className="text-xs text-muted-foreground">
              {stats.errorRequests + stats.timeoutRequests} erreurs / timeouts
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Vue d'ensemble</TabsTrigger>
          <TabsTrigger value="models">Par modèle</TabsTrigger>
          <TabsTrigger value="clients">Par client</TabsTrigger>
          <TabsTrigger value="errors">Erreurs</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {/* Latency Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Évolution de la latence</CardTitle>
              <CardDescription>Temps de réponse moyen par jour</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={latencyChartData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="date" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: "hsl(var(--card))", 
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                      formatter={(value: number) => [`${value} ms`, "Latence moy."]}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="avgLatency" 
                      stroke="hsl(var(--primary))" 
                      fill="hsl(var(--primary) / 0.2)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Distribution Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Répartition par modèle</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={modelPieData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {modelPieData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Répartition par source</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={sourcePieData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {sourcePieData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Tokens Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Consommation de tokens</CardTitle>
              <CardDescription>Tokens utilisés par jour</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={tokensChartData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="date" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: "hsl(var(--card))", 
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                      formatter={(value: number) => [value.toLocaleString(), "Tokens"]}
                    />
                    <Bar dataKey="tokens" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="models" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Comparaison des modèles</CardTitle>
              <CardDescription>Performances par modèle Ollama</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Modèle</TableHead>
                    <TableHead className="text-right">Requêtes</TableHead>
                    <TableHead className="text-right">Latence moy.</TableHead>
                    <TableHead className="text-right">Tokens</TableHead>
                    <TableHead className="text-right">Taux d'erreur</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {modelComparisonData.map((row) => (
                    <TableRow key={row.model}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Cpu className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">{row.model}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">{row.requests.toLocaleString()}</TableCell>
                      <TableCell className="text-right">{row.avgLatency} ms</TableCell>
                      <TableCell className="text-right">{row.tokens.toLocaleString()}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant={parseFloat(row.errorRate) > 5 ? "destructive" : "secondary"}>
                          {row.errorRate}%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="clients" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Top clients par utilisation</CardTitle>
              <CardDescription>Les 10 clients les plus actifs</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead className="text-right">Requêtes</TableHead>
                    <TableHead className="text-right">Tokens</TableHead>
                    <TableHead className="text-right">Latence moy.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clientComparisonData.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Database className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">{row.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">{row.requests.toLocaleString()}</TableCell>
                      <TableCell className="text-right">{row.tokens.toLocaleString()}</TableCell>
                      <TableCell className="text-right">{row.avgLatency} ms</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="errors" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Dernières erreurs</CardTitle>
              <CardDescription>Erreurs et timeouts récents</CardDescription>
            </CardHeader>
            <CardContent>
              {errorDetails?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>Aucune erreur sur cette période</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Modèle</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Message</TableHead>
                      <TableHead>Statut</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {errorDetails?.map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-sm">{row.date}</TableCell>
                        <TableCell className="font-mono text-sm">{row.model}</TableCell>
                        <TableCell>{row.client}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{row.type}</Badge>
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                          {row.message}
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.status === "timeout" ? "secondary" : "destructive"}>
                            {row.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
