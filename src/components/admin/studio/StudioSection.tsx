import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Plus, Loader2, LucideIcon } from "lucide-react";
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StudioSectionProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  count?: number;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  actions?: ReactNode;
  children: ReactNode;
  isLoading?: boolean;
  emptyState?: {
    icon: LucideIcon;
    title: string;
    description: string;
    action?: {
      label: string;
      onClick: () => void;
    };
  };
  className?: string;
}

export function StudioSection({
  title,
  description,
  icon: Icon,
  count,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Rechercher...",
  actions,
  children,
  isLoading,
  emptyState,
  className,
}: StudioSectionProps) {
  return (
    <div className={cn("space-y-4", className)}>
      {/* Header */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {Icon && (
                <div className="p-2 rounded-lg bg-primary/10">
                  <Icon className="w-5 h-5 text-primary" />
                </div>
              )}
              <div>
                <CardTitle className="flex items-center gap-2">
                  {title}
                  {count !== undefined && (
                    <Badge variant="secondary" className="text-xs">
                      {count}
                    </Badge>
                  )}
                </CardTitle>
                {description && (
                  <CardDescription className="mt-1">{description}</CardDescription>
                )}
              </div>
            </div>
            {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
          </div>
          
          {onSearchChange && (
            <div className="relative mt-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder={searchPlaceholder}
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                className="pl-10"
              />
            </div>
          )}
        </CardHeader>
      </Card>

      {/* Content */}
      {isLoading ? (
        <Card className="h-64 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </Card>
      ) : emptyState && !children ? (
        <EmptyState {...emptyState} />
      ) : (
        children
      )}
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: NonNullable<StudioSectionProps["emptyState"]>) {
  return (
    <Card className="h-64 flex items-center justify-center">
      <CardContent className="text-center">
        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
          <Icon className="w-8 h-8 text-muted-foreground" />
        </div>
        <h3 className="font-semibold mb-1">{title}</h3>
        <p className="text-sm text-muted-foreground max-w-sm mb-4">{description}</p>
        {action && (
          <Button onClick={action.onClick}>
            <Plus className="w-4 h-4 mr-2" />
            {action.label}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

// Entity Card Component
interface EntityCardProps {
  icon: LucideIcon;
  iconColor?: string;
  iconBgColor?: string;
  title: string;
  subtitle?: string;
  description?: string;
  badges?: Array<{
    label: string;
    variant?: "default" | "secondary" | "outline" | "destructive";
    className?: string;
  }>;
  actions?: ReactNode;
  onClick?: () => void;
  selected?: boolean;
  className?: string;
  children?: ReactNode;
}

export function EntityCard({
  icon: Icon,
  iconColor = "text-primary",
  iconBgColor = "bg-primary/10",
  title,
  subtitle,
  description,
  badges,
  actions,
  onClick,
  selected,
  className,
  children,
}: EntityCardProps) {
  return (
    <Card
      className={cn(
        "transition-all duration-200",
        onClick && "cursor-pointer hover:shadow-md hover:border-primary/30",
        selected && "border-primary shadow-md",
        className
      )}
      onClick={onClick}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", iconBgColor)}>
              <Icon className={cn("w-5 h-5", iconColor)} />
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="text-base truncate">{title}</CardTitle>
              {subtitle && (
                <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>
          {badges && badges.length > 0 && (
            <div className="flex flex-wrap gap-1 shrink-0">
              {badges.map((badge, i) => (
                <Badge key={i} variant={badge.variant || "secondary"} className={cn("text-xs", badge.className)}>
                  {badge.label}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </CardHeader>
      {(description || children || actions) && (
        <CardContent className="pt-0 space-y-3">
          {description && (
            <p className="text-sm text-muted-foreground line-clamp-2">{description}</p>
          )}
          {children}
          {actions && (
            <div className="flex gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
              {actions}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

// Grid Container
interface EntityGridProps {
  children: ReactNode;
  columns?: 1 | 2 | 3 | 4;
  className?: string;
}

export function EntityGrid({ children, columns = 3, className }: EntityGridProps) {
  const gridCols = {
    1: "grid-cols-1",
    2: "grid-cols-1 md:grid-cols-2",
    3: "grid-cols-1 md:grid-cols-2 xl:grid-cols-3",
    4: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
  };

  return (
    <div className={cn("grid gap-4", gridCols[columns], className)}>
      {children}
    </div>
  );
}

// Action Button Group
interface ActionButtonProps {
  icon: LucideIcon;
  label?: string;
  onClick: () => void;
  variant?: "default" | "outline" | "ghost" | "destructive";
  size?: "sm" | "default";
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  tooltip?: string;
}

export function ActionButton({
  icon: Icon,
  label,
  onClick,
  variant = "outline",
  size = "sm",
  disabled,
  loading,
  className,
}: ActionButtonProps) {
  return (
    <Button
      variant={variant}
      size={size}
      onClick={onClick}
      disabled={disabled || loading}
      className={className}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Icon className="w-4 h-4" />
      )}
      {label && <span className="ml-1.5">{label}</span>}
    </Button>
  );
}
