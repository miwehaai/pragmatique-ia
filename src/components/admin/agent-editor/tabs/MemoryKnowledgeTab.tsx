import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Brain, Database, Users, Lock, Globe, Plus, Trash2, BookOpen, Lightbulb } from "lucide-react";
import type { AgentFormData } from "../AgentUnifiedEditor";

interface MemoryKnowledgeTabProps {
  formData: AgentFormData;
  updateForm: <K extends keyof AgentFormData>(key: K, value: AgentFormData[K]) => void;
}

export function MemoryKnowledgeTab({ formData, updateForm }: MemoryKnowledgeTabProps) {
  const addKnowledgeSource = () => {
    updateForm("knowledge_sources", [...formData.knowledge_sources, ""]);
  };

  const updateKnowledgeSource = (index: number, value: string) => {
    const updated = [...formData.knowledge_sources];
    updated[index] = value;
    updateForm("knowledge_sources", updated);
  };

  const removeKnowledgeSource = (index: number) => {
    updateForm(
      "knowledge_sources",
      formData.knowledge_sources.filter((_, i) => i !== index)
    );
  };

  return (
    <div className="space-y-6">
      {/* Memory Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-primary" />
            Configuration mémoire
          </CardTitle>
          <CardDescription>
            Gérez la mémoire à court et long terme de l'agent
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              <Brain className="w-5 h-5 text-primary" />
              <div>
                <Label className="font-medium">Mémoire activée</Label>
                <p className="text-xs text-muted-foreground">
                  L'agent conserve le contexte entre les sessions
                </p>
              </div>
            </div>
            <Switch
              checked={formData.use_memory}
              onCheckedChange={(checked) => updateForm("use_memory", checked)}
            />
          </div>

          {formData.use_memory && (
            <>
              <div className="space-y-2">
                <Label>Type de mémoire</Label>
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { value: "short_term", label: "Court terme", icon: "⚡", desc: "Session uniquement" },
                    { value: "long_term", label: "Long terme", icon: "💾", desc: "Persistante" },
                    { value: "hybrid", label: "Hybride", icon: "🔄", desc: "Les deux" },
                  ].map((type) => (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => updateForm("memory_type", type.value as "short_term" | "long_term" | "hybrid")}
                      className={`p-4 rounded-lg border-2 text-left transition-all ${
                        formData.memory_type === type.value
                          ? "border-primary bg-primary/10"
                          : "border-muted hover:border-muted-foreground/50"
                      }`}
                    >
                      <span className="text-2xl">{type.icon}</span>
                      <div className="font-medium mt-2">{type.label}</div>
                      <p className="text-xs text-muted-foreground">{type.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tokens max contexte</Label>
                  <Input
                    type="number"
                    min={1000}
                    max={32000}
                    value={(formData.memory_config?.max_context_tokens as number) || 8000}
                    onChange={(e) =>
                      updateForm("memory_config", {
                        ...formData.memory_config,
                        max_context_tokens: parseInt(e.target.value) || 8000,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Rétention (jours)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={365}
                    value={(formData.memory_config?.retention_days as number) || 90}
                    onChange={(e) =>
                      updateForm("memory_config", {
                        ...formData.memory_config,
                        retention_days: parseInt(e.target.value) || 90,
                      })
                    }
                  />
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Memory Sharing */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Partage de mémoire
          </CardTitle>
          <CardDescription>
            Niveau d'isolation de la mémoire de l'agent
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            {[
              { value: "private", label: "Privé", icon: Lock, desc: "Mémoire isolée", color: "text-green-500" },
              { value: "team", label: "Équipe", icon: Users, desc: "Partagée avec l'équipe", color: "text-blue-500" },
              { value: "global", label: "Global", icon: Globe, desc: "Accessible à tous", color: "text-orange-500" },
            ].map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => updateForm("memory_sharing", option.value as "private" | "team" | "global")}
                  className={`p-4 rounded-lg border-2 text-left transition-all ${
                    formData.memory_sharing === option.value
                      ? "border-primary bg-primary/10"
                      : "border-muted hover:border-muted-foreground/50"
                  }`}
                >
                  <Icon className={`w-6 h-6 ${option.color} mb-2`} />
                  <div className="font-medium">{option.label}</div>
                  <p className="text-xs text-muted-foreground">{option.desc}</p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Learning */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-amber-500" />
            Apprentissage adaptatif
          </CardTitle>
          <CardDescription>
            L'agent améliore ses performances au fil du temps
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              <Lightbulb className="w-5 h-5 text-amber-500" />
              <div>
                <Label className="font-medium">Apprentissage activé</Label>
                <p className="text-xs text-muted-foreground">
                  L'agent apprend des interactions réussies
                </p>
              </div>
            </div>
            <Switch
              checked={formData.learning_enabled}
              onCheckedChange={(checked) => updateForm("learning_enabled", checked)}
            />
          </div>

          {formData.learning_enabled && (
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                <div>
                  <Label className="text-sm">Auto-amélioration</Label>
                  <p className="text-xs text-muted-foreground">
                    Ajuste ses réponses automatiquement
                  </p>
                </div>
                <Switch
                  checked={(formData.learning_config?.auto_improve as boolean) ?? true}
                  onCheckedChange={(checked) =>
                    updateForm("learning_config", {
                      ...formData.learning_config,
                      auto_improve: checked,
                    })
                  }
                />
              </div>
              <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                <div>
                  <Label className="text-sm">Patterns de succès</Label>
                  <p className="text-xs text-muted-foreground">
                    Mémorise ce qui fonctionne
                  </p>
                </div>
                <Switch
                  checked={(formData.learning_config?.track_success_patterns as boolean) ?? true}
                  onCheckedChange={(checked) =>
                    updateForm("learning_config", {
                      ...formData.learning_config,
                      track_success_patterns: checked,
                    })
                  }
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Knowledge Sources */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            Sources de connaissance
          </CardTitle>
          <CardDescription>
            Documents et bases de connaissances accessibles à l'agent
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {formData.knowledge_sources.length === 0 && (
            <div className="text-center py-6 text-muted-foreground">
              <Database className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Aucune source de connaissance</p>
            </div>
          )}

          {formData.knowledge_sources.map((source, index) => (
            <div key={index} className="flex items-center gap-2">
              <Input
                value={source}
                onChange={(e) => updateKnowledgeSource(index, e.target.value)}
                placeholder="URL ou identifiant de la source..."
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => removeKnowledgeSource(index)}
              >
                <Trash2 className="w-4 h-4 text-destructive" />
              </Button>
            </div>
          ))}

          <Button variant="outline" onClick={addKnowledgeSource} className="w-full">
            <Plus className="w-4 h-4 mr-2" />
            Ajouter une source
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
