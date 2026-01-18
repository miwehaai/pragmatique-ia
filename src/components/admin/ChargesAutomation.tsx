import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  RefreshCw,
  Cloud,
  Server,
  CheckCircle,
  AlertCircle,
  Loader2,
  Zap,
  Clock,
  Mic,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface AutoSource {
  id: string;
  source_type: string;
  source_id: string;
  charge_id: string | null;
  last_sync_at: string | null;
  last_amount: number | null;
  sync_enabled: boolean;
  config: Record<string, any>;
  created_at: string;
}

interface AutoCharge {
  id: string;
  libelle: string;
  montant: number;
  external_source: string;
  external_id: string;
  auto_sync: boolean;
  updated_at: string;
}

const lovablePlans = [
  { value: "free", label: "Free", amount: 0 },
  { value: "starter", label: "Starter", amount: 20 },
  { value: "launch", label: "Launch", amount: 50 },
  { value: "scale", label: "Scale", amount: 100 },
  { value: "pro", label: "Pro", amount: 200 },
  { value: "team", label: "Team", amount: 500 },
];

const elevenLabsPlans = [
  { value: "free", label: "Free", amount: 0 },
  { value: "starter", label: "Starter", amount: 5 },
  { value: "creator", label: "Creator", amount: 22 },
  { value: "pro", label: "Pro", amount: 99 },
  { value: "scale", label: "Scale", amount: 330 },
  { value: "business", label: "Business", amount: 1320 },
];

