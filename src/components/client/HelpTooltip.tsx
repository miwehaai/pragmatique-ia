import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface HelpTooltipProps {
  content: string;
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
  iconClassName?: string;
}

export function HelpTooltip({ 
  content, 
  side = "top", 
  className,
  iconClassName 
}: HelpTooltipProps) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button 
            type="button"
            className={cn(
              "inline-flex items-center justify-center rounded-full p-0.5 text-muted-foreground hover:text-primary transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20",
              className
            )}
          >
            <HelpCircle className={cn("w-4 h-4", iconClassName)} />
          </button>
        </TooltipTrigger>
        <TooltipContent 
          side={side} 
          className="max-w-xs text-sm bg-popover border border-border shadow-lg z-50"
        >
          <p>{content}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// Composant pour les titres de section avec tooltip
interface SectionTitleWithHelpProps {
  title: string;
  description?: string;
  tooltip: string;
  className?: string;
}

export function SectionTitleWithHelp({ 
  title, 
  description, 
  tooltip,
  className 
}: SectionTitleWithHelpProps) {
  return (
    <div className={className}>
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-display font-bold">{title}</h1>
        <HelpTooltip content={tooltip} />
      </div>
      {description && (
        <p className="text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

// Composant pour les cartes statistiques avec tooltip
interface StatCardWithHelpProps {
  label: string;
  value: string | number;
  tooltip: string;
  icon?: React.ReactNode;
  valueClassName?: string;
  subtext?: string;
}

export function StatCardWithHelp({
  label,
  value,
  tooltip,
  icon,
  valueClassName,
  subtext,
}: StatCardWithHelpProps) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <div className="flex items-center gap-1">
          <p className="text-sm text-muted-foreground">{label}</p>
          <HelpTooltip content={tooltip} iconClassName="w-3 h-3" />
        </div>
        <p className={cn("text-2xl font-bold", valueClassName)}>{value}</p>
        {subtext && (
          <p className="text-xs text-muted-foreground">{subtext}</p>
        )}
      </div>
      {icon}
    </div>
  );
}
