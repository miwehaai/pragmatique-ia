import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, TrendingUp, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { AdminKpiAlert } from "@/hooks/useAdminKpi";

interface AdminKpiAlertsProps {
  alerts: AdminKpiAlert[];
  onViewClient: (clientId: string) => void;
}

const alertTypeConfig = {
  risk: {
    icon: AlertTriangle,
    bgClass: "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800",
    iconClass: "text-red-500",
    label: "Risque",
  },
  opportunity: {
    icon: TrendingUp,
    bgClass: "bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800",
    iconClass: "text-green-500",
    label: "Opportunité",
  },
  info: {
    icon: Info,
    bgClass: "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800",
    iconClass: "text-blue-500",
    label: "Info",
  },
};

export function AdminKpiAlerts({ alerts, onViewClient }: AdminKpiAlertsProps) {
  if (alerts.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Alertes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">
            Aucune alerte à signaler pour la période sélectionnée.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" />
          Alertes ({alerts.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {alerts.map((alert, idx) => {
          const config = alertTypeConfig[alert.type] || alertTypeConfig.info;
          const Icon = config.icon;

          return (
            <div
              key={idx}
              className={cn(
                "flex items-center justify-between p-3 rounded-lg border",
                config.bgClass
              )}
            >
              <div className="flex items-center gap-3">
                <Icon className={cn("h-5 w-5", config.iconClass)} />
                <div>
                  <p className="font-medium text-sm">{alert.client_name}</p>
                  <p className="text-xs text-muted-foreground">{alert.message}</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onViewClient(alert.client_id)}
              >
                Voir
              </Button>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
