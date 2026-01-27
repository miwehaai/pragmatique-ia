import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Cpu, Eye, Image, Video, MessageSquare, Plus, Trash2, Settings2 } from "lucide-react";
import type { AgentFormData, GpuModel, AgentModelConfig } from "../AgentUnifiedEditor";

interface MultimodalCapabilitiesTabProps {
  formData: AgentFormData;
  updateForm: <K extends keyof AgentFormData>(key: K, value: AgentFormData[K]) => void;
  gpuModels: GpuModel[];
}

const MODALITY_ICONS: Record<string, React.ReactNode> = {
  text: <MessageSquare className="w-5 h-5" />,
  vision: <Eye className="w-5 h-5" />,
  image: <Image className="w-5 h-5" />,
  video: <Video className="w-5 h-5" />,
};

const MODALITY_COLORS: Record<string, string> = {
  text: "bg-blue-500/10 text-blue-500 border-blue-500/30",
  vision: "bg-purple-500/10 text-purple-500 border-purple-500/30",
  image: "bg-pink-500/10 text-pink-500 border-pink-500/30",
  video: "bg-orange-500/10 text-orange-500 border-orange-500/30",
};

export function MultimodalCapabilitiesTab({
  formData,
  updateForm,
  gpuModels,
}: MultimodalCapabilitiesTabProps) {
  const toggleModality = (modality: string) => {
    const current = formData.modalities;
    if (current.includes(modality)) {
      updateForm("modalities", current.filter((m) => m !== modality));
    } else {
      updateForm("modalities", [...current, modality]);
    }
  };

  const addModelConfig = (modelId: string) => {
    if (formData.model_configs.some((mc) => mc.model_id === modelId)) return;
    const model = gpuModels.find((m) => m.id === modelId);
    if (!model) return;

    updateForm("model_configs", [
      ...formData.model_configs,
      {
        model_id: modelId,
        is_primary: formData.model_configs.length === 0,
        custom_params: model.default_params,
        timeout_seconds: 120,
        gpu_priority: 1,
      },
    ]);
  };

  const removeModelConfig = (modelId: string) => {
    updateForm(
      "model_configs",
      formData.model_configs.filter((mc) => mc.model_id !== modelId)
    );
  };

  const updateModelConfig = (modelId: string, updates: Partial<AgentModelConfig>) => {
    updateForm(
      "model_configs",
      formData.model_configs.map((mc) =>
        mc.model_id === modelId ? { ...mc, ...updates } : mc
      )
    );
  };

  const setPrimaryModel = (modelId: string) => {
    updateForm(
      "model_configs",
      formData.model_configs.map((mc) => ({
        ...mc,
        is_primary: mc.model_id === modelId,
      }))
    );
  };

  const getModelById = (id: string) => gpuModels.find((m) => m.id === id);

  return (
    <div className="space-y-6">
      {/* Modalities Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-primary" />
            Modalités actives
          </CardTitle>
          <CardDescription>
            Sélectionnez les capacités multimodales de cet agent
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-4">
            {["text", "vision", "image", "video"].map((modality) => {
              const isActive = formData.modalities.includes(modality);
              return (
                <button
                  key={modality}
                  type="button"
                  onClick={() => toggleModality(modality)}
                  className={`p-4 rounded-xl border-2 transition-all ${
                    isActive
                      ? MODALITY_COLORS[modality]
                      : "border-muted hover:border-muted-foreground/50"
                  }`}
                >
                  <div className="flex flex-col items-center gap-2">
                    {MODALITY_ICONS[modality]}
                    <span className="font-medium capitalize">{modality}</span>
                    {isActive && (
                      <Badge variant="secondary" className="text-xs">
                        Actif
                      </Badge>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick toggles */}
          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <Eye className="w-5 h-5 text-purple-500" />
                <div>
                  <Label className="font-medium">Vision (analyse d'images)</Label>
                  <p className="text-xs text-muted-foreground">
                    Permet à l'agent d'analyser des images via BakLLaVA
                  </p>
                </div>
              </div>
              <Switch
                checked={formData.vision_enabled}
                onCheckedChange={(checked) => {
                  updateForm("vision_enabled", checked);
                  if (checked && !formData.modalities.includes("vision")) {
                    updateForm("modalities", [...formData.modalities, "vision"]);
                  }
                }}
              />
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <Image className="w-5 h-5 text-pink-500" />
                <div>
                  <Label className="font-medium">Génération d'images</Label>
                  <p className="text-xs text-muted-foreground">
                    Permet à l'agent de créer des images via ComfyUI
                  </p>
                </div>
              </div>
              <Switch
                checked={formData.image_generation_enabled}
                onCheckedChange={(checked) => {
                  updateForm("image_generation_enabled", checked);
                  if (checked && !formData.modalities.includes("image")) {
                    updateForm("modalities", [...formData.modalities, "image"]);
                  }
                }}
              />
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <Video className="w-5 h-5 text-orange-500" />
                <div>
                  <Label className="font-medium">Génération vidéo</Label>
                  <p className="text-xs text-muted-foreground">
                    Permet à l'agent de créer des vidéos via WAN 2.2
                  </p>
                </div>
              </div>
              <Switch
                checked={formData.video_generation_enabled}
                onCheckedChange={(checked) => {
                  updateForm("video_generation_enabled", checked);
                  if (checked && !formData.modalities.includes("video")) {
                    updateForm("modalities", [...formData.modalities, "video"]);
                  }
                }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* GPU Models Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-primary" />
            Modèles GPU assignés
          </CardTitle>
          <CardDescription>
            Configurez les modèles GPU et leurs paramètres pour cet agent
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Available models to add */}
          <div className="flex flex-wrap gap-2">
            {gpuModels
              .filter((m) => !formData.model_configs.some((mc) => mc.model_id === m.id))
              .map((model) => (
                <Button
                  key={model.id}
                  variant="outline"
                  size="sm"
                  onClick={() => addModelConfig(model.id)}
                >
                  <Plus className="w-4 h-4 mr-1" />
                  {model.nom}
                  <Badge variant="secondary" className="ml-2 text-xs">
                    {model.modality}
                  </Badge>
                </Button>
              ))}
          </div>

          {formData.model_configs.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Cpu className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Aucun modèle GPU assigné</p>
              <p className="text-sm">Cliquez sur un modèle ci-dessus pour l'ajouter</p>
            </div>
          )}

          {/* Configured models */}
          <div className="space-y-4">
            {formData.model_configs.map((config) => {
              const model = getModelById(config.model_id);
              if (!model) return null;

              return (
                <div
                  key={config.model_id}
                  className={`p-4 rounded-lg border-2 ${
                    config.is_primary
                      ? "border-primary bg-primary/5"
                      : "border-muted"
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-2 rounded-lg ${
                          MODALITY_COLORS[model.modality] || "bg-muted"
                        }`}
                      >
                        {MODALITY_ICONS[model.modality]}
                      </div>
                      <div>
                        <div className="font-medium flex items-center gap-2">
                          {model.nom}
                          {config.is_primary && (
                            <Badge variant="default" className="text-xs">
                              Principal
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {model.model_name}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!config.is_primary && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPrimaryModel(config.model_id)}
                        >
                          Définir principal
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeModelConfig(config.model_id)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs">Timeout (sec)</Label>
                      <Input
                        type="number"
                        min={10}
                        max={600}
                        value={config.timeout_seconds}
                        onChange={(e) =>
                          updateModelConfig(config.model_id, {
                            timeout_seconds: parseInt(e.target.value) || 120,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">
                        Priorité GPU ({config.gpu_priority})
                      </Label>
                      <Slider
                        value={[config.gpu_priority]}
                        min={1}
                        max={10}
                        step={1}
                        onValueChange={([v]) =>
                          updateModelConfig(config.model_id, { gpu_priority: v })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Température</Label>
                      <Input
                        type="number"
                        step={0.1}
                        min={0}
                        max={2}
                        value={
                          (config.custom_params?.temperature as number) ??
                          (model.default_params?.temperature as number) ??
                          0.7
                        }
                        onChange={(e) =>
                          updateModelConfig(config.model_id, {
                            custom_params: {
                              ...config.custom_params,
                              temperature: parseFloat(e.target.value),
                            },
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
