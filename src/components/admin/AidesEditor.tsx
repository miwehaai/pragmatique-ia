import { useState } from "react";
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
import { Plus, Trash2, Gift, AlertCircle, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export interface AideItem {
  id: string;
  aideId: string;
  aideNom?: string;
  montant: number;
  verseeA: "client" | "prestataire";
  etapeId?: string;
  etapeLibelle?: string;
  typeBeneficiaire?: "client" | "prestataire" | "les_deux"; // From catalogue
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
  description?: string | null;
}

interface AidesEditorProps {
  items: AideItem[];
  onChange: (items: AideItem[]) => void;
  totalHT: number;
  etapes?: EtapeAccompagnement[];
  readOnly?: boolean;
}

export function AidesEditor({
  items,
  onChange,
  totalHT,
  etapes = [],
  readOnly = false,
}: AidesEditorProps) {
  const [selectedAideId, setSelectedAideId] = useState<string>("");
  const [selectedEtapeId, setSelectedEtapeId] = useState<string>("");

  const { data: aides = [] } = useQuery({
    queryKey: ["aides-subventions-active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("aides_subventions")
        .select("*")
        .eq("actif", true)
        .order("nom");
      if (error) throw error;
      return data as AideSubvention[];
    },
  });

  const generateId = () => `aide-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const addAide = () => {
    if (!selectedAideId) return;
    const aide = aides.find((a) => a.id === selectedAideId);
    if (!aide) return;

    // Calculate suggested amount
    let suggestedAmount = 0;
    if (aide.montant_fixe) {
      suggestedAmount = aide.montant_fixe;
    } else if (aide.pourcentage_max) {
      suggestedAmount = (totalHT * aide.pourcentage_max) / 100;
      if (aide.plafond && suggestedAmount > aide.plafond) {
        suggestedAmount = aide.plafond;
      }
    }

    // Default verseeA based on aide type from catalogue
    let defaultVerseeA: "client" | "prestataire" = "client";
    if (aide.type_beneficiaire === "prestataire") {
      defaultVerseeA = "prestataire";
    } else if (aide.type_beneficiaire === "client") {
      defaultVerseeA = "client";
    }
    // For "les_deux", default to client but allow user to change

    // Find etape for label
    const etape = etapes.find((e) => e.id === selectedEtapeId);

    onChange([
      ...items,
      {
        id: generateId(),
        aideId: aide.id,
        aideNom: aide.nom,
        montant: suggestedAmount,
        verseeA: defaultVerseeA,
        etapeId: selectedEtapeId || undefined,
        etapeLibelle: etape?.libelle,
        typeBeneficiaire: aide.type_beneficiaire, // Store for UI logic
      },
    ]);
    setSelectedAideId("");
    setSelectedEtapeId("");
  };

  const updateItem = (id: string, updates: Partial<AideItem>) => {
    onChange(items.map((item) => {
      if (item.id === id) {
        const updated = { ...item, ...updates };
        // Update etapeLibelle if etapeId changed
        if (updates.etapeId !== undefined) {
          const etape = etapes.find((e) => e.id === updates.etapeId);
          updated.etapeLibelle = etape?.libelle;
        }
        return updated;
      }
      return item;
    }));
  };

  const removeItem = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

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

  // Available aides (can add same aide to different phases)
  const availableAides = aides;

  // Group aides by etape for display
  const aidesByEtape = items.reduce((acc, item) => {
    const key = item.etapeId || "sans-phase";
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(item);
    return acc;
  }, {} as Record<string, AideItem[]>);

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
              <p className="mt-1 font-medium">Associez chaque aide à une phase pour l'afficher sous la phase concernée dans le devis.</p>
            </TooltipContent>
          </Tooltip>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add aide */}
        {!readOnly && availableAides.length > 0 && (
          <div className="space-y-2">
            <div className="flex gap-2">
              <Select value={selectedAideId} onValueChange={setSelectedAideId}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Sélectionner une aide..." />
                </SelectTrigger>
                <SelectContent>
                  {availableAides.map((aide) => (
                    <SelectItem key={aide.id} value={aide.id}>
                      <div className="flex items-center gap-2">
                        <span>{aide.nom}</span>
                        <Badge variant="outline" className="text-xs">
                          {aide.organisme}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {selectedAideId && etapes.length > 0 && (
              <div className="flex gap-2">
                <Select value={selectedEtapeId || "none"} onValueChange={(v) => setSelectedEtapeId(v === "none" ? "" : v)}>
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Associer à une phase (optionnel)..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucune phase (section séparée)</SelectItem>
                    {etapes.map((etape) => (
                      <SelectItem key={etape.id} value={etape.id}>
                        {etape.libelle}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button type="button" onClick={addAide}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            )}
            
            {selectedAideId && etapes.length === 0 && (
              <Button type="button" onClick={addAide} className="w-full">
                <Plus className="w-4 h-4 mr-2" />
                Ajouter l'aide
              </Button>
            )}
          </div>
        )}

        {/* Aides list grouped by phase */}
        {items.length > 0 ? (
          <div className="space-y-4">
            {Object.entries(aidesByEtape).map(([etapeId, etapeAides]) => {
              const etape = etapes.find((e) => e.id === etapeId);
              const isGlobal = etapeId === "sans-phase";
              
              return (
                <div key={etapeId} className="space-y-2">
                  {/* Phase header if grouped */}
                  {!isGlobal && (
                    <div className="flex items-center gap-2 px-2 py-1 bg-primary/5 rounded">
                      <span className="text-xs font-medium text-primary">
                        Phase: {etape?.libelle || etapeAides[0]?.etapeLibelle || "Phase inconnue"}
                      </span>
                    </div>
                  )}
                  {isGlobal && items.some(i => i.etapeId) && (
                    <div className="flex items-center gap-2 px-2 py-1 bg-muted rounded">
                      <span className="text-xs font-medium text-muted-foreground">
                        Aides générales (section séparée)
                      </span>
                    </div>
                  )}
                  
                  {etapeAides.map((item) => {
                    const aide = aides.find((a) => a.id === item.aideId);
                    const typeBeneficiaire = item.typeBeneficiaire || aide?.type_beneficiaire;
                    const canChangeBeneficiaire = typeBeneficiaire === "les_deux";
                    
                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 p-3 rounded-lg border bg-background"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">{item.aideNom || aide?.nom}</div>
                          <div className="flex items-center gap-2 mt-0.5">
                            {aide?.organisme && (
                              <span className="text-xs text-muted-foreground">{aide.organisme}</span>
                            )}
                            {!canChangeBeneficiaire && (
                              <Badge variant="outline" className="text-xs">
                                {typeBeneficiaire === "prestataire" ? "Toujours à nous" : "Toujours au client"}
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
                            {/* Phase selector */}
                            {etapes.length > 0 && (
                              <Select
                                value={item.etapeId || "none"}
                                onValueChange={(v) => updateItem(item.id, { etapeId: v === "none" ? undefined : v })}
                              >
                                <SelectTrigger className="w-36 text-xs">
                                  <SelectValue placeholder="Phase..." />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">Aucune</SelectItem>
                                  {etapes.map((etape) => (
                                    <SelectItem key={etape.id} value={etape.id}>
                                      {etape.libelle.length > 20 
                                        ? `${etape.libelle.substring(0, 20)}...` 
                                        : etape.libelle}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                            
                            {/* Beneficiaire selector - only editable if type_beneficiaire is "les_deux" */}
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
                    );
                  })}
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
