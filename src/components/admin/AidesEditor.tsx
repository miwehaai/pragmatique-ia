import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Gift, AlertCircle, Info, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";

export interface AideItem {
  id: string;
  aideId: string;
  aideNom?: string;
  montant: number;
  verseeA: "client" | "prestataire";
  etapeIds?: string[]; // Multiple phases now
  etapeLabels?: string[]; // Labels for display
  typeBeneficiaire?: "client" | "prestataire" | "les_deux";
}

interface AideSubvention {
  id: string;
  nom: string;
  code: string;
  organisme: string;
  type_beneficiaire: "client" | "prestataire" | "les_deux";
  montant_fixe: number | null;
  pourcentage_max: number | null;
  plafond: number | null;
  conditions_eligibilite: string | null;
}

interface EtapeAccompagnement {
  id: string;
  libelle: string;
  code?: string;
  description?: string | null;
}

interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  etapeId?: string;
}

interface AidesEditorProps {
  items: AideItem[];
  onChange: (items: AideItem[]) => void;
  totalHT: number;
  etapes?: EtapeAccompagnement[];
  lineItems?: LineItem[]; // Line items to calculate phase-specific totals
  readOnly?: boolean;
}

// Mapping keywords in aid names to phase codes
const AIDE_PHASE_MAPPING: Record<string, string[]> = {
  diagnostic: ["diagnostic"],
  formation: ["formation"],
  "data ia": ["diagnostic", "conception"],
  innovation: ["conception", "developpement"],
  développement: ["developpement"],
  deploiement: ["deploiement"],
  mise_en_production: ["deploiement"],
};

