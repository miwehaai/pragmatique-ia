import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { format, subDays, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarIcon, RefreshCw, Settings2, Brain } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEnhancedKpi } from "@/hooks/useEnhancedKpi";
import { EnhancedKpiCard } from "./EnhancedKpiCard";
import { KpiConfigPanel } from "./KpiConfigPanel";
import { KpiChart } from "./KpiChart";

interface EnhancedKpiDashboardProps {
  clientId: string;
  userRole: "user" | "referent_ia" | "admin_client" | "owner";
  compact?: boolean;
}

const periodPresets = [
  { label: "7j", value: "7d", days: 7 },
  { label: "30j", value: "30d", days: 30 },
  { label: "Ce mois", value: "month", days: 0 },
  { label: "3 mois", value: "3m", days: 90 },
];

export function EnhancedKpiDashboard({
  clientId,
  userRole,
  compact = false,
}: EnhancedKpiDashboardProps) {
  const [selectedPeriod, setSelectedPeriod] = useState("30d");
  const [dateRange, setDateRange] = useState<{ start: Date; end: Date }>({
    start: subDays(new Date(), 30),
    end: new Date(),
  });
  const [showConfig, setShowConfig] = useState(false);

  const {
    kpis,
    definitions,
    isLoading,
    error,
    refresh,
    toggleKpi,
    updateThreshold,
  } = useEnhancedKpi({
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

  const canConfigureKpis = useMemo(
    () => ["admin_client", "owner"].includes(userRole),
    [userRole]
  );

  // Group KPIs by visibility for tabs
  const groupedKpis = useMemo(() => {
    const all = kpis.filter((k) => k.visibility === "all");
    const admin = kpis.filter((k) => k.visibility === "admin");
    const owner = kpis.filter((k) => k.visibility === "owner");
    return { all, admin, owner };
  }, [kpis]);

  const hasRestrictedKpis = groupedKpis.admin.length > 0 || groupedKpis.owner.length > 0;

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

        <div className="flex items-center gap-2 flex-wrap">
          {/* Period selector */}
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            {periodPresets.map((preset) => (
              <Button
                key={preset.value}
                variant={selectedPeriod === preset.value ? "secondary" : "ghost"}
                size="sm"
                onClick={() => handlePeriodChange(preset.value)}
                className="text-xs px-2"
              >
                {preset.label}
              </Button>
            ))}
          </div>

          {/* Calendar */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm">
                <CalendarIcon className="h-4 w-4 mr-2" />
                {format(dateRange.start, "dd/MM", { locale: fr })} -{" "}
                {format(dateRange.end, "dd/MM", { locale: fr })}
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

          {/* Config button */}
          {canConfigureKpis && (
            <Button
              variant={showConfig ? "secondary" : "outline"}
              size="sm"
              onClick={() => setShowConfig(!showConfig)}
            >
              <Settings2 className="h-4 w-4" />
            </Button>
          )}

          {/* Refresh */}
          <Button variant="ghost" size="icon" onClick={refresh}>
            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* Config Panel (collapsible) */}
      {showConfig && canConfigureKpis && (
        <KpiConfigPanel
          definitions={definitions}
          onToggle={toggleKpi}
          onUpdateThreshold={updateThreshold}
          userRole={userRole}
          isLoading={isLoading}
        />
      )}

      {/* KPI Display */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : kpis.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">
              Aucun KPI activé. {canConfigureKpis ? "Cliquez sur l'icône de configuration pour activer des indicateurs." : "Contactez votre administrateur pour activer des indicateurs."}
            </p>
          </CardContent>
        </Card>
      ) : hasRestrictedKpis && ["admin_client", "owner", "referent_ia"].includes(userRole) ? (
        <Tabs defaultValue="all" className="space-y-4">
          <TabsList>
            <TabsTrigger value="all">
              Vue d'ensemble ({groupedKpis.all.length})
            </TabsTrigger>
            {groupedKpis.admin.length > 0 && ["admin_client", "owner", "referent_ia"].includes(userRole) && (
              <TabsTrigger value="admin">
                Avancés ({groupedKpis.admin.length})
              </TabsTrigger>
            )}
            {groupedKpis.owner.length > 0 && ["admin_client", "owner"].includes(userRole) && (
              <TabsTrigger value="owner">
                Confidentiels ({groupedKpis.owner.length})
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="all" className="space-y-4">
            <KpiGrid kpis={groupedKpis.all} compact={compact} />
            {!compact && <KpiChart clientId={clientId} dateRange={dateRange} />}
          </TabsContent>

          {groupedKpis.admin.length > 0 && (
            <TabsContent value="admin" className="space-y-4">
              <KpiGrid kpis={groupedKpis.admin} compact={compact} />
            </TabsContent>
          )}

          {groupedKpis.owner.length > 0 && (
            <TabsContent value="owner" className="space-y-4">
              <KpiGrid kpis={groupedKpis.owner} compact={compact} />
            </TabsContent>
          )}
        </Tabs>
      ) : (
        <div className="space-y-4">
          <KpiGrid kpis={kpis} compact={compact} />
          {!compact && <KpiChart clientId={clientId} dateRange={dateRange} />}
        </div>
      )}
    </div>
  );
}

// Helper component for KPI grid
function KpiGrid({
  kpis,
  compact,
}: {
  kpis: ReturnType<typeof useEnhancedKpi>["kpis"];
  compact: boolean;
}) {
  return (
    <div
      className={cn(
        "grid gap-4",
        compact ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      )}
    >
      {kpis.map((kpi) => (
        <EnhancedKpiCard
          key={kpi.key}
          label={kpi.label}
          value={kpi.value}
          unit={kpi.unit}
          description={kpi.description}
          iconName={kpi.icon_name}
          color={kpi.color}
          score={kpi.score}
          trend={kpi.trend}
          target={kpi.target}
          benchmark={kpi.benchmark}
        />
      ))}
    </div>
  );
}
