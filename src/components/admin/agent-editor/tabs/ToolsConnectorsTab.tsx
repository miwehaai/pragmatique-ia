import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import {
  Wrench, Search, Globe, Database, FileText, Mail, MessageSquare,
  Image, Calculator, Calendar, Cloud, Lock, Pencil, Play, Settings
} from "lucide-react";
import type { AgentFormData } from "../AgentUnifiedEditor";

interface ToolsConnectorsTabProps {
  formData: AgentFormData;
  updateForm: <K extends keyof AgentFormData>(key: K, value: AgentFormData[K]) => void;
}

// Common tools available for agents
const COMMON_TOOLS = [
  { id: "web_search", name: "Recherche Web", icon: Globe, category: "recherche" },
  { id: "scrape_website", name: "Scraping Web", icon: FileText, category: "recherche" },
  { id: "analyze_database", name: "Analyse BDD", icon: Database, category: "données" },
  { id: "send_email", name: "Envoi Email", icon: Mail, category: "communication" },
  { id: "send_sms", name: "Envoi SMS", icon: MessageSquare, category: "communication" },
  { id: "generate_image", name: "Génération Image", icon: Image, category: "création" },
  { id: "analyze_image", name: "Analyse Image", icon: Image, category: "analyse" },
  { id: "calculate", name: "Calculs", icon: Calculator, category: "utilitaire" },
  { id: "schedule_task", name: "Planification", icon: Calendar, category: "automation" },
  { id: "file_read", name: "Lecture Fichiers", icon: FileText, category: "données" },
  { id: "file_write", name: "Écriture Fichiers", icon: Pencil, category: "données" },
  { id: "api_call", name: "Appels API", icon: Cloud, category: "integration" },
  { id: "execute_code", name: "Exécution Code", icon: Play, category: "automation" },
];

const TOOL_CATEGORIES = [
  { id: "all", name: "Tous" },
  { id: "recherche", name: "Recherche" },
  { id: "données", name: "Données" },
  { id: "communication", name: "Communication" },
  { id: "création", name: "Création" },
  { id: "analyse", name: "Analyse" },
  { id: "automation", name: "Automation" },
  { id: "integration", name: "Intégration" },
];

export function ToolsConnectorsTab({ formData, updateForm }: ToolsConnectorsTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Fetch available tool templates
  const { data: toolTemplates = [] } = useQuery({
    queryKey: ["tool-templates"],
    queryFn: async () => {
      const { data } = await supabase
        .from("tool_templates")
        .select("*")
        .eq("actif", true)
        .order("nom");
      return data || [];
    },
  });

  const toggleTool = (toolId: string) => {
    const current = formData.tools_crewai;
    if (current.includes(toolId)) {
      updateForm("tools_crewai", current.filter((t) => t !== toolId));
    } else {
      updateForm("tools_crewai", [...current, toolId]);
    }
  };

  const filteredTools = COMMON_TOOLS.filter((tool) => {
    const matchesSearch = tool.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || tool.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      {/* Tools Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wrench className="w-5 h-5 text-primary" />
            Outils disponibles
          </CardTitle>
          <CardDescription>
            Sélectionnez les outils que cet agent peut utiliser
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search and filter */}
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un outil..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {/* Category tabs */}
          <div className="flex gap-2 flex-wrap">
            {TOOL_CATEGORIES.map((cat) => (
              <Badge
                key={cat.id}
                variant={selectedCategory === cat.id ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setSelectedCategory(cat.id)}
              >
                {cat.name}
              </Badge>
            ))}
          </div>

          {/* Tools grid */}
          <ScrollArea className="h-64">
            <div className="grid grid-cols-2 gap-3">
              {filteredTools.map((tool) => {
                const Icon = tool.icon;
                const isSelected = formData.tools_crewai.includes(tool.id);
                return (
                  <div
                    key={tool.id}
                    onClick={() => toggleTool(tool.id)}
                    className={`p-3 rounded-lg border-2 cursor-pointer transition-all flex items-center gap-3 ${
                      isSelected
                        ? "border-primary bg-primary/10"
                        : "border-muted hover:border-muted-foreground/50"
                    }`}
                  >
                    <Checkbox checked={isSelected} />
                    <Icon className="w-5 h-5 text-muted-foreground" />
                    <div className="flex-1">
                      <div className="font-medium text-sm">{tool.name}</div>
                      <Badge variant="secondary" className="text-xs mt-1">
                        {tool.category}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>

          <div className="flex items-center justify-between pt-2 border-t">
            <span className="text-sm text-muted-foreground">
              {formData.tools_crewai.length} outil(s) sélectionné(s)
            </span>
            <div className="flex gap-2">
              <Badge
                variant="outline"
                className="cursor-pointer"
                onClick={() => updateForm("tools_crewai", COMMON_TOOLS.map((t) => t.id))}
              >
                Tout sélectionner
              </Badge>
              <Badge
                variant="outline"
                className="cursor-pointer"
                onClick={() => updateForm("tools_crewai", [])}
              >
                Tout désélectionner
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Permissions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-amber-500" />
            Permissions des outils
          </CardTitle>
          <CardDescription>
            Niveaux d'accès pour les outils sélectionnés
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <Database className="w-5 h-5 text-blue-500" />
                <div>
                  <Label className="font-medium">Lecture de données</Label>
                  <p className="text-xs text-muted-foreground">
                    Accès en lecture aux bases de données et fichiers
                  </p>
                </div>
              </div>
              <Switch defaultChecked />
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <Pencil className="w-5 h-5 text-green-500" />
                <div>
                  <Label className="font-medium">Écriture de données</Label>
                  <p className="text-xs text-muted-foreground">
                    Création et modification de données
                  </p>
                </div>
              </div>
              <Switch defaultChecked />
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <Play className="w-5 h-5 text-orange-500" />
                <div>
                  <Label className="font-medium">Actions autonomes</Label>
                  <p className="text-xs text-muted-foreground">
                    Exécution d'actions sans validation
                  </p>
                </div>
              </div>
              <Switch />
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <Settings className="w-5 h-5 text-purple-500" />
                <div>
                  <Label className="font-medium">Automation</Label>
                  <p className="text-xs text-muted-foreground">
                    Planification et déclenchement automatique
                  </p>
                </div>
              </div>
              <Switch />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* External Connectors */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-primary" />
            Connecteurs externes
          </CardTitle>
          <CardDescription>
            APIs et services tiers disponibles
          </CardDescription>
        </CardHeader>
        <CardContent>
          {toolTemplates.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              <Cloud className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Aucun connecteur configuré</p>
              <p className="text-xs">Les connecteurs sont gérés dans l'espace client</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {toolTemplates.map((template: any) => (
                <div
                  key={template.id}
                  className="p-3 rounded-lg border flex items-center gap-3"
                >
                  <Cloud className="w-5 h-5 text-primary" />
                  <div>
                    <div className="font-medium text-sm">{template.nom}</div>
                    <p className="text-xs text-muted-foreground">{template.categorie}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
