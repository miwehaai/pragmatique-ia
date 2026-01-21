import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  Users,
  Activity,
  Image,
  FileText,
  Clock,
  Euro,
  TrendingUp,
  AlertTriangle,
  Star,
} from "lucide-react";
import type { AdminKpiSummary } from "@/hooks/useAdminKpi";

interface AdminKpiSummaryCardsProps {
  summary: AdminKpiSummary;
}

export function AdminKpiSummaryCards({ summary }: AdminKpiSummaryCardsProps) {
  const cards = [
    {
      label: "Clients actifs",
      value: `${summary.active_clients}/${summary.total_clients}`,
      icon: Users,
      color: "text-blue-600 bg-blue-50 dark:bg-blue-950/30",
    },
    {
      label: "Opérations IA",
      value: summary.total_operations.toLocaleString("fr-FR"),
      icon: Activity,
      color: "text-purple-600 bg-purple-50 dark:bg-purple-950/30",
    },
    {
      label: "Images générées",
      value: summary.total_images.toLocaleString("fr-FR"),
      icon: Image,
      color: "text-pink-600 bg-pink-50 dark:bg-pink-950/30",
    },
    {
      label: "Documents analysés",
      value: summary.total_documents.toLocaleString("fr-FR"),
      icon: FileText,
      color: "text-cyan-600 bg-cyan-50 dark:bg-cyan-950/30",
    },
    {
      label: "Heures économisées",
      value: `${summary.total_hours_saved}h`,
      icon: Clock,
      color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30",
    },
    {
      label: "Valeur créée",
      value: `${summary.total_value_saved.toLocaleString("fr-FR")} €`,
      icon: Euro,
      color: "text-green-600 bg-green-50 dark:bg-green-950/30",
    },
    {
      label: "Taux validation",
      value: `${summary.avg_validation_rate}%`,
      icon: TrendingUp,
      color: "text-indigo-600 bg-indigo-50 dark:bg-indigo-950/30",
    },
    {
      label: "Temps moyen",
      value: `${Math.round(summary.avg_processing_time_ms / 1000)}s`,
      icon: Clock,
      color: "text-orange-600 bg-orange-50 dark:bg-orange-950/30",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Main stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map((card) => (
          <Card key={card.label} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{card.label}</p>
                  <p className="text-2xl font-bold mt-1">{card.value}</p>
                </div>
                <div className={cn("p-2.5 rounded-lg", card.color)}>
                  <card.icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Risk / Performance indicators */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card
          className={cn(
            "border-l-4",
            summary.at_risk_clients > 0
              ? "border-l-red-500 bg-red-50/50 dark:bg-red-950/20"
              : "border-l-green-500 bg-green-50/50 dark:bg-green-950/20"
          )}
        >
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <AlertTriangle
                className={cn(
                  "h-8 w-8",
                  summary.at_risk_clients > 0 ? "text-red-500" : "text-green-500"
                )}
              />
              <div>
                <p className="font-semibold">
                  {summary.at_risk_clients > 0
                    ? `${summary.at_risk_clients} client(s) à risque`
                    : "Aucun client à risque"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {summary.at_risk_clients > 0
                    ? "Faible engagement détecté"
                    : "Tous les clients sont engagés"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500 bg-amber-50/50 dark:bg-amber-950/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Star className="h-8 w-8 text-amber-500" />
              <div>
                <p className="font-semibold">
                  {summary.high_performers} client(s) performant(s)
                </p>
                <p className="text-sm text-muted-foreground">
                  Score d'engagement &gt; 80%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
