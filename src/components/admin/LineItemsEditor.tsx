import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Trash2, GripVertical } from "lucide-react";

export interface LineItem {
  id: string;
  etapeId?: string;
  etapeLibelle?: string;
  description: string;
  quantity: number;
  unit: "jour" | "heure" | "forfait" | "mois" | "unite";
  unitPrice: number;
  selected: boolean;
}

interface EtapeAccompagnement {
  id: string;
  libelle: string;
  description: string | null;
}

interface LineItemsEditorProps {
  items: LineItem[];
  onChange: (items: LineItem[]) => void;
  etapesClient?: EtapeAccompagnement[];
  readOnly?: boolean;
}

const unitLabels: Record<string, string> = {
  jour: "jour(s)",
  heure: "heure(s)",
  forfait: "forfait",
  mois: "mois",
  unite: "unité(s)",
};

export function LineItemsEditor({
  items,
  onChange,
  etapesClient = [],
  readOnly = false,
}: LineItemsEditorProps) {
  const generateId = () => `line-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const addCustomLine = () => {
    onChange([
      ...items,
      {
        id: generateId(),
        description: "",
        quantity: 1,
        unit: "forfait",
        unitPrice: 0,
        selected: true,
      },
    ]);
  };

  const updateItem = (id: string, updates: Partial<LineItem>) => {
    onChange(items.map((item) => (item.id === id ? { ...item, ...updates } : item)));
  };

  const removeItem = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const toggleSelection = (id: string) => {
    onChange(
      items.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item
      )
    );
  };

  const calculateTotal = () => {
    return items
      .filter((item) => item.selected)
      .reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  };

  const formatPrice = (value: number) => {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "EUR",
    }).format(value);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label className="text-base font-semibold">Prestations</Label>
        {!readOnly && (
          <Button type="button" variant="outline" size="sm" onClick={addCustomLine}>
            <Plus className="w-4 h-4 mr-2" />
            Ajouter une ligne
          </Button>
        )}
      </div>

      {/* Header */}
      <div className="grid grid-cols-12 gap-2 px-2 text-xs font-medium text-muted-foreground">
        <div className="col-span-1"></div>
        <div className="col-span-4">Description</div>
        <div className="col-span-2 text-center">Quantité</div>
        <div className="col-span-2 text-right">Prix unitaire HT</div>
        <div className="col-span-2 text-right">Total HT</div>
        <div className="col-span-1"></div>
      </div>

      {/* Items */}
      <div className="space-y-2">
        {items.map((item, index) => (
          <div
            key={item.id}
            className={`grid grid-cols-12 gap-2 items-center p-2 rounded-lg border ${
              item.selected ? "bg-background" : "bg-muted/50 opacity-60"
            }`}
          >
            {/* Checkbox */}
            <div className="col-span-1 flex items-center gap-1">
              {!readOnly && (
                <>
                  <GripVertical className="w-4 h-4 text-muted-foreground cursor-move" />
                  <Checkbox
                    checked={item.selected}
                    onCheckedChange={() => toggleSelection(item.id)}
                  />
                </>
              )}
            </div>

            {/* Description */}
            <div className="col-span-4">
              {item.etapeLibelle && (
                <div className="text-xs text-primary font-medium mb-1">
                  {item.etapeLibelle}
                </div>
              )}
              {readOnly ? (
                <p className="text-sm">{item.description}</p>
              ) : (
                <Input
                  value={item.description}
                  onChange={(e) => updateItem(item.id, { description: e.target.value })}
                  placeholder="Description de la prestation"
                  className="text-sm"
                  disabled={!item.selected}
                />
              )}
            </div>

            {/* Quantity + Unit */}
            <div className="col-span-2 flex items-center gap-1">
              {readOnly ? (
                <span className="text-sm">
                  {item.quantity} {unitLabels[item.unit]}
                </span>
              ) : (
                <>
                  <Input
                    type="number"
                    value={item.quantity}
                    onChange={(e) =>
                      updateItem(item.id, { quantity: parseFloat(e.target.value) || 0 })
                    }
                    className="w-16 text-sm text-center"
                    min={0}
                    step={0.5}
                    disabled={!item.selected}
                  />
                  <Select
                    value={item.unit}
                    onValueChange={(value: LineItem["unit"]) =>
                      updateItem(item.id, { unit: value })
                    }
                    disabled={!item.selected}
                  >
                    <SelectTrigger className="w-24 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(unitLabels).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              )}
            </div>

            {/* Unit Price */}
            <div className="col-span-2 text-right">
              {readOnly ? (
                <span className="text-sm">{formatPrice(item.unitPrice)}</span>
              ) : (
                <div className="flex items-center justify-end gap-1">
                  <Input
                    type="number"
                    value={item.unitPrice}
                    onChange={(e) =>
                      updateItem(item.id, { unitPrice: parseFloat(e.target.value) || 0 })
                    }
                    className="w-24 text-sm text-right"
                    min={0}
                    step={0.01}
                    disabled={!item.selected}
                  />
                  <span className="text-xs text-muted-foreground">€</span>
                </div>
              )}
            </div>

            {/* Line Total */}
            <div className="col-span-2 text-right font-medium">
              {item.selected ? formatPrice(item.quantity * item.unitPrice) : "-"}
            </div>

            {/* Actions */}
            <div className="col-span-1 flex justify-end">
              {!readOnly && !item.etapeId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeItem(item.id)}
                  className="h-8 w-8 text-destructive hover:text-destructive"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
        ))}

        {items.length === 0 && (
          <div className="text-center py-8 text-muted-foreground border rounded-lg">
            Aucune prestation. Cliquez sur "Ajouter une ligne" pour commencer.
          </div>
        )}
      </div>

      {/* Total */}
      {items.length > 0 && (
        <div className="flex justify-end pt-4 border-t">
          <div className="text-right">
            <div className="text-sm text-muted-foreground">Sous-total HT</div>
            <div className="text-xl font-bold text-primary">{formatPrice(calculateTotal())}</div>
          </div>
        </div>
      )}
    </div>
  );
}
