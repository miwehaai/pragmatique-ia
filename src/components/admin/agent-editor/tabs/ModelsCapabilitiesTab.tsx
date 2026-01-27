import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Cpu, Eye, Image, Video, MessageSquare, Thermometer, Clock, Zap, Box, HelpCircle } from "lucide-react";
import type { AgentFormData } from "../AgentUnifiedEditor";

interface ModelsCapabilitiesTabProps {
  formData: AgentFormData;
  updateForm: <K extends keyof AgentFormData>(key: K, value: AgentFormData[K]) => void;
}

// Capacités liées aux modèles GPU souverains
const CAPABILITIES = [
  {
    id: "text",
    label: "Texte / Raisonnement",
    icon: MessageSquare,
    model: "Mistral 7B",
    color: "bg-blue-500/10 text-blue-500 border-blue-500/30",
    description: "Génération de texte, analyse, raisonnement logique",
  },
  {
    id: "vision",
    label: "Vision (entrée image)",
    icon: Eye,
    model: "BakLLaVA",
    color: "bg-purple-500/10 text-purple-500 border-purple-500/30",
    description: "Analyse et compréhension d'images",
  },
  {
    id: "image",
    label: "Génération d'images",
    icon: Image,
    model: "ComfyUI",
    color: "bg-pink-500/10 text-pink-500 border-pink-500/30",
    description: "Création d'images à partir de descriptions",
  },
  {
    id: "video",
    label: "Génération de vidéos",
    icon: Video,
    model: "WAN 2.2 – 14B",
    color: "bg-orange-500/10 text-orange-500 border-orange-500/30",
    description: "Création de courtes vidéos",
  },
];

