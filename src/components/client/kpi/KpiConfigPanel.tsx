import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Settings2, ChevronDown, Target, Lock, Users, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import type { KpiDefinitionConfig } from "@/hooks/useEnhancedKpi";

interface KpiConfigPanelProps {
  definitions: KpiDefinitionConfig[];
  onToggle: (key: string, enabled: boolean) => Promise<boolean>;
  onUpdateThreshold: (key: string, threshold: KpiDefinitionConfig["threshold"]) => Promise<boolean>;
  userRole: string;
  isLoading?: boolean;
}

const visibilityLabels: Record<string, { label: string; icon: typeof Eye }> = {
  all: { label: "Tous", icon: Users },
  admin: { label: "Admin", icon: Eye },
  owner: { label: "Propriétaire", icon: Lock },
};

export function KpiConfigPanel({
  definitions,
  onToggle,
  onUpdateThreshold,
  userRole,
  isLoading,
}: KpiConfigPanelProps) {
  const [expandedKpi, setExpandedKpi] = useState<string | null>(null);
  const [editingTarget, setEditingTarget] = useState<Record<string, string>>({});

  const canEdit = ["admin_client", "owner"].includes(userRole);

  const handleTargetSave = async (key: string) => {
    const targetValue = editingTarget[key];
    if (targetValue === undefined) return;

    const existing = definitions.find((d) => d.key === key);
    const newThreshold = {
      ...existing?.threshold,
      target: parseFloat(targetValue) || undefined,
    };

    await onUpdateThreshold(key, newThreshold);
    setEditingTarget((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  if (!canEdit) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Settings2 className="h-5 w-5 text-muted-foreground" />
          <div>
            <CardTitle className="text-lg">Configuration des KPI</CardTitle>
            <CardDescription>
              Activez ou désactivez les indicateurs et définissez vos objectifs
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {definitions.map((def) => {
          const VisIcon = visibilityLabels[def.visibility]?.icon || Eye;
          const isExpanded = expandedKpi === def.key;

          return (
            <Collapsible
              key={def.key}
              open={isExpanded}
              onOpenChange={(open) => setExpandedKpi(open ? def.key : null)}
            >
              <div
                className={cn(
                  "border rounded-lg transition-colors",
                  def.enabled ? "bg-background" : "bg-muted/30"
                )}
              >
                <div className="flex items-center justify-between p-3">
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={def.enabled}
                      onCheckedChange={(checked) => onToggle(def.key, checked)}
                      disabled={isLoading}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "font-medium",
                            !def.enabled && "text-muted-foreground"
                          )}
                        >
                          {def.label}
                        </span>
                        <Badge variant="outline" className="text-xs gap-1">
                          <VisIcon className="h-3 w-3" />
                          {visibilityLabels[def.visibility]?.label}
                        </Badge>
                      </div>
                      {def.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {def.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 transition-transform",
                          isExpanded && "rotate-180"
                        )}
                      />
                    </Button>
                  </CollapsibleTrigger>
                </div>

                <CollapsibleContent>
                  <div className="px-3 pb-3 pt-1 border-t">
                    <div className="grid grid-cols-2 gap-3 mt-2">
                      <div className="space-y-1.5">
                        <Label className="text-xs flex items-center gap-1">
                          <Target className="h-3 w-3" />
                          Objectif
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            type="number"
                            placeholder="Non défini"
                            value={
                              editingTarget[def.key] ??
                              def.threshold?.target?.toString() ??
                              ""
                            }
                            onChange={(e) =>
                              setEditingTarget((prev) => ({
                                ...prev,
                                [def.key]: e.target.value,
                              }))
                            }
                            className="h-8"
                          />
                          {editingTarget[def.key] !== undefined && (
                            <Button
                              size="sm"
                              className="h-8"
                              onClick={() => handleTargetSave(def.key)}
                            >
                              OK
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">
                          Benchmark
                        </Label>
                        <Input
                          type="number"
                          placeholder="Optionnel"
                          value={def.threshold?.benchmark?.toString() ?? ""}
                          className="h-8"
                          disabled
                        />
                      </div>
                    </div>
                  </div>
                </CollapsibleContent>
              </div>
            </Collapsible>
          );
        })}
      </CardContent>
    </Card>
  );
}
