import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";
import { ReactNode } from "react";

interface TabConfig {
  id: string;
  label: string;
  icon?: LucideIcon;
  count?: number;
  badge?: {
    label: string;
    variant?: "default" | "secondary" | "destructive" | "outline";
  };
}

interface StudioTabsProps {
  tabs: TabConfig[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  className?: string;
}

export function StudioTabs({ tabs, activeTab, onTabChange, className }: StudioTabsProps) {
  return (
    <Tabs value={activeTab} onValueChange={onTabChange} className={className}>
      <TabsList className="h-auto flex-wrap gap-1 p-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className={cn(
                "gap-2 px-3 py-2 text-xs sm:text-sm data-[state=active]:shadow-sm",
                "transition-all duration-200"
              )}
            >
              {Icon && <Icon className="w-4 h-4" />}
              <span className="hidden sm:inline">{tab.label}</span>
              {tab.count !== undefined && (
                <Badge 
                  variant="secondary" 
                  className={cn(
                    "ml-1 px-1.5 py-0 text-[10px]",
                    activeTab === tab.id && "bg-primary/20"
                  )}
                >
                  {tab.count}
                </Badge>
              )}
              {tab.badge && (
                <Badge variant={tab.badge.variant || "secondary"} className="ml-1 text-[10px]">
                  {tab.badge.label}
                </Badge>
              )}
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}

// Sub-tabs for nested navigation
interface SubTabConfig {
  id: string;
  label: string;
  icon?: LucideIcon;
}

interface StudioSubTabsProps {
  tabs: SubTabConfig[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  className?: string;
}

export function StudioSubTabs({ tabs, activeTab, onTabChange, className }: StudioSubTabsProps) {
  return (
    <div className={cn("flex items-center gap-1 p-1 bg-muted rounded-lg w-fit flex-wrap", className)}>
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-all",
              isActive
                ? "bg-background text-foreground shadow-sm font-medium"
                : "text-muted-foreground hover:text-foreground hover:bg-background/50"
            )}
          >
            {Icon && <Icon className="w-4 h-4" />}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
