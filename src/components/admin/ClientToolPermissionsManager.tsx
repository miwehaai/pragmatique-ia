import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { 
  Globe, 
  Database, 
  Search, 
  FileText, 
  Link2, 
  Save,
  RefreshCw,
  Shield,
  AlertTriangle,
  CheckCircle2
} from "lucide-react";

interface ToolPermission {
  id?: string;
  client_id: string;
  tool_code: string;
  allowed: boolean;
  rate_limit_per_hour: number;
  rate_limit_per_day: number;
  config_override?: Record<string, unknown>;
}

interface ClientToolPermissionsManagerProps {
  clientId: string;
  clientName?: string;
}

// Available central tools
const AVAILABLE_TOOLS = [
  {
    code: "firecrawl_scrape",
    name: "Firecrawl Scrape",
    description: "Extraire le contenu markdown d'une page web",
    icon: FileText,
    category: "web",
    defaultRateHour: 100,
    defaultRateDay: 1000,
  },
  {
    code: "firecrawl_map",
    name: "Firecrawl Map",
    description: "Découvrir toutes les URLs d'un site (sitemap)",
    icon: Globe,
    category: "web",
    defaultRateHour: 50,
    defaultRateDay: 500,
  },
  {
    code: "firecrawl_crawl",
    name: "Firecrawl Crawl",
    description: "Crawler récursif d'un site web complet",
    icon: Search,
    category: "web",
    defaultRateHour: 10,
    defaultRateDay: 50,
  },
  {
    code: "firecrawl_search",
    name: "Firecrawl Search",
    description: "Recherche web avec extraction de contenu",
    icon: Search,
    category: "web",
    defaultRateHour: 100,
    defaultRateDay: 1000,
  },
  {
    code: "integration_bridge",
    name: "Integration Bridge",
    description: "Pont vers les CRMs (HubSpot, Salesforce, Pipedrive)",
    icon: Link2,
    category: "crm",
    defaultRateHour: 200,
    defaultRateDay: 2000,
  },
  {
    code: "context_discovery",
    name: "Context Discovery",
    description: "Découverte automatique du contexte technique client",
    icon: Database,
    category: "discovery",
    defaultRateHour: 20,
    defaultRateDay: 100,
  },
  {
    code: "web_analyzer",
    name: "Web Analyzer",
    description: "Analyse technique complète d'un site web",
    icon: Globe,
    category: "web",
    defaultRateHour: 50,
    defaultRateDay: 500,
  },
];

const getCategoryColor = (category: string) => {
  switch (category) {
    case "web":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300";
    case "crm":
      return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300";
    case "discovery":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300";
    default:
      return "bg-muted text-muted-foreground";
  }
};

