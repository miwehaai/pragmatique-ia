import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { X, TrendingUp, TrendingDown, Mail, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import type { ClientKpiDetail } from "@/hooks/useAdminKpi";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface AdminClientDetailDialogProps {
  detail: ClientKpiDetail | null;
  isLoading: boolean;
  onClose: () => void;
}

export function AdminClientDetailDialog({
  detail,
  isLoading,
  onClose,
}: AdminClientDetailDialogProps) {
  if (!detail && !isLoading) return null;

  return (
    <Dialog open={!!detail || isLoading} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl flex items-center gap-2">
              {isLoading ? (
                <Skeleton className="h-6 w-48" />
              ) : (
                <>
                  <Building2 className="h-5 w-5 text-muted-foreground" />
                  {detail?.client.name}
                </>
              )}
            </DialogTitle>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <div className="grid grid-cols-3 gap-4">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
            <Skeleton className="h-64 w-full" />
          </div>
        ) : detail ? (
          <div className="space-y-6">
            {/* Client info */}
            <Card className="bg-muted/30">
              <CardContent className="p-4">
                <div className="flex flex-wrap gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span>{detail.client.email}</span>
                  </div>
                  <div>
                    <Badge
                      variant={detail.client.status === "actif" ? "default" : "secondary"}
                    >
                      {detail.client.status}
                    </Badge>
                  </div>
                  {detail.client.sector && (
                    <div className="text-muted-foreground">
                      Secteur: {detail.client.sector}
                    </div>
                  )}
                  <div className="text-muted-foreground">
                    Période: {format(new Date(detail.period.start), "dd MMM", { locale: fr })} -{" "}
                    {format(new Date(detail.period.end), "dd MMM yyyy", { locale: fr })}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* KPIs grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {detail.kpis.map((kpi) => (
                <Card
                  key={kpi.key}
                  className={cn(
                    "transition-all",
                    !kpi.enabled && "opacity-60 border-dashed"
                  )}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs text-muted-foreground">{kpi.label}</p>
                        <p className="text-xl font-bold mt-1">
                          {kpi.value.toLocaleString("fr-FR")}
                          {kpi.unit && <span className="text-sm font-normal ml-1">{kpi.unit}</span>}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {!kpi.enabled && (
                          <Badge variant="outline" className="text-xs">
                            Désactivé
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-xs">
                          {kpi.visibility}
                        </Badge>
                      </div>
                    </div>
                    <div
                      className={cn(
                        "flex items-center gap-1 text-xs mt-2",
                        kpi.trend >= 0 ? "text-green-600" : "text-red-600"
                      )}
                    >
                      {kpi.trend >= 0 ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : (
                        <TrendingDown className="h-3 w-3" />
                      )}
                      <span>
                        {kpi.trend >= 0 ? "+" : ""}
                        {kpi.trend.toFixed(1)}%
                      </span>
                      <span className="text-muted-foreground">
                        (avant: {kpi.previous_value.toLocaleString("fr-FR")})
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Activity chart */}
            {detail.history.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Historique d'activité</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={detail.history}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(val) =>
                            format(new Date(val), "dd/MM", { locale: fr })
                          }
                          className="text-xs"
                        />
                        <YAxis className="text-xs" />
                        <Tooltip
                          labelFormatter={(val) =>
                            format(new Date(val as string), "dd MMMM yyyy", { locale: fr })
                          }
                        />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="operations"
                          name="Opérations"
                          stroke="hsl(var(--primary))"
                          strokeWidth={2}
                          dot={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="artifacts"
                          name="Artefacts"
                          stroke="hsl(var(--chart-2))"
                          strokeWidth={2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