const formatCurrency = (amount: number | null) => {
  if (amount === null) return "-";
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

export default function ChargesAutomation() {
  const queryClient = useQueryClient();
  const [selectedPlan, setSelectedPlan] = useState("scale");
  const [customAmount, setCustomAmount] = useState<number | null>(null);
  const [selectedElevenLabsPlan, setSelectedElevenLabsPlan] = useState("creator");
  const [customElevenLabsAmount, setCustomElevenLabsAmount] = useState<number | null>(null);
  const [syncing, setSyncing] = useState<string | null>(null);

  // Fetch automation status
  const { data: autoStatus, isLoading, refetch } = useQuery({
    queryKey: ["charges-automation-status"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("sync-external-charges/status");
      if (error) throw error;
      return data as { sources: AutoSource[]; charges: AutoCharge[] };
    },
  });

  // Sync OVH mutation
  const syncOvhMutation = useMutation({
    mutationFn: async () => {
      setSyncing("ovh");
      const { data, error } = await supabase.functions.invoke("sync-external-charges/sync-ovh", {
        method: "POST",
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["charges-automation-status"] });
      queryClient.invalidateQueries({ queryKey: ["charges-societe"] });
      toast.success(data.message || "Synchronisation OVH réussie");
      refetch();
    },
    onError: (error: any) => {
      toast.error(`Erreur sync OVH: ${error.message}`);
    },
    onSettled: () => setSyncing(null),
  });

  // Sync Lovable mutation
  const syncLovableMutation = useMutation({
    mutationFn: async ({ plan, amount }: { plan: string; amount: number }) => {
      setSyncing("lovable");
      const { data, error } = await supabase.functions.invoke("sync-external-charges/sync-lovable", {
        method: "POST",
        body: { plan, amount },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["charges-automation-status"] });
      queryClient.invalidateQueries({ queryKey: ["charges-societe"] });
      toast.success(data.message || "Abonnement Lovable mis à jour");
      refetch();
    },
    onError: (error: any) => {
      toast.error(`Erreur sync Lovable: ${error.message}`);
    },
    onSettled: () => setSyncing(null),
  });

  // Sync ElevenLabs mutation
  const syncElevenLabsMutation = useMutation({
    mutationFn: async ({ plan, amount }: { plan: string; amount: number }) => {
      setSyncing("elevenlabs");
      const { data, error } = await supabase.functions.invoke("sync-external-charges/sync-elevenlabs", {
        method: "POST",
        body: { plan, amount },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["charges-automation-status"] });
      queryClient.invalidateQueries({ queryKey: ["charges-societe"] });
      toast.success(data.message || "Abonnement ElevenLabs mis à jour");
      refetch();
    },
    onError: (error: any) => {
      toast.error(`Erreur sync ElevenLabs: ${error.message}`);
    },
    onSettled: () => setSyncing(null),
  });

  const getSourceInfo = (sourceType: string) => {
    const source = autoStatus?.sources?.find((s) => s.source_type === sourceType);
    const charge = autoStatus?.charges?.find((c) => c.external_source === sourceType);
    return { source, charge };
  };

  const ovhInfo = getSourceInfo("ovh");
  const lovableInfo = getSourceInfo("lovable");
  const elevenLabsInfo = getSourceInfo("elevenlabs");

  const handleLovableSync = () => {
    const planInfo = lovablePlans.find((p) => p.value === selectedPlan);
    const amount = customAmount !== null ? customAmount : (planInfo?.amount || 0);
    syncLovableMutation.mutate({ plan: selectedPlan, amount });
  };

  const handleElevenLabsSync = () => {
    const planInfo = elevenLabsPlans.find((p) => p.value === selectedElevenLabsPlan);
    const amount = customElevenLabsAmount !== null ? customElevenLabsAmount : (planInfo?.amount || 0);
    syncElevenLabsMutation.mutate({ plan: selectedElevenLabsPlan, amount });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Synchronisation automatique</h2>
          <p className="text-sm text-muted-foreground">
            Automatisez le suivi des charges OVH et Lovable
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isLoading}
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
          Actualiser
        </Button>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* OVH Cloud Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Server className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <CardTitle className="text-base">OVH Cloud</CardTitle>
                  <CardDescription>Consommation serveur Ollama</CardDescription>
                </div>
              </div>
              {ovhInfo.charge ? (
                <Badge variant="default" className="bg-green-100 text-green-700">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Actif
                </Badge>
              ) : (
                <Badge variant="secondary">
                  Non configuré
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {ovhInfo.charge && (
              <div className="p-3 bg-muted/50 rounded-lg space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Charge actuelle</span>
                  <span className="font-medium">{ovhInfo.charge.libelle}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Montant</span>
                  <span className="font-bold text-primary">{formatCurrency(ovhInfo.charge.montant)}</span>
                </div>
                {ovhInfo.source?.last_sync_at && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Dernière sync</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {format(new Date(ovhInfo.source.last_sync_at), "dd/MM/yyyy HH:mm", { locale: fr })}
                    </span>
                  </div>
                )}
              </div>
            )}
            
            <Button
              onClick={() => syncOvhMutation.mutate()}
              disabled={syncing === "ovh"}
              className="w-full"
            >
              {syncing === "ovh" ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              Synchroniser OVH
            </Button>
            
            <p className="text-xs text-muted-foreground text-center">
              Récupère la consommation du mois en cours via l'API OVH
            </p>
          </CardContent>
        </Card>

        {/* Lovable Subscription Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <Zap className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <CardTitle className="text-base">Lovable</CardTitle>
                  <CardDescription>Abonnement plateforme</CardDescription>
                </div>
              </div>
              {lovableInfo.charge ? (
                <Badge variant="default" className="bg-green-100 text-green-700">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Actif
                </Badge>
              ) : (
                <Badge variant="secondary">
                  Non configuré
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {lovableInfo.charge && (
              <div className="p-3 bg-muted/50 rounded-lg space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Plan actuel</span>
                  <span className="font-medium">{lovableInfo.charge.libelle}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Montant mensuel</span>
                  <span className="font-bold text-primary">{formatCurrency(lovableInfo.charge.montant)}</span>
                </div>
                {lovableInfo.source?.last_sync_at && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Dernière mise à jour</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {format(new Date(lovableInfo.source.last_sync_at), "dd/MM/yyyy HH:mm", { locale: fr })}
                    </span>
                  </div>
                )}
              </div>
            )}
            
            <div className="space-y-3">
              <div className="space-y-2">
                <Label>Plan Lovable</Label>
                <Select value={selectedPlan} onValueChange={setSelectedPlan}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un plan" />
                  </SelectTrigger>
                  <SelectContent>
                    {lovablePlans.map((plan) => (
                      <SelectItem key={plan.value} value={plan.value}>
                        {plan.label} - {formatCurrency(plan.amount)}/mois
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>Montant personnalisé (optionnel)</Label>
                <Input
                  type="number"
                  placeholder={`${lovablePlans.find(p => p.value === selectedPlan)?.amount || 0} €`}
                  value={customAmount ?? ""}
                  onChange={(e) => setCustomAmount(e.target.value ? parseFloat(e.target.value) : null)}
                />
                <p className="text-xs text-muted-foreground">
                  Laissez vide pour utiliser le tarif standard du plan
                </p>
              </div>
            </div>
            
            <Button
              onClick={handleLovableSync}
              disabled={syncing === "lovable"}
              className="w-full"
              variant="secondary"
            >
              {syncing === "lovable" ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              Mettre à jour l'abonnement
            </Button>
          </CardContent>
        </Card>

        {/* ElevenLabs Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-100 rounded-lg">
                  <Mic className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <CardTitle className="text-base">ElevenLabs</CardTitle>
                  <CardDescription>API vocale (STT/TTS)</CardDescription>
                </div>
              </div>
              {elevenLabsInfo.charge ? (
                <Badge variant="default" className="bg-green-100 text-green-700">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Actif
                </Badge>
              ) : (
                <Badge variant="secondary">
                  Non configuré
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {elevenLabsInfo.charge && (
              <div className="p-3 bg-muted/50 rounded-lg space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Plan actuel</span>
                  <span className="font-medium">{elevenLabsInfo.charge.libelle}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Montant mensuel</span>
                  <span className="font-bold text-primary">{formatCurrency(elevenLabsInfo.charge.montant)}</span>
                </div>
                {elevenLabsInfo.source?.last_sync_at && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Dernière mise à jour</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {format(new Date(elevenLabsInfo.source.last_sync_at), "dd/MM/yyyy HH:mm", { locale: fr })}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-3">
              <div className="space-y-2">
                <Label>Plan ElevenLabs</Label>
                <Select value={selectedElevenLabsPlan} onValueChange={setSelectedElevenLabsPlan}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un plan" />
                  </SelectTrigger>
                  <SelectContent>
                    {elevenLabsPlans.map((plan) => (
                      <SelectItem key={plan.value} value={plan.value}>
                        {plan.label} - {formatCurrency(plan.amount)}/mois
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>Montant personnalisé (optionnel)</Label>
                <Input
                  type="number"
                  placeholder={`${elevenLabsPlans.find(p => p.value === selectedElevenLabsPlan)?.amount || 0} €`}
                  value={customElevenLabsAmount ?? ""}
                  onChange={(e) => setCustomElevenLabsAmount(e.target.value ? parseFloat(e.target.value) : null)}
                />
                <p className="text-xs text-muted-foreground">
                  Laissez vide pour utiliser le tarif standard du plan
                </p>
              </div>
            </div>
            
            <Button
              onClick={handleElevenLabsSync}
              disabled={syncing === "elevenlabs"}
              className="w-full"
              variant="outline"
            >
              {syncing === "elevenlabs" ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              Mettre à jour l'abonnement
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Auto-synced charges list */}
      {autoStatus?.charges && autoStatus.charges.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Charges synchronisées automatiquement</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {autoStatus.charges.map((charge) => (
                <div
                  key={charge.id}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    {charge.external_source === "ovh" ? (
                      <Server className="w-4 h-4 text-blue-500" />
                    ) : charge.external_source === "elevenlabs" ? (
                      <Mic className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Zap className="w-4 h-4 text-purple-500" />
                    )}
                    <div>
                      <p className="font-medium text-sm">{charge.libelle}</p>
                      <p className="text-xs text-muted-foreground">
                        Source: {charge.external_source} | ID: {charge.external_id}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{formatCurrency(charge.montant)}</p>
                    <p className="text-xs text-muted-foreground">
                      Màj: {format(new Date(charge.updated_at), "dd/MM/yyyy", { locale: fr })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
