import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  SlidersHorizontal,
  X,
  Calendar as CalendarIcon,
  Building2,
  Globe,
  Shuffle,
  Filter,
  Tag,
  Check,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface FilterConfig {
  categories: string[];
  usageTypes: string[];
  statuses: string[];
  isTemplate: boolean | null;
  dateFrom: Date | undefined;
  dateTo: Date | undefined;
  hasClient: boolean | null;
}

interface AdvancedFiltersProps {
  filters: FilterConfig;
  onFiltersChange: (filters: FilterConfig) => void;
  categories: { value: string; label: string }[];
  showTemplateFilter?: boolean;
  showClientFilter?: boolean;
  entityType: "agents" | "crews";
}

const USAGE_TYPES = [
  { value: "interne", label: "Interne", icon: Building2, color: "bg-purple-100 text-purple-700 border-purple-200" },
  { value: "externe", label: "Externe", icon: Globe, color: "bg-blue-100 text-blue-700 border-blue-200" },
  { value: "mixte", label: "Mixte", icon: Shuffle, color: "bg-green-100 text-green-700 border-green-200" },
];

const STATUSES = [
  { value: "actif", label: "Actif" },
  { value: "inactif", label: "Inactif" },
];

export function AdvancedFilters({
  filters,
  onFiltersChange,
  categories,
  showTemplateFilter = true,
  showClientFilter = false,
  entityType,
}: AdvancedFiltersProps) {
  const [isOpen, setIsOpen] = useState(false);

  const activeFiltersCount = [
    filters.categories.length > 0,
    filters.usageTypes.length > 0,
    filters.statuses.length > 0,
    filters.isTemplate !== null,
    filters.dateFrom !== undefined,
    filters.dateTo !== undefined,
    filters.hasClient !== null,
  ].filter(Boolean).length;

  const toggleCategory = (category: string) => {
    const newCategories = filters.categories.includes(category)
      ? filters.categories.filter((c) => c !== category)
      : [...filters.categories, category];
    onFiltersChange({ ...filters, categories: newCategories });
  };

  const toggleUsageType = (usageType: string) => {
    const newTypes = filters.usageTypes.includes(usageType)
      ? filters.usageTypes.filter((t) => t !== usageType)
      : [...filters.usageTypes, usageType];
    onFiltersChange({ ...filters, usageTypes: newTypes });
  };

  const toggleStatus = (status: string) => {
    const newStatuses = filters.statuses.includes(status)
      ? filters.statuses.filter((s) => s !== status)
      : [...filters.statuses, status];
    onFiltersChange({ ...filters, statuses: newStatuses });
  };

  const resetFilters = () => {
    onFiltersChange({
      categories: [],
      usageTypes: [],
      statuses: [],
      isTemplate: null,
      dateFrom: undefined,
      dateTo: undefined,
      hasClient: null,
    });
  };

  const removeFilter = (type: string, value?: string) => {
    switch (type) {
      case "category":
        onFiltersChange({ ...filters, categories: filters.categories.filter((c) => c !== value) });
        break;
      case "usageType":
        onFiltersChange({ ...filters, usageTypes: filters.usageTypes.filter((t) => t !== value) });
        break;
      case "status":
        onFiltersChange({ ...filters, statuses: filters.statuses.filter((s) => s !== value) });
        break;
      case "isTemplate":
        onFiltersChange({ ...filters, isTemplate: null });
        break;
      case "dateFrom":
        onFiltersChange({ ...filters, dateFrom: undefined });
        break;
      case "dateTo":
        onFiltersChange({ ...filters, dateTo: undefined });
        break;
      case "hasClient":
        onFiltersChange({ ...filters, hasClient: null });
        break;
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="gap-2">
              <SlidersHorizontal className="w-4 h-4" />
              Filtres avancés
              {activeFiltersCount > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 rounded-full p-0 flex items-center justify-center">
                  {activeFiltersCount}
                </Badge>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[400px] p-0" align="start">
            <div className="p-4 border-b">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold flex items-center gap-2">
                  <Filter className="w-4 h-4" />
                  Filtres avancés
                </h4>
                <Button variant="ghost" size="sm" onClick={resetFilters} className="h-8 px-2 text-xs">
                  <RotateCcw className="w-3 h-3 mr-1" />
                  Réinitialiser
                </Button>
              </div>
            </div>

            <div className="p-4 space-y-4 max-h-[400px] overflow-auto">
              {/* Categories */}
              {entityType === "agents" && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Tag className="w-4 h-4" />
                    Catégories
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => (
                      <Badge
                        key={cat.value}
                        variant={filters.categories.includes(cat.value) ? "default" : "outline"}
                        className="cursor-pointer hover:bg-primary/80 transition-colors"
                        onClick={() => toggleCategory(cat.value)}
                      >
                        {filters.categories.includes(cat.value) && <Check className="w-3 h-3 mr-1" />}
                        {cat.label}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <Separator />

              {/* Usage Type */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Type d'usage</Label>
                <div className="flex flex-wrap gap-2">
                  {USAGE_TYPES.map((type) => {
                    const Icon = type.icon;
                    return (
                      <Badge
                        key={type.value}
                        variant="outline"
                        className={cn(
                          "cursor-pointer transition-colors",
                          filters.usageTypes.includes(type.value)
                            ? type.color
                            : "hover:bg-muted"
                        )}
                        onClick={() => toggleUsageType(type.value)}
                      >
                        {filters.usageTypes.includes(type.value) && <Check className="w-3 h-3 mr-1" />}
                        <Icon className="w-3 h-3 mr-1" />
                        {type.label}
                      </Badge>
                    );
                  })}
                </div>
              </div>

              <Separator />

              {/* Status */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Statut</Label>
                <div className="flex gap-2">
                  {STATUSES.map((status) => (
                    <Badge
                      key={status.value}
                      variant={filters.statuses.includes(status.value) ? "default" : "outline"}
                      className="cursor-pointer hover:bg-primary/80 transition-colors"
                      onClick={() => toggleStatus(status.value)}
                    >
                      {filters.statuses.includes(status.value) && <Check className="w-3 h-3 mr-1" />}
                      {status.label}
                    </Badge>
                  ))}
                </div>
              </div>

              <Separator />

              {/* Date Range */}
              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4" />
                  Date de création
                </Label>
                <div className="grid grid-cols-2 gap-2">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="justify-start text-left font-normal h-9 text-sm">
                        {filters.dateFrom ? format(filters.dateFrom, "dd/MM/yyyy", { locale: fr }) : "Du..."}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={filters.dateFrom}
                        onSelect={(date) => onFiltersChange({ ...filters, dateFrom: date })}
                        locale={fr}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="justify-start text-left font-normal h-9 text-sm">
                        {filters.dateTo ? format(filters.dateTo, "dd/MM/yyyy", { locale: fr }) : "Au..."}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={filters.dateTo}
                        onSelect={(date) => onFiltersChange({ ...filters, dateTo: date })}
                        locale={fr}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {showTemplateFilter && entityType === "agents" && (
                <>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">Templates uniquement</Label>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={filters.isTemplate === true}
                        onCheckedChange={(checked) =>
                          onFiltersChange({ ...filters, isTemplate: checked ? true : null })
                        }
                      />
                    </div>
                  </div>
                </>
              )}

              {showClientFilter && entityType === "crews" && (
                <>
                  <Separator />
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Attribution client</Label>
                    <Select
                      value={filters.hasClient === null ? "all" : filters.hasClient ? "yes" : "no"}
                      onValueChange={(value) =>
                        onFiltersChange({
                          ...filters,
                          hasClient: value === "all" ? null : value === "yes",
                        })
                      }
                    >
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tous</SelectItem>
                        <SelectItem value="yes">Avec client</SelectItem>
                        <SelectItem value="no">Sans client</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
            </div>

            <div className="p-3 border-t bg-muted/50">
              <Button className="w-full" onClick={() => setIsOpen(false)}>
                Appliquer les filtres
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        {activeFiltersCount > 0 && (
          <Button variant="ghost" size="sm" onClick={resetFilters} className="text-muted-foreground">
            Effacer tout
          </Button>
        )}
      </div>

      {/* Active filter tags */}
      {activeFiltersCount > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {filters.categories.map((cat) => (
            <Badge key={cat} variant="secondary" className="gap-1 pr-1">
              {categories.find((c) => c.value === cat)?.label || cat}
              <Button
                variant="ghost"
                size="icon"
                className="h-4 w-4 p-0 hover:bg-transparent"
                onClick={() => removeFilter("category", cat)}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          ))}
          {filters.usageTypes.map((type) => {
            const config = USAGE_TYPES.find((t) => t.value === type);
            const Icon = config?.icon || Building2;
            return (
              <Badge key={type} variant="secondary" className="gap-1 pr-1">
                <Icon className="w-3 h-3" />
                {config?.label || type}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-4 w-4 p-0 hover:bg-transparent"
                  onClick={() => removeFilter("usageType", type)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </Badge>
            );
          })}
          {filters.statuses.map((status) => (
            <Badge key={status} variant="secondary" className="gap-1 pr-1">
              {status === "actif" ? "Actif" : "Inactif"}
              <Button
                variant="ghost"
                size="icon"
                className="h-4 w-4 p-0 hover:bg-transparent"
                onClick={() => removeFilter("status", status)}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          ))}
          {filters.isTemplate !== null && (
            <Badge variant="secondary" className="gap-1 pr-1">
              Templates
              <Button
                variant="ghost"
                size="icon"
                className="h-4 w-4 p-0 hover:bg-transparent"
                onClick={() => removeFilter("isTemplate")}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}
          {filters.dateFrom && (
            <Badge variant="secondary" className="gap-1 pr-1">
              Depuis {format(filters.dateFrom, "dd/MM/yy", { locale: fr })}
              <Button
                variant="ghost"
                size="icon"
                className="h-4 w-4 p-0 hover:bg-transparent"
                onClick={() => removeFilter("dateFrom")}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}
          {filters.dateTo && (
            <Badge variant="secondary" className="gap-1 pr-1">
              Jusqu'au {format(filters.dateTo, "dd/MM/yy", { locale: fr })}
              <Button
                variant="ghost"
                size="icon"
                className="h-4 w-4 p-0 hover:bg-transparent"
                onClick={() => removeFilter("dateTo")}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}
          {filters.hasClient !== null && (
            <Badge variant="secondary" className="gap-1 pr-1">
              {filters.hasClient ? "Avec client" : "Sans client"}
              <Button
                variant="ghost"
                size="icon"
                className="h-4 w-4 p-0 hover:bg-transparent"
                onClick={() => removeFilter("hasClient")}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}