export function ClientToolPermissionsManager({ 
  clientId, 
  clientName 
}: ClientToolPermissionsManagerProps) {
  const queryClient = useQueryClient();
  const [permissions, setPermissions] = useState<Record<string, ToolPermission>>({});
  const [hasChanges, setHasChanges] = useState(false);

  // Fetch existing permissions
  const { data: existingPermissions, isLoading } = useQuery({
    queryKey: ["client-tool-permissions", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_tool_permissions")
        .select("*")
        .eq("client_id", clientId);

      if (error) throw error;
      return data as ToolPermission[];
    },
    enabled: !!clientId,
  });

  // Initialize permissions state
  useEffect(() => {
    if (existingPermissions) {
      const permMap: Record<string, ToolPermission> = {};
      
      // Initialize with defaults
      AVAILABLE_TOOLS.forEach(tool => {
        permMap[tool.code] = {
          client_id: clientId,
          tool_code: tool.code,
          allowed: true, // Default to allowed
          rate_limit_per_hour: tool.defaultRateHour,
          rate_limit_per_day: tool.defaultRateDay,
        };
      });

      // Override with existing permissions
      existingPermissions.forEach(perm => {
        permMap[perm.tool_code] = perm;
      });

      setPermissions(permMap);
      setHasChanges(false);
    }
  }, [existingPermissions, clientId]);

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      const updates = Object.values(permissions);
      
      for (const perm of updates) {
        // Check if permission exists
        const { data: existing } = await supabase
          .from("client_tool_permissions")
          .select("id")
          .eq("client_id", perm.client_id)
          .eq("tool_code", perm.tool_code)
          .maybeSingle();

        if (existing) {
          // Update existing
          const { error } = await supabase
            .from("client_tool_permissions")
            .update({
              allowed: perm.allowed,
              rate_limit_per_hour: perm.rate_limit_per_hour,
              rate_limit_per_day: perm.rate_limit_per_day,
              config_override: (perm.config_override || {}) as Record<string, never>,
            })
            .eq("id", existing.id);

          if (error) throw error;
        } else {
          // Insert new
          const insertData: {
            client_id: string;
            tool_code: string;
            allowed: boolean;
            rate_limit_per_hour: number;
            rate_limit_per_day: number;
            config_override: Record<string, never>;
          } = {
            client_id: perm.client_id,
            tool_code: perm.tool_code,
            allowed: perm.allowed,
            rate_limit_per_hour: perm.rate_limit_per_hour,
            rate_limit_per_day: perm.rate_limit_per_day,
            config_override: (perm.config_override || {}) as Record<string, never>,
          };
          
          const { error } = await supabase
            .from("client_tool_permissions")
            .insert(insertData);

          if (error) throw error;
        }
      }
    },
    onSuccess: () => {
      toast.success("Permissions sauvegardées");
      setHasChanges(false);
      queryClient.invalidateQueries({ queryKey: ["client-tool-permissions", clientId] });
    },
    onError: (error) => {
      console.error("Save error:", error);
      toast.error("Erreur lors de la sauvegarde");
    },
  });

  const updatePermission = (toolCode: string, field: keyof ToolPermission, value: unknown) => {
    setPermissions(prev => ({
      ...prev,
      [toolCode]: {
        ...prev[toolCode],
        [field]: value,
      },
    }));
    setHasChanges(true);
  };

  const toggleAllTools = (enabled: boolean) => {
    setPermissions(prev => {
      const updated = { ...prev };
      Object.keys(updated).forEach(code => {
        updated[code] = { ...updated[code], allowed: enabled };
      });
      return updated;
    });
    setHasChanges(true);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72" />
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  const enabledCount = Object.values(permissions).filter(p => p.allowed).length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Permissions Outils Gateway
            </CardTitle>
            <CardDescription>
              {clientName ? `Client: ${clientName} • ` : ""}
              Gérez l'accès aux outils centraux pour les agents déployés
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={enabledCount === AVAILABLE_TOOLS.length ? "default" : "secondary"}>
              {enabledCount}/{AVAILABLE_TOOLS.length} actifs
            </Badge>
            {hasChanges && (
              <Badge variant="outline" className="text-orange-600 border-orange-300">
                <AlertTriangle className="h-3 w-3 mr-1" />
                Non sauvegardé
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Quick actions */}
        <div className="flex items-center gap-2 mb-4">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => toggleAllTools(true)}
          >
            <CheckCircle2 className="h-4 w-4 mr-1" />
            Tout activer
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => toggleAllTools(false)}
          >
            Tout désactiver
          </Button>
          <div className="flex-1" />
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={!hasChanges || saveMutation.isPending}
          >
            {saveMutation.isPending ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Sauvegarder
          </Button>
        </div>

        <Separator className="mb-4" />

        <ScrollArea className="h-[500px] pr-4">
          <div className="space-y-4">
            {AVAILABLE_TOOLS.map(tool => {
              const perm = permissions[tool.code];
              if (!perm) return null;

              const Icon = tool.icon;

              return (
                <div 
                  key={tool.code}
                  className={`p-4 rounded-lg border transition-colors ${
                    perm.allowed 
                      ? "bg-card border-border" 
                      : "bg-muted/30 border-muted opacity-60"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    {/* Icon & Toggle */}
                    <div className="flex flex-col items-center gap-2">
                      <div className={`p-2 rounded-lg ${perm.allowed ? "bg-primary/10" : "bg-muted"}`}>
                        <Icon className={`h-5 w-5 ${perm.allowed ? "text-primary" : "text-muted-foreground"}`} />
                      </div>
                      <Switch
                        checked={perm.allowed}
                        onCheckedChange={(checked) => updatePermission(tool.code, "allowed", checked)}
                      />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium">{tool.name}</h4>
                        <Badge variant="outline" className={getCategoryColor(tool.category)}>
                          {tool.category}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">
                        {tool.description}
                      </p>

                      {/* Rate limits */}
                      {perm.allowed && (
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">
                              Limite / heure
                            </Label>
                            <Input
                              type="number"
                              value={perm.rate_limit_per_hour}
                              onChange={(e) => updatePermission(
                                tool.code, 
                                "rate_limit_per_hour", 
                                parseInt(e.target.value) || 0
                              )}
                              className="h-8"
                              min={0}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">
                              Limite / jour
                            </Label>
                            <Input
                              type="number"
                              value={perm.rate_limit_per_day}
                              onChange={(e) => updatePermission(
                                tool.code, 
                                "rate_limit_per_day", 
                                parseInt(e.target.value) || 0
                              )}
                              className="h-8"
                              min={0}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Code badge */}
                    <code className="text-xs bg-muted px-2 py-1 rounded hidden md:block">
                      {tool.code}
                    </code>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
