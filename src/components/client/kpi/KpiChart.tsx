import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format, eachDayOfInterval, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";

interface KpiChartProps {
  clientId: string;
  dateRange: {
    start: Date;
    end: Date;
  };
}

type ChartMetric = "operations" | "artifacts" | "processing_time";

export function KpiChart({ clientId, dateRange }: KpiChartProps) {
  const [metric, setMetric] = useState<ChartMetric>("operations");
  const [chartData, setChartData] = useState<Array<{ date: string; value: number }>>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchChartData = async () => {
      setIsLoading(true);

      try {
        const days = eachDayOfInterval({ start: dateRange.start, end: dateRange.end });
        const dataMap = new Map<string, number>();

        // Initialize all days with 0
        days.forEach((day) => {
          dataMap.set(format(day, "yyyy-MM-dd"), 0);
        });

        if (metric === "operations") {
          const { data } = await supabase
            .from("agent_operations")
            .select("created_at")
            .eq("client_id", clientId)
            .gte("created_at", dateRange.start.toISOString())
            .lte("created_at", dateRange.end.toISOString());

          data?.forEach((op) => {
            const day = format(parseISO(op.created_at), "yyyy-MM-dd");
            dataMap.set(day, (dataMap.get(day) || 0) + 1);
          });
        } else if (metric === "artifacts") {
          const { data } = await supabase
            .from("ai_artifacts")
            .select("created_at, artifact_type")
            .eq("client_id", clientId)
            .gte("created_at", dateRange.start.toISOString())
            .lte("created_at", dateRange.end.toISOString());

          data?.forEach((a) => {
            const day = format(parseISO(a.created_at!), "yyyy-MM-dd");
            dataMap.set(day, (dataMap.get(day) || 0) + 1);
          });
        } else if (metric === "processing_time") {
          const { data } = await supabase
            .from("agent_operations")
            .select("created_at, duration_ms")
            .eq("client_id", clientId)
            .gte("created_at", dateRange.start.toISOString())
            .lte("created_at", dateRange.end.toISOString())
            .not("duration_ms", "is", null);

          const dayValues = new Map<string, number[]>();

          data?.forEach((op) => {
            const day = format(parseISO(op.created_at), "yyyy-MM-dd");
            if (!dayValues.has(day)) {
              dayValues.set(day, []);
            }
            dayValues.get(day)!.push(op.duration_ms || 0);
          });

          dayValues.forEach((values, day) => {
            const avg = values.reduce((a, b) => a + b, 0) / values.length;
            dataMap.set(day, Math.round(avg / 1000)); // Convert to seconds
          });
        }

        const result = Array.from(dataMap.entries())
          .map(([date, value]) => ({
            date,
            value,
          }))
          .sort((a, b) => a.date.localeCompare(b.date));

        setChartData(result);
      } catch (err) {
        console.error("Error fetching chart data:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchChartData();
  }, [clientId, dateRange, metric]);

  const metricLabels: Record<ChartMetric, string> = {
    operations: "Opérations IA",
    artifacts: "Artefacts créés",
    processing_time: "Temps moyen (s)",
  };

  const metricColors: Record<ChartMetric, string> = {
    operations: "hsl(var(--primary))",
    artifacts: "hsl(262, 83%, 58%)",
    processing_time: "hsl(25, 95%, 53%)",
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg">Évolution sur la période</CardTitle>
        <Select value={metric} onValueChange={(v) => setMetric(v as ChartMetric)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="operations">Opérations IA</SelectItem>
            <SelectItem value="artifacts">Artefacts créés</SelectItem>
            <SelectItem value="processing_time">Temps de traitement</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[300px] w-full" />
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            {metric === "processing_time" ? (
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(d) => format(parseISO(d), "dd/MM", { locale: fr })}
                  className="text-xs"
                />
                <YAxis className="text-xs" />
                <Tooltip
                  labelFormatter={(d) => format(parseISO(d as string), "dd MMMM yyyy", { locale: fr })}
                  formatter={(value: number) => [`${value}s`, metricLabels[metric]]}
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={metricColors[metric]}
                  strokeWidth={2}
                  dot={false}
                  name={metricLabels[metric]}
                />
              </LineChart>
            ) : (
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(d) => format(parseISO(d), "dd/MM", { locale: fr })}
                  className="text-xs"
                />
                <YAxis className="text-xs" />
                <Tooltip
                  labelFormatter={(d) => format(parseISO(d as string), "dd MMMM yyyy", { locale: fr })}
                  formatter={(value: number) => [value, metricLabels[metric]]}
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
                <Bar
                  dataKey="value"
                  fill={metricColors[metric]}
                  radius={[4, 4, 0, 0]}
                  name={metricLabels[metric]}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
