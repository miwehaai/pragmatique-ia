import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Settings2, RotateCcw, Eye, EyeOff, Move } from "lucide-react";
import { WidgetLayout } from "@/hooks/useDashboardLayout";

interface WidgetConfig {
  id: string;
  label: string;
}

interface DashboardLayoutControlsProps {
  widgets: WidgetLayout[];
  widgetConfigs: WidgetConfig[];
  isEditMode: boolean;
  onToggleEditMode: () => void;
  onToggleVisibility: (widgetId: string) => void;
  onReset: () => void;
}

export function DashboardLayoutControls({
  widgets,
  widgetConfigs,
  isEditMode,
  onToggleEditMode,
  onToggleVisibility,
  onReset,
}: DashboardLayoutControlsProps) {
  const hiddenCount = widgets.filter((w) => !w.visible).length;

  return (
    <div className="flex items-center gap-2">
      <Button
        variant={isEditMode ? "default" : "outline"}
        size="sm"
        onClick={onToggleEditMode}
        className="gap-2"
      >
        <Move className="w-4 h-4" />
        <span className="hidden sm:inline">
          {isEditMode ? "Terminer" : "Personnaliser"}
        </span>
      </Button>

      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <Settings2 className="w-4 h-4" />
            <span className="hidden sm:inline">Widgets</span>
            {hiddenCount > 0 && (
              <Badge variant="secondary" className="ml-1 text-xs">
                {hiddenCount} masqué{hiddenCount > 1 ? "s" : ""}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-medium">Affichage des widgets</h4>
              <Button
                variant="ghost"
                size="sm"
                onClick={onReset}
                className="h-8 text-xs"
              >
                <RotateCcw className="w-3 h-3 mr-1" />
                Réinitialiser
              </Button>
            </div>
            <div className="space-y-2">
              {widgetConfigs.map((config) => {
                const widget = widgets.find((w) => w.id === config.id);
                const isVisible = widget?.visible ?? true;

                return (
                  <div
                    key={config.id}
                    className="flex items-center justify-between py-1.5"
                  >
                    <div className="flex items-center gap-2">
                      {isVisible ? (
                        <Eye className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <EyeOff className="w-4 h-4 text-muted-foreground" />
                      )}
                      <span className="text-sm">{config.label}</span>
                    </div>
                    <Switch
                      checked={isVisible}
                      onCheckedChange={() => onToggleVisibility(config.id)}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
