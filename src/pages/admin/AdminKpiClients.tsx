import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { format, subDays, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarIcon, RefreshCw, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminKpi } from "@/hooks/useAdminKpi";
import {
  AdminKpiSummaryCards,
  AdminClientKpiTable,
  AdminClientDetailDialog,
  AdminKpiAlerts,
} from "@/components/admin/kpi";

const periodPresets = [
  { label: "7j", value: "7d", days: 7 },
  { label: "30j", value: "30d", days: 30 },
  { label: "Ce mois", value: "month", days: 0 },
  { label: "3 mois", value: "3m", days: 90 },
];

export default function AdminKpiClients() {
  const [selectedPeriod, setSelectedPeriod] = useState("30d");
  const [dateRange, setDateRange] = useState<{ start: Date; end: Date }>({
    start: subDays(new Date(), 30),
    end: new Date(),
  });

  const {
    overview,
    selectedClientDetail,
    isLoading,
    isLoadingDetail,
    error,
    refresh,
    fetchClientDetail,
    clearClientDetail,
  } = useAdminKpi({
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

  if (error) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-destructive">{error}</p>
            <Button onClick={refresh} variant="outline" className="mt-4">
              <RefreshCw className="h-4 w-4 mr-2" />
              Réessayer
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            KPI Clients
          </h1>
          <p className="text-muted-foreground">
            Vue d'ensemble de l'utilisation IA par tous les clients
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

          {/* Refresh */}
          <Button variant="ghost" size="icon" onClick={refresh}>
            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(8)].map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-64" />
        </div>
      ) : overview ? (
        <div className="space-y-6">
          {/* Summary cards */}
          <AdminKpiSummaryCards summary={overview.summary} />

          {/* Alerts */}
          {overview.alerts.length > 0 && (
            <AdminKpiAlerts alerts={overview.alerts} onViewClient={fetchClientDetail} />
          )}

          {/* Clients table */}
          <AdminClientKpiTable
            clients={overview.clients}
            onViewDetail={fetchClientDetail}
          />
        </div>
      ) : (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            Aucune donnée disponible pour cette période.
          </CardContent>
        </Card>
      )}

      {/* Client detail dialog */}
      <AdminClientDetailDialog
        detail={selectedClientDetail}
        isLoading={isLoadingDetail}
        onClose={clearClientDetail}
      />
    </div>
  );
}