export function ModelsCapabilitiesTab({
  formData,
  updateForm,
}: ModelsCapabilitiesTabProps) {
  const toggleCapability = (capabilityId: string) => {
    const current = formData.modalities;
    if (current.includes(capabilityId)) {
      updateForm("modalities", current.filter((m) => m !== capabilityId));
      // Désactiver les flags associés
      if (capabilityId === "vision") updateForm("vision_enabled", false);
      if (capabilityId === "image") updateForm("image_generation_enabled", false);
      if (capabilityId === "video") updateForm("video_generation_enabled", false);
    } else {
      updateForm("modalities", [...current, capabilityId]);
      // Activer les flags associés
      if (capabilityId === "vision") updateForm("vision_enabled", true);
      if (capabilityId === "image") updateForm("image_generation_enabled", true);
      if (capabilityId === "video") updateForm("video_generation_enabled", true);
    }
  };

  // Paramètres par capacité (stockés dans model_configs simplifiés)
  // num_ctx = fenêtre de contexte Ollama (taille totale du contexte)
  // max_tokens = num_predict (tokens de sortie max)
  const getCapabilityParams = (capabilityId: string): Record<string, unknown> => {
    const defaultParams: Record<string, Record<string, unknown>> = {
      text: { temperature: 0.7, max_tokens: 4096, num_ctx: 8192, timeout: 120, streaming: true },
      vision: { temperature: 0.5, max_tokens: 4096, num_ctx: 8192, timeout: 180, streaming: false },
      image: { quality: "high", steps: 30, timeout: 300, streaming: false },
      video: { quality: "medium", duration: 10, timeout: 600, streaming: false },
    };
    
    const config = formData.model_configs.find(
      mc => mc.custom_params?.capability === capabilityId
    );
    return (config?.custom_params || defaultParams[capabilityId] || {}) as Record<string, unknown>;
  };

  const updateCapabilityParam = (capabilityId: string, paramKey: string, value: unknown) => {
    const existingIndex = formData.model_configs.findIndex(
      mc => mc.custom_params?.capability === capabilityId
    );
    
    const updatedConfigs = [...formData.model_configs];
    const currentParams = getCapabilityParams(capabilityId);
    
    if (existingIndex >= 0) {
      updatedConfigs[existingIndex] = {
        ...updatedConfigs[existingIndex],
        custom_params: { ...currentParams, capability: capabilityId, [paramKey]: value },
      };
    } else {
      updatedConfigs.push({
        model_id: capabilityId, // Placeholder, actual model_id from gpu_models
        is_primary: capabilityId === "text",
        custom_params: { ...currentParams, capability: capabilityId, [paramKey]: value },
        timeout_seconds: 120,
        gpu_priority: 1,
      });
    }
    
    updateForm("model_configs", updatedConfigs);
  };

  return (
    <div className="space-y-6">
      {/* Header info */}
      <div className="p-4 bg-muted/50 rounded-lg border">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Cpu className="w-4 h-4" />
          <span>
            Les capacités déclarent ce que l'agent <strong>peut faire</strong>. 
            L'infrastructure GPU (ollama.i-a.partners) est gérée au déploiement.
          </span>
        </div>
      </div>

      {/* Capacités activables */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-primary" />
            Capacités activables
          </CardTitle>
          <CardDescription>
            Sélectionnez les capacités multimodales de cet agent
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            const isActive = formData.modalities.includes(cap.id);
            const params = getCapabilityParams(cap.id);
            
            return (
              <div key={cap.id} className="space-y-3">
                <div
                  className={`p-4 rounded-lg border-2 transition-all cursor-pointer ${
                    isActive ? cap.color : "border-muted hover:border-muted-foreground/30"
                  }`}
                  onClick={() => toggleCapability(cap.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${isActive ? "" : "bg-muted/50"}`}>
                        <Icon className={`w-5 h-5 ${isActive ? "" : "text-muted-foreground"}`} />
                      </div>
                      <div>
                        <div className="font-medium flex items-center gap-2">
                          {cap.label}
                          <Badge variant="secondary" className="text-xs font-normal">
                            {cap.model}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{cap.description}</p>
                      </div>
                    </div>
                    <Switch
                      checked={isActive}
                      onCheckedChange={() => toggleCapability(cap.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                </div>

                {/* Paramètres par capacité - visible si activé */}
                {isActive && (
                  <div className="ml-14 p-4 bg-muted/30 rounded-lg space-y-4">
                    <p className="text-xs text-muted-foreground font-medium mb-3">
                      Paramètres pour {cap.label}
                    </p>
                    
                    {cap.id === "text" || cap.id === "vision" ? (
                      <TooltipProvider>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label className="text-xs flex items-center gap-1">
                              <Thermometer className="w-3 h-3" />
                              Température
                            </Label>
                            <div className="flex items-center gap-3">
                              <Slider
                                value={[Number(params.temperature) || 0.7]}
                                min={0}
                                max={2}
                                step={0.1}
                                className="flex-1"
                                onValueChange={([v]) => updateCapabilityParam(cap.id, "temperature", v)}
                              />
                              <span className="text-sm font-mono w-10">
                                {Number(params.temperature)?.toFixed(1) || "0.7"}
                              </span>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label className="text-xs flex items-center gap-1">
                              <Zap className="w-3 h-3" />
                              Max tokens (sortie)
                              <Tooltip>
                                <TooltipTrigger>
                                  <HelpCircle className="w-3 h-3 text-muted-foreground" />
                                </TooltipTrigger>
                                <TooltipContent className="max-w-xs">
                                  <p>Nombre maximum de tokens que le modèle peut générer en réponse. Correspond à <code>num_predict</code> dans Ollama.</p>
                                </TooltipContent>
                              </Tooltip>
                            </Label>
                            <Input
                              type="number"
                              min={256}
                              max={cap.id === "text" ? 128000 : 32000}
                              value={Number(params.max_tokens) || 4096}
                              onChange={(e) => updateCapabilityParam(cap.id, "max_tokens", parseInt(e.target.value))}
                              className="h-8"
                            />
                            <p className="text-[10px] text-muted-foreground">
                              Max: {cap.id === "text" ? "128k" : "32k"} tokens
                            </p>
                          </div>
                          <div className="space-y-2">
                            <Label className="text-xs flex items-center gap-1">
                              <Box className="w-3 h-3" />
                              Context Window
                              <Tooltip>
                                <TooltipTrigger>
                                  <HelpCircle className="w-3 h-3 text-muted-foreground" />
                                </TooltipTrigger>
                                <TooltipContent className="max-w-xs">
                                  <p>Taille de la fenêtre de contexte Ollama (<code>num_ctx</code>). Inclut l'historique + la réponse. Les grands modèles (Mistral 7B) supportent jusqu'à 32k ou plus.</p>
                                </TooltipContent>
                              </Tooltip>
                            </Label>
                            <Input
                              type="number"
                              min={2048}
                              max={131072}
                              step={1024}
                              value={Number(params.num_ctx) || 8192}
                              onChange={(e) => updateCapabilityParam(cap.id, "num_ctx", parseInt(e.target.value))}
                              className="h-8"
                            />
                            <p className="text-[10px] text-muted-foreground">
                              2k – 128k (selon modèle GPU)
                            </p>
                          </div>
                          <div className="space-y-2">
                            <Label className="text-xs flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Timeout (sec)
                            </Label>
                            <Input
                              type="number"
                              min={10}
                              max={900}
                              value={Number(params.timeout) || 120}
                              onChange={(e) => updateCapabilityParam(cap.id, "timeout", parseInt(e.target.value))}
                              className="h-8"
                            />
                          </div>
                          <div className="flex items-center justify-between p-2 bg-background rounded-lg col-span-2">
                            <Label className="text-xs">Streaming</Label>
                            <Switch
                              checked={Boolean(params.streaming)}
                              onCheckedChange={(v) => updateCapabilityParam(cap.id, "streaming", v)}
                            />
                          </div>
                        </div>
                      </TooltipProvider>
                    ) : cap.id === "image" ? (
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-xs">Qualité</Label>
                          <select
                            value={String(params.quality) || "high"}
                            onChange={(e) => updateCapabilityParam(cap.id, "quality", e.target.value)}
                            className="w-full h-8 rounded-md border bg-background px-2 text-sm"
                          >
                            <option value="draft">Brouillon (rapide)</option>
                            <option value="medium">Standard</option>
                            <option value="high">Haute qualité</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Steps</Label>
                          <Input
                            type="number"
                            min={10}
                            max={100}
                            value={Number(params.steps) || 30}
                            onChange={(e) => updateCapabilityParam(cap.id, "steps", parseInt(e.target.value))}
                            className="h-8"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Timeout (sec)
                          </Label>
                          <Input
                            type="number"
                            min={60}
                            max={900}
                            value={Number(params.timeout) || 300}
                            onChange={(e) => updateCapabilityParam(cap.id, "timeout", parseInt(e.target.value))}
                            className="h-8"
                          />
                        </div>
                      </div>
                    ) : cap.id === "video" ? (
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-xs">Qualité</Label>
                          <select
                            value={String(params.quality) || "medium"}
                            onChange={(e) => updateCapabilityParam(cap.id, "quality", e.target.value)}
                            className="w-full h-8 rounded-md border bg-background px-2 text-sm"
                          >
                            <option value="low">Basse (rapide)</option>
                            <option value="medium">Standard</option>
                            <option value="high">Haute qualité</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Durée max (sec)</Label>
                          <Input
                            type="number"
                            min={5}
                            max={30}
                            value={Number(params.duration) || 10}
                            onChange={(e) => updateCapabilityParam(cap.id, "duration", parseInt(e.target.value))}
                            className="h-8"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Timeout (sec)
                          </Label>
                          <Input
                            type="number"
                            min={120}
                            max={1200}
                            value={Number(params.timeout) || 600}
                            onChange={(e) => updateCapabilityParam(cap.id, "timeout", parseInt(e.target.value))}
                            className="h-8"
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Résumé des capacités */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">Résumé des capacités</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {formData.modalities.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune capacité activée</p>
            ) : (
              formData.modalities.map((mod) => {
                const cap = CAPABILITIES.find((c) => c.id === mod);
                if (!cap) return null;
                const Icon = cap.icon;
                return (
                  <Badge key={mod} variant="secondary" className="py-1.5 px-3">
                    <Icon className="w-3 h-3 mr-1" />
                    {cap.label}
                    <span className="ml-1 text-xs opacity-70">({cap.model})</span>
                  </Badge>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
