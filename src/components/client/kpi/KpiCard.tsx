import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  Image,
  FileText,
  CheckCircle,
  Clock,
  Timer,
  Euro,
  TrendingUp,
  BarChart3,
  Zap,
  Brain,
  LucideIcon,
} from "lucide-react";

const iconMap: Record<string, LucideIcon> = {
  Image,
  FileText,
  CheckCircle,
  Clock,
  Timer,
  Euro,
  TrendingUp,
  BarChart3,
  Zap,
  Brain,
};

const colorMap: Record<string, string> = {
  purple: "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400",
  blue: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
  green: "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
  orange: "bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400",
  teal: "bg-teal-100 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400",
  emerald: "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400",
  gold: "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
  red: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
};

interface KpiCardProps {
  label: string;
  value: number | string;
  unit?: string;
  description?: string;
  iconName?: string;
  color?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
}

export function KpiCard({
  label,
  value,
  unit = "",
  description,
  iconName = "BarChart3",
  color = "blue",
  trend,
  className,
}: KpiCardProps) {
  const Icon = iconMap[iconName] || BarChart3;
  const colorClasses = colorMap[color] || colorMap.blue;

  const formatValue = (val: number | string) => {
    if (typeof val === "number") {
      if (val >= 1000000) {
        return `${(val / 1000000).toFixed(1)}M`;
      }
      if (val >= 1000) {
        return `${(val / 1000).toFixed(1)}k`;
      }
      return val.toLocaleString("fr-FR");
    }
    return val;
  };

  return (
    <Card className={cn("hover:shadow-md transition-shadow", className)}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-bold">{formatValue(value)}</span>
              {unit && (
                <span className="text-sm text-muted-foreground">{unit}</span>
              )}
            </div>
            {description && (
              <p className="text-xs text-muted-foreground mt-1">{description}</p>
            )}
            {trend && (
              <div
                className={cn(
                  "flex items-center gap-1 text-xs mt-2",
                  trend.isPositive ? "text-green-600" : "text-red-600"
                )}
              >
                <TrendingUp
                  className={cn("h-3 w-3", !trend.isPositive && "rotate-180")}
                />
                <span>
                  {trend.isPositive ? "+" : ""}
                  {trend.value}% vs période précédente
                </span>
              </div>
            )}
          </div>
          <div className={cn("p-2 rounded-lg", colorClasses)}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
