import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { format, subDays, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarIcon, RefreshCw, Lock, TrendingUp, Brain, Euro } from "lucide-react";
import { cn } from "@/lib/utils";
import { useClientKpi } from "@/hooks/useClientKpi";
import { KpiCard } from "./KpiCard";
import { KpiChart } from "./KpiChart";

interface KpiDashboardProps {
  clientId: string;
  userRole: "user" | "referent_ia" | "admin_client" | "owner";
  compact?: boolean;
}

const periodPresets = [
  { label: "7 jours", value: "7d", days: 7 },
  { label: "30 jours", value: "30d", days: 30 },
  { label: "Ce mois", value: "month", days: 0 },
  { label: "3 mois", value: "3m", days: 90 },
];

export function KpiDashboard({ clientId, userRole, compact = false }: KpiDashboardProps) {
  const [selectedPeriod, setSelectedPeriod] = useState("30d");
  const [dateRange, setDateRange] = useState<{ start: Date; end: Date }>({
    start: subDays(new Date(), 30),
    end: new Date(),
  });

  const { kpiData, definitions, isLoading, error, refresh } = useClientKpi({
    clientId,
    userRole,
    startDate: dateRange.start,
    endDate: dateRange.end,
  });

  const handlePeriodChange = (period: string) => {
    setSelectedPeriod(period);
    const now = new Date();

    if (period === "month") {
      setDateRange({
        start: startOfMonth(now),
        end: endOfMonth(now),
      });
    } else if (period === "3m") {
      setDateRange({
        start: subMonths(now, 3),
        end: now,
      });
    } else {
      const days = periodPresets.find((p) => p.value === period)?.days || 30;
      setDateRange({
        start: subDays(now, days),
        end: now,
      });
    }
  };

  const canSeeFinancials = useMemo(
    () => ["admin_client", "owner", "referent_ia"].includes(userRole),
    [userRole]
  );

  const canSeeRoi = useMemo(
    () => ["admin_client", "owner"].includes(userRole),
    [userRole]
  );

  if (error) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p className="text-destructive">{error}</p>
          <Button onClick={refresh} variant="outline" className="mt-4">
            <RefreshCw className="h-4 w-4 mr-2" />
            Réessayer
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Brain className="h-6 w-6 text-primary" />
            KPI Intelligence Artificielle
          </h2>
          <p className="text-muted-foreground">
            Performance de vos agents IA sur la période sélectionnée
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            {periodPresets.map((preset) => (
              <Button
                key={preset.value}
                variant={selectedPeriod === preset.value ? "secondary" : "ghost"}
                size="sm"
                onClick={() => handlePeriodChange(preset.value)}
              >
                {preset.label}
              </Button>
            ))}
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm">
                <CalendarIcon className="h-4 w-4 mr-2" />
                {format(dateRange.start, "dd MMM", { locale: fr })} -{" "}
                {format(dateRange.end, "dd MMM", { locale: fr })}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="range"
                selected={{ from: dateRange.start, to: dateRange.end }}
                onSelect={(range) => {
                  if (range?.from && range?.to) {
                    setDateRange({ start: range.from, end: range.to });
                    setSelectedPeriod("custom");
                  }
                }}
                locale={fr}
              />
            </PopoverContent>
          </Popover>

          <Button variant="ghost" size="icon" onClick={refresh}>
            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* Main KPIs */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : (
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview">Vue d'ensemble</TabsTrigger>
            {canSeeFinancials && (
              <TabsTrigger value="financial">
                <Euro className="h-4 w-4 mr-1" />
                Rentabilité
              </TabsTrigger>
            )}
            {canSeeRoi && (
              <TabsTrigger value="roi">
                <TrendingUp className="h-4 w-4 mr-1" />
                ROI
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className={cn("grid gap-4", compact ? "grid-cols-2" : "grid-cols-2 md:grid-cols-4")}>
              <KpiCard
                label="Images générées"
                value={kpiData?.kpis.images_generated || 0}
                iconName="Image"
                color="purple"
                description="Créations visuelles IA"
              />
              <KpiCard
                label="Documents analysés"
                value={kpiData?.kpis.documents_analyzed || 0}
                iconName="FileText"
                color="blue"
                description="PDF et images traités"
              />
              <KpiCard
                label="Taux de validation"
                value={kpiData?.kpis.validation_rate || 0}
                unit="%"
                iconName="CheckCircle"
                color="green"
                description="Contenus approuvés"
              />
              <KpiCard
                label="Temps moyen"
                value={Math.round((kpiData?.kpis.avg_processing_time_ms || 0) / 1000)}
                unit="s"
                iconName="Clock"
                color="orange"
                description="Durée de traitement"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <KpiCard
                label="Opérations IA totales"
                value={kpiData?.kpis.total_operations || 0}
                iconName="Zap"
                color="teal"
              />
              <KpiCard
                label="Heures économisées"
                value={kpiData?.kpis.hours_saved || 0}
                unit="h"
                iconName="Timer"
                color="emerald"
                description="Estimation du temps gagné"
              />
            </div>

            {!compact && <KpiChart clientId={clientId} dateRange={dateRange} />}
          </TabsContent>

          {canSeeFinancials && (
            <TabsContent value="financial" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <KpiCard
                  label="Valeur économisée"
                  value={kpiData?.financial?.value_saved || 0}
                  unit="€"
                  iconName="Euro"
                  color="emerald"
                  description={`Base: ${kpiData?.financial?.hourly_rate || 50}€/h`}
                />
                <KpiCard
                  label="Heures économisées"
                  value={kpiData?.kpis.hours_saved || 0}
                  unit="h"
                  iconName="Timer"
                  color="teal"
                />
                <KpiCard
                  label="Coût horaire évité"
                  value={kpiData?.financial?.hourly_rate || 50}
                  unit="€/h"
                  iconName="TrendingUp"
                  color="blue"
                  description="Taux moyen estimé"
                />
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Économies cumulées</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-emerald-600">
                    {(kpiData?.financial?.value_saved || 0).toLocaleString("fr-FR")} €
                  </p>
                  <p className="text-muted-foreground">
                    sur la période du {format(dateRange.start, "dd MMMM", { locale: fr })} au{" "}
                    {format(dateRange.end, "dd MMMM yyyy", { locale: fr })}
                  </p>
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {canSeeRoi && (
            <TabsContent value="roi" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <KpiCard
                  label="Valeur générée"
                  value={kpiData?.roi?.monthly_value_saved || 0}
                  unit="€"
                  iconName="Euro"
                  color="emerald"
                />
                <KpiCard
                  label="Coût licence IA"
                  value={kpiData?.roi?.estimated_cost || 0}
                  unit="€"
                  iconName="Zap"
                  color="orange"
                  description="Estimation mensuelle"
                />
                <KpiCard
                  label="ROI mensuel"
                  value={kpiData?.roi?.roi_percent || 0}
                  unit="%"
                  iconName="TrendingUp"
                  color={
                    (kpiData?.roi?.roi_percent || 0) >= 0 ? "green" : "red"
                  }
                  description={
                    (kpiData?.roi?.roi_percent || 0) >= 0
                      ? "Investissement rentable"
                      : "En dessous du seuil"
                  }
                />
              </div>

              <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950/20">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Lock className="h-5 w-5 text-amber-600 mt-0.5" />
                    <div>
                      <p className="font-medium text-amber-800 dark:text-amber-200">
                        Données confidentielles
                      </p>
                      <p className="text-sm text-amber-700 dark:text-amber-300">
                        Ces informations financières sont réservées aux administrateurs et
                        propriétaires de l'organisation.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      )}
    </div>
  );
}