export function AidesEditor({
  items,
  onChange,
  totalHT,
  etapes = [],
  lineItems = [],
  readOnly = false,
}: AidesEditorProps) {
  const [selectedAideId, setSelectedAideId] = useState<string>("");

  const { data: aides = [] } = useQuery({
    queryKey: ["aides-subventions-active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("aides_subventions" as any)
        .select("*")
        .eq("actif", true)
        .order("nom");
      if (error) throw error;
      return (data as unknown) as AideSubvention[];
    },
  });

  // Calculate total HT per phase from line items
  const totalHTByPhase = useMemo(() => {
    const totals: Record<string, number> = {};
    lineItems.forEach((item) => {
      const phaseId = item.etapeId || "sans-phase";
      const itemTotal = item.quantity * item.unitPrice;
      totals[phaseId] = (totals[phaseId] || 0) + itemTotal;
    });
    return totals;
  }, [lineItems]);

  // Auto-detect phases based on aide name
  const detectPhasesForAide = (aide: AideSubvention): string[] => {
    const aideLower = aide.nom.toLowerCase();
    const matchedPhaseCodes: string[] = [];

    Object.entries(AIDE_PHASE_MAPPING).forEach(([keyword, phaseCodes]) => {
      if (aideLower.includes(keyword)) {
        matchedPhaseCodes.push(...phaseCodes);
      }
    });

    // Find matching etapes by code
    const matchedEtapeIds = etapes
      .filter((e) => e.code && matchedPhaseCodes.includes(e.code))
      .map((e) => e.id);

    return matchedEtapeIds;
  };

  // Calculate amount for an aide based on selected phases
  const calculateAideAmount = (aide: AideSubvention, phaseIds: string[]): number => {
    if (aide.montant_fixe) {
      return aide.montant_fixe;
    }

    if (!aide.pourcentage_max) return 0;

    // Calculate the base amount from selected phases
    let baseAmount = 0;
    if (phaseIds.length === 0) {
      // No phases selected, use total HT
      baseAmount = totalHT;
    } else {
      // Sum HT of selected phases
      phaseIds.forEach((phaseId) => {
        baseAmount += totalHTByPhase[phaseId] || 0;
      });
    }

    let calculatedAmount = (baseAmount * aide.pourcentage_max) / 100;

    // Apply ceiling if exists
    if (aide.plafond && calculatedAmount > aide.plafond) {
      calculatedAmount = aide.plafond;
    }

    return Math.round(calculatedAmount * 100) / 100;
  };

  const generateId = () => `aide-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const addAide = () => {
    if (!selectedAideId) return;
    const aide = aides.find((a) => a.id === selectedAideId);
    if (!aide) return;

    // Auto-detect phases
    const autoPhaseIds = detectPhasesForAide(aide);
    const phaseLabels = autoPhaseIds
      .map((id) => etapes.find((e) => e.id === id)?.libelle)
      .filter(Boolean) as string[];

    // Calculate amount based on detected phases
    const suggestedAmount = calculateAideAmount(aide, autoPhaseIds);

    // Default verseeA based on aide type from catalogue
    let defaultVerseeA: "client" | "prestataire" = "client";
    if (aide.type_beneficiaire === "prestataire") {
      defaultVerseeA = "prestataire";
    } else if (aide.type_beneficiaire === "client") {
      defaultVerseeA = "client";
    }

    onChange([
      ...items,
      {
        id: generateId(),
        aideId: aide.id,
        aideNom: aide.nom,
        montant: suggestedAmount,
        verseeA: defaultVerseeA,
        etapeIds: autoPhaseIds,
        etapeLabels: phaseLabels,
        typeBeneficiaire: aide.type_beneficiaire,
      },
    ]);
    setSelectedAideId("");
  };

  // Update phases for an item and recalculate amount
  const updateItemPhases = (id: string, phaseIds: string[]) => {
    onChange(
      items.map((item) => {
        if (item.id === id) {
          const aide = aides.find((a) => a.id === item.aideId);
          const phaseLabels = phaseIds
            .map((pid) => etapes.find((e) => e.id === pid)?.libelle)
            .filter(Boolean) as string[];
          
          // Recalculate amount based on new phases
          const newAmount = aide ? calculateAideAmount(aide, phaseIds) : item.montant;

          return {
            ...item,
            etapeIds: phaseIds,
            etapeLabels: phaseLabels,
            montant: newAmount,
          };
        }
        return item;
      })
    );
  };

  const togglePhase = (itemId: string, phaseId: string) => {
    const item = items.find((i) => i.id === itemId);
    if (!item) return;

    const currentPhases = item.etapeIds || [];
    const newPhases = currentPhases.includes(phaseId)
      ? currentPhases.filter((id) => id !== phaseId)
      : [...currentPhases, phaseId];

    updateItemPhases(itemId, newPhases);
  };

  const updateItem = (id: string, updates: Partial<AideItem>) => {
    onChange(
      items.map((item) => {
        if (item.id === id) {
          return { ...item, ...updates };
        }
        return item;
      })
    );
  };

  const removeItem = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  // Recalculate all amounts when totalHT or line items change
  useEffect(() => {
    if (items.length > 0 && !readOnly) {
      const updatedItems = items.map((item) => {
        const aide = aides.find((a) => a.id === item.aideId);
        if (!aide) return item;
        
        const newAmount = calculateAideAmount(aide, item.etapeIds || []);
        return { ...item, montant: newAmount };
      });

      // Only update if amounts actually changed
      const hasChanges = updatedItems.some(
        (updated, idx) => updated.montant !== items[idx].montant
      );
      if (hasChanges) {
        onChange(updatedItems);
      }
    }
  }, [totalHT, totalHTByPhase, aides]);

  const formatPrice = (value: number) => {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "EUR",
    }).format(value);
  };

  // Calculate totals
  const totalAidesClient = items
    .filter((a) => a.verseeA === "client")
    .reduce((sum, a) => sum + a.montant, 0);

  const totalAidesPrestataire = items
    .filter((a) => a.verseeA === "prestataire")
    .reduce((sum, a) => sum + a.montant, 0);

  const totalAides = totalAidesClient + totalAidesPrestataire;

  return (
    <Card className="border-emerald-200 dark:border-emerald-800">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Gift className="h-5 w-5 text-emerald-600" />
          Aides & Subventions
          <Tooltip>
            <TooltipTrigger>
              <Info className="h-4 w-4 text-muted-foreground" />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <p>Les aides versées au client sont déduites du montant qu'il paie.</p>
              <p className="mt-1">Les aides versées au prestataire sont exclues de la facturation client.</p>
              <p className="mt-1 font-medium">Les phases sont auto-détectées et le montant est calculé sur le HT des phases sélectionnées.</p>
            </TooltipContent>
          </Tooltip>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add aide */}
        {!readOnly && aides.length > 0 && (
          <div className="flex gap-2">
            <Select value={selectedAideId} onValueChange={setSelectedAideId}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Sélectionner une aide..." />
              </SelectTrigger>
              <SelectContent>
                {aides.map((aide) => (
                  <SelectItem key={aide.id} value={aide.id}>
                    <div className="flex items-center gap-2">
                      <span>{aide.nom}</span>
                      <Badge variant="outline" className="text-xs">
                        {aide.organisme}
                      </Badge>
                      {aide.pourcentage_max && (
                        <Badge variant="secondary" className="text-xs">
                          {aide.pourcentage_max}%
                        </Badge>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="button" onClick={addAide} disabled={!selectedAideId}>
              <Plus className="w-4 h-4" />
            </Button>
          </div>
        )}

        {/* Aides list */}
        {items.length > 0 ? (
          <div className="space-y-3">
            {items.map((item) => {
              const aide = aides.find((a) => a.id === item.aideId);
              const typeBeneficiaire = item.typeBeneficiaire || aide?.type_beneficiaire;
              const canChangeBeneficiaire = typeBeneficiaire === "les_deux";
              const selectedPhases = item.etapeIds || [];

              return (
                <div
                  key={item.id}
                  className="p-3 rounded-lg border bg-background space-y-2"
                >
                  {/* Header row */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{item.aideNom || aide?.nom}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        {aide?.organisme && (
                          <span className="text-xs text-muted-foreground">{aide.organisme}</span>
                        )}
                        {aide?.pourcentage_max && (
                          <Badge variant="outline" className="text-xs">
                            {aide.pourcentage_max}% max
                            {aide.plafond && ` (plafond ${formatPrice(aide.plafond)})`}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {readOnly ? (
                      <>
                        <Badge variant={item.verseeA === "prestataire" ? "default" : "secondary"}>
                          {item.verseeA === "prestataire" ? "Nous" : "Client"}
                        </Badge>
                        <span className="font-medium text-emerald-600">{formatPrice(item.montant)}</span>
                      </>
                    ) : (
                      <>
                        {/* Beneficiaire selector */}
                        {canChangeBeneficiaire ? (
                          <Select
                            value={item.verseeA}
                            onValueChange={(v) => updateItem(item.id, { verseeA: v as "client" | "prestataire" })}
                          >
                            <SelectTrigger className="w-28">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="client">Au client</SelectItem>
                              <SelectItem value="prestataire">À nous</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <Badge variant={item.verseeA === "prestataire" ? "default" : "secondary"} className="h-9 px-3">
                            {item.verseeA === "prestataire" ? "À nous" : "Au client"}
                          </Badge>
                        )}

                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            value={item.montant}
                            onChange={(e) => updateItem(item.id, { montant: parseFloat(e.target.value) || 0 })}
                            className="w-24 text-right"
                            min={0}
                            step={0.01}
                          />
                          <span className="text-muted-foreground">€</span>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeItem(item.id)}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                  </div>

                  {/* Phases row */}
                  {!readOnly && etapes.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap pt-1 border-t">
                      <span className="text-xs text-muted-foreground">Phases:</span>
                      
                      {/* Selected phases as badges */}
                      {selectedPhases.map((phaseId) => {
                        const phase = etapes.find((e) => e.id === phaseId);
                        return (
                          <Badge
                            key={phaseId}
                            variant="secondary"
                            className="text-xs flex items-center gap-1"
                          >
                            {phase?.libelle}
                            <X
                              className="w-3 h-3 cursor-pointer hover:text-destructive"
                              onClick={() => togglePhase(item.id, phaseId)}
                            />
                          </Badge>
                        );
                      })}

                      {/* Add phase popover */}
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-6 text-xs px-2"
                          >
                            <Plus className="w-3 h-3 mr-1" />
                            Ajouter
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-56 p-2" align="start">
                          <div className="space-y-1">
                            {etapes.map((phase) => {
                              const isSelected = selectedPhases.includes(phase.id);
                              const phaseTotal = totalHTByPhase[phase.id] || 0;
                              return (
                                <div
                                  key={phase.id}
                                  className="flex items-center gap-2 p-1.5 rounded hover:bg-muted cursor-pointer"
                                  onClick={() => togglePhase(item.id, phase.id)}
                                >
                                  <Checkbox checked={isSelected} />
                                  <div className="flex-1">
                                    <div className="text-sm">{phase.libelle}</div>
                                    <div className="text-xs text-muted-foreground">
                                      {formatPrice(phaseTotal)} HT
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </PopoverContent>
                      </Popover>

                      {selectedPhases.length === 0 && (
                        <span className="text-xs text-muted-foreground italic">
                          (calcul sur total global: {formatPrice(totalHT)} HT)
                        </span>
                      )}
                    </div>
                  )}

                  {/* Read-only phase display */}
                  {readOnly && (item.etapeLabels?.length ?? 0) > 0 && (
                    <div className="flex items-center gap-2 flex-wrap pt-1 border-t">
                      <span className="text-xs text-muted-foreground">Phases:</span>
                      {item.etapeLabels?.map((label, idx) => (
                        <Badge key={idx} variant="secondary" className="text-xs">
                          {label}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-4 text-muted-foreground text-sm">
            Aucune aide ajoutée
          </div>
        )}

        {/* Summary */}
        {items.length > 0 && (
          <div className="pt-3 border-t space-y-2">
            {totalAidesClient > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Aides versées au client</span>
                <span className="text-emerald-600 font-medium">- {formatPrice(totalAidesClient)}</span>
              </div>
            )}
            {totalAidesPrestataire > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Aides versées au prestataire</span>
                <span className="text-blue-600 font-medium">{formatPrice(totalAidesPrestataire)}</span>
              </div>
            )}
            <div className="flex justify-between font-medium">
              <span>Total aides</span>
              <span className="text-emerald-600">{formatPrice(totalAides)}</span>
            </div>

            {totalAidesPrestataire > 0 && (
              <div className="flex items-start gap-2 p-2 bg-blue-50 dark:bg-blue-950/30 rounded text-xs text-blue-700 dark:text-blue-300">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>
                  {formatPrice(totalAidesPrestataire)} sera exclu de la facturation client
                  (aide versée directement au prestataire)
                </span>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
