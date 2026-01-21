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
  TrendingDown,
  BarChart3,
  Zap,
  Brain,
  Target,
  LucideIcon,
  Info,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";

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
  Target,
};

const scoreColorMap: Record<string, { bg: string; text: string; border: string }> = {
  green: {
    bg: "bg-green-50 dark:bg-green-950/30",
    text: "text-green-600 dark:text-green-400",
    border: "border-green-200 dark:border-green-800",
  },
  yellow: {
    bg: "bg-yellow-50 dark:bg-yellow-950/30",
    text: "text-yellow-600 dark:text-yellow-400",
    border: "border-yellow-200 dark:border-yellow-800",
  },
  orange: {
    bg: "bg-orange-50 dark:bg-orange-950/30",
    text: "text-orange-600 dark:text-orange-400",
    border: "border-orange-200 dark:border-orange-800",
  },
  red: {
    bg: "bg-red-50 dark:bg-red-950/30",
    text: "text-red-600 dark:text-red-400",
    border: "border-red-200 dark:border-red-800",
  },
};

interface EnhancedKpiCardProps {
  label: string;
  value: number;
  unit?: string;
  description?: string | null;
  iconName?: string;
  color: "green" | "yellow" | "orange" | "red";
  score: number;
  trend?: number;
  target?: number | null;
  benchmark?: number | null;
  className?: string;
}

export function EnhancedKpiCard({
  label,
  value,
  unit = "",
  description,
  iconName = "BarChart3",
  color,
  score,
  trend,
  target,
  benchmark,
  className,
}: EnhancedKpiCardProps) {
  const Icon = iconMap[iconName] || BarChart3;
  const colorClasses = scoreColorMap[color] || scoreColorMap.green;
  const isPositiveTrend = trend !== undefined && trend >= 0;

  const formatValue = (val: number) => {
    if (val >= 1000000) {
      return `${(val / 1000000).toFixed(1)}M`;
    }
    if (val >= 1000) {
      return `${(val / 1000).toFixed(1)}k`;
    }
    return val.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  };

  return (
    <Card
      className={cn(
        "hover:shadow-md transition-all duration-200 border-l-4",
        colorClasses.border,
        className
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-muted-foreground truncate">
                {label}
              </p>
              {description && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="h-3.5 w-3.5 text-muted-foreground/60 cursor-help flex-shrink-0" />
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs">
                      <p className="text-sm">{description}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>

            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-bold">{formatValue(value)}</span>
              {unit && (
                <span className="text-sm text-muted-foreground">{unit}</span>
              )}
            </div>

            {/* Target indicator */}
            {target && (
              <div className="mt-2 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Objectif: {formatValue(target)}{unit}</span>
                  <span className={cn("font-medium", colorClasses.text)}>
                    {score}%
                  </span>
                </div>
                <Progress value={Math.min(score, 100)} className="h-1.5" />
              </div>
            )}

            {/* Trend indicator */}
            {trend !== undefined && (
              <div
                className={cn(
                  "flex items-center gap-1 text-xs mt-2",
                  isPositiveTrend ? "text-green-600" : "text-red-600"
                )}
              >
                {isPositiveTrend ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                <span>
                  {isPositiveTrend ? "+" : ""}
                  {trend.toFixed(1)}% vs période précédente
                </span>
              </div>
            )}

            {/* Benchmark indicator */}
            {benchmark && (
              <div className="text-xs text-muted-foreground mt-1">
                Benchmark: {formatValue(benchmark)}{unit}
              </div>
            )}
          </div>

          <div
            className={cn(
              "p-2.5 rounded-lg flex-shrink-0",
              colorClasses.bg,
              colorClasses.text
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
