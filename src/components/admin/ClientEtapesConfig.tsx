import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, CheckCircle2, Settings2 } from "lucide-react";

interface Etape {
  id: string;
  code: string;
  libelle: string;
  description: string | null;
  ordre: number;
}

interface EtapeClient {
  id: string;
  client_id: string;
  etape_id: string;
  active: boolean;
}

interface ClientEtapesConfigProps {
  clientId: string;
}

export function ClientEtapesConfig({ clientId }: ClientEtapesConfigProps) {
  const queryClient = useQueryClient();
  const [localConfig, setLocalConfig] = useState<Record<string, boolean>>({});
  const [hasChanges, setHasChanges] = useState(false);

  // Fetch all etapes
  const { data: etapes = [], isLoading: isLoadingEtapes } = useQuery({
    queryKey: ["etapes-accompagnement"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("etapes_accompagnement")
        .select("*")
        .order("ordre", { ascending: true });

      if (error) throw error;
      return data as Etape[];
    },
  });

  // Fetch client's etapes configuration
  const { data: etapesClient = [], isLoading: isLoadingConfig } = useQuery({
    queryKey: ["etapes-client", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("etapes_client")
        .select("*")
        .eq("client_id", clientId);

      if (error) throw error;
      return data as EtapeClient[];
    },
    enabled: !!clientId,
  });

  // Initialize local config when data loads
  useEffect(() => {
    if (etapes.length > 0) {
      const config: Record<string, boolean> = {};
      etapes.forEach((etape) => {
        const etapeClient = etapesClient.find((ec) => ec.etape_id === etape.id);
        // Default to true if no configuration exists
        config[etape.id] = etapeClient ? etapeClient.active : true;
      });
      setLocalConfig(config);
      setHasChanges(false);
    }
  }, [etapes, etapesClient]);

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      const updates = etapes.map(async (etape) => {
        const existingConfig = etapesClient.find((ec) => ec.etape_id === etape.id);
        const isActive = localConfig[etape.id] ?? true;

        if (existingConfig) {
          // Update existing
          const { error } = await supabase
            .from("etapes_client")
            .update({ active: isActive })
            .eq("id", existingConfig.id);
          if (error) throw error;
        } else {
          // Insert new
          const { error } = await supabase.from("etapes_client").insert({
            client_id: clientId,
            etape_id: etape.id,
            active: isActive,
          });
          if (error) throw error;
        }
      });

      await Promise.all(updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["etapes-client", clientId] });
      toast.success("Configuration des étapes enregistrée");
      setHasChanges(false);
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de la sauvegarde");
    },
  });

  const handleToggle = (etapeId: string, checked: boolean) => {
    setLocalConfig((prev) => ({
      ...prev,
      [etapeId]: checked,
    }));
    setHasChanges(true);
  };

  const selectAll = () => {
    const newConfig: Record<string, boolean> = {};
    etapes.forEach((etape) => {
      newConfig[etape.id] = true;
    });
    setLocalConfig(newConfig);
    setHasChanges(true);
  };

  const deselectAll = () => {
    const newConfig: Record<string, boolean> = {};
    etapes.forEach((etape) => {
      newConfig[etape.id] = false;
    });
    setLocalConfig(newConfig);
    setHasChanges(true);
  };

  const activeCount = Object.values(localConfig).filter(Boolean).length;

  if (isLoadingEtapes || isLoadingConfig) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings2 className="w-5 h-5 text-primary" />
          Configuration de l'accompagnement
        </CardTitle>
        <CardDescription>
          Sélectionnez les étapes incluses dans l'offre d'accompagnement de ce client.
          {activeCount < etapes.length && (
            <span className="ml-2 text-amber-600 font-medium">
              ({activeCount}/{etapes.length} étapes actives)
            </span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Bulk actions */}
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={selectAll}>
            Tout sélectionner
          </Button>
          <Button variant="outline" size="sm" onClick={deselectAll}>
            Tout désélectionner
          </Button>
        </div>

        {/* Etapes list */}
        <div className="space-y-3">
          {etapes.map((etape) => {
            const isActive = localConfig[etape.id] ?? true;
            return (
              <div
                key={etape.id}
                className={`flex items-start gap-4 p-4 rounded-lg border transition-colors ${
                  isActive
                    ? "bg-background border-border"
                    : "bg-muted/30 border-muted opacity-60"
                }`}
              >
                <Switch
                  id={`etape-${etape.id}`}
                  checked={isActive}
                  onCheckedChange={(checked) => handleToggle(etape.id, checked)}
                />
                <div className="flex-1 min-w-0">
                  <Label
                    htmlFor={`etape-${etape.id}`}
                    className="font-medium cursor-pointer flex items-center gap-2"
                  >
                    <span className="text-muted-foreground">{etape.ordre}.</span>
                    {etape.libelle}
                    {isActive && (
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                    )}
                  </Label>
                  {etape.description && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {etape.description}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Save button */}
        <div className="flex justify-end pt-4 border-t">
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={!hasChanges || saveMutation.isPending}
          >
            {saveMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <CheckCircle2 className="w-4 h-4 mr-2" />
            )}
            Enregistrer la configuration
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
