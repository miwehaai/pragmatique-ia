import { useState } from "react";
import { useClientAuth } from "@/hooks/useClientAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  Key, EyeOff, Calendar, AlertTriangle, CheckCircle, Activity,
  BarChart3, Clock, ChevronDown, Code, Copy, ExternalLink,
  Server, Zap, BookOpen, Terminal
} from "lucide-react";
import { format, differenceInDays, isPast } from "date-fns";
import { fr } from "date-fns/locale";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";
import { toast } from "sonner";

export default function ClientApiKeys() {
  const { clientUser } = useClientAuth();
  const [expandedDocs, setExpandedDocs] = useState(false);

  // Fetch API keys with enhanced data
  const { data: apiKeys, isLoading } = useQuery({
    queryKey: ["client-api-keys", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      
      const { data, error } = await supabase.rpc("get_client_api_keys");
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!clientUser?.client_id,
  });

  // Fetch usage statistics
  const { data: usageStats } = useQuery({
    queryKey: ["client-api-usage", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;
      
      // Get total requests from cles_api
      const { data: keys, error } = await supabase
        .from("cles_api")
        .select("total_requests, last_used_at, statut")
        .eq("client_id", clientUser.client_id);
      
      if (error) throw error;
      
      const totalRequests = keys?.reduce((sum, k) => sum + (k.total_requests || 0), 0) || 0;
      const activeKeys = keys?.filter(k => k.statut === "active").length || 0;
      const lastActivity = keys?.reduce((latest, k) => {
        if (!k.last_used_at) return latest;
        const date = new Date(k.last_used_at);
        return date > latest ? date : latest;
      }, new Date(0));
      
      return {
        totalRequests,
        activeKeys,
        lastActivity: lastActivity && lastActivity.getTime() > 0 ? lastActivity : null,
      };
    },
    enabled: !!clientUser?.client_id,
  });

  const getExpirationStatus = (dateExpiration: string) => {
    const expirationDate = new Date(dateExpiration);
    const daysRemaining = differenceInDays(expirationDate, new Date());
    
    if (isPast(expirationDate)) {
      return { status: "expired", label: "Expirée", variant: "destructive" as const };
    } else if (daysRemaining <= 30) {
      return { status: "warning", label: `Expire dans ${daysRemaining}j`, variant: "outline" as const };
    } else {
      return { status: "valid", label: "Valide", variant: "default" as const };
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copié dans le presse-papier`);
  };

  const apiEndpoint = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/crewai-api`;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SectionTitleWithHelp
          title="Clés API"
          description="Gérez vos clés d'accès API"
          tooltip="Chargement des clés API..."
        />
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionTitleWithHelp
        title="Clés API"
        description="Gérez vos clés d'accès API et intégrez vos agents"
        tooltip="Vos clés API permettent d'authentifier les appels vers les services AI-Partners. Utilisez-les pour intégrer vos agents IA dans vos applications."
      />

      {/* Statistics Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Key className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{usageStats?.activeKeys || 0}</p>
                <p className="text-sm text-muted-foreground">Clés actives</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <BarChart3 className="w-5 h-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{usageStats?.totalRequests?.toLocaleString() || 0}</p>
                <p className="text-sm text-muted-foreground">Requêtes totales</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Activity className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {usageStats?.lastActivity 
                    ? format(usageStats.lastActivity, "dd/MM HH:mm", { locale: fr })
                    : "-"}
                </p>
                <p className="text-sm text-muted-foreground">Dernière activité</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="keys" className="space-y-6">
        <TabsList>
          <TabsTrigger value="keys" className="flex items-center gap-2">
            <Key className="w-4 h-4" />
            Mes clés
          </TabsTrigger>
          <TabsTrigger value="docs" className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            Documentation
          </TabsTrigger>
        </TabsList>

        <TabsContent value="keys" className="space-y-4">
          <Card className="bg-amber-500/10 border-amber-500/30">
            <CardContent className="flex items-start gap-3 pt-4">
              <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-amber-600 dark:text-amber-400">Sécurité renforcée</p>
                <p className="text-muted-foreground">
                  Pour des raisons de sécurité, les clés API sont partiellement masquées. Contactez l'équipe AI-Partners si vous avez besoin d'accéder à une clé complète.
                </p>
              </div>
            </CardContent>
          </Card>

          {apiKeys && apiKeys.length > 0 ? (
            <div className="space-y-4">
              {apiKeys.map((apiKey: any) => {
                const expirationInfo = getExpirationStatus(apiKey.date_expiration);
                
                return (
                  <Card key={apiKey.id} className={!apiKey.active ? "opacity-60" : ""}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <Key className="h-5 w-5 text-primary" />
                          <div>
                            <CardTitle className="text-lg">
                              Clé API
                              {apiKey.commentaire && ` - ${apiKey.commentaire}`}
                            </CardTitle>
                            <CardDescription className="flex items-center gap-2 mt-1">
                              <Calendar className="h-3 w-3" />
                              Générée le {format(new Date(apiKey.date_generation), "d MMMM yyyy", { locale: fr })}
                            </CardDescription>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={apiKey.active ? "default" : "secondary"}>
                            {apiKey.active ? (
                              <><CheckCircle className="h-3 w-3 mr-1" /> Active</>
                            ) : (
                              "Inactive"
                            )}
                          </Badge>
                          <Badge variant={expirationInfo.variant}>
                            {expirationInfo.label}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center gap-2">
                        <code className="flex-1 bg-muted px-3 py-2 rounded-md font-mono text-sm">
                          {apiKey.cle_masquee}
                        </code>
                        <Button
                          variant="outline"
                          size="icon"
                          disabled
                          title="Les clés complètes ne sont pas accessibles pour des raisons de sécurité"
                        >
                          <EyeOff className="h-4 w-4" />
                        </Button>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="font-medium text-muted-foreground">Expiration :</span>{" "}
                          {format(new Date(apiKey.date_expiration), "d MMMM yyyy", { locale: fr })}
                        </div>
                        <div>
                          <span className="font-medium text-muted-foreground">Requêtes :</span>{" "}
                          {(apiKey.total_requests || 0).toLocaleString()}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Key className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Aucune clé API</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  Vos clés API apparaîtront ici une fois générées par l'équipe AI-Partners.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="docs" className="space-y-6">
          {/* API Endpoint */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Server className="w-5 h-5 text-primary" />
                Endpoint API
              </CardTitle>
              <CardDescription>
                Point d'entrée pour toutes vos requêtes API
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <code className="flex-1 bg-muted px-3 py-2 rounded-md font-mono text-sm break-all">
                  {apiEndpoint}
                </code>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => copyToClipboard(apiEndpoint, "Endpoint")}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Available Endpoints */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" />
                Endpoints disponibles
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge className="bg-green-500/10 text-green-600 border-green-500/30">POST</Badge>
                  <div className="flex-1">
                    <code className="text-sm font-medium">/chat</code>
                    <p className="text-sm text-muted-foreground mt-1">
                      Envoyer un message à un agent et recevoir sa réponse
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge className="bg-green-500/10 text-green-600 border-green-500/30">POST</Badge>
                  <div className="flex-1">
                    <code className="text-sm font-medium">/crew/execute</code>
                    <p className="text-sm text-muted-foreground mt-1">
                      Exécuter un crew complet avec plusieurs agents
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/30">GET</Badge>
                  <div className="flex-1">
                    <code className="text-sm font-medium">/status</code>
                    <p className="text-sm text-muted-foreground mt-1">
                      Vérifier le statut de votre clé API et les limites d'utilisation
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Code Examples */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Code className="w-5 h-5 text-primary" />
                Exemples de code
              </CardTitle>
              <CardDescription>
                Copiez ces exemples pour intégrer l'API dans vos applications
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* cURL Example */}
              <Collapsible>
                <CollapsibleTrigger className="flex items-center justify-between w-full p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4" />
                    <span className="font-medium">cURL</span>
                  </div>
                  <ChevronDown className="w-4 h-4" />
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <div className="relative">
                    <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-sm overflow-x-auto">
{`curl -X POST "${apiEndpoint}/chat" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: VOTRE_CLE_API" \\
  -d '{
    "agentId": "ID_AGENT",
    "prompt": "Votre message ici"
  }'`}
                    </pre>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute top-2 right-2"
                      onClick={() => copyToClipboard(
                        `curl -X POST "${apiEndpoint}/chat" -H "Content-Type: application/json" -H "X-API-Key: VOTRE_CLE_API" -d '{"agentId": "ID_AGENT", "prompt": "Votre message ici"}'`,
                        "Exemple cURL"
                      )}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* JavaScript Example */}
              <Collapsible>
                <CollapsibleTrigger className="flex items-center justify-between w-full p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                  <div className="flex items-center gap-2">
                    <Code className="w-4 h-4" />
                    <span className="font-medium">JavaScript / TypeScript</span>
                  </div>
                  <ChevronDown className="w-4 h-4" />
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <div className="relative">
                    <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-sm overflow-x-auto">
{`const response = await fetch("${apiEndpoint}/chat", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": "VOTRE_CLE_API"
  },
  body: JSON.stringify({
    agentId: "ID_AGENT",
    prompt: "Votre message ici"
  })
});

const data = await response.json();
console.log(data.reply);`}
                    </pre>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute top-2 right-2"
                      onClick={() => copyToClipboard(
                        `const response = await fetch("${apiEndpoint}/chat", {\n  method: "POST",\n  headers: {\n    "Content-Type": "application/json",\n    "X-API-Key": "VOTRE_CLE_API"\n  },\n  body: JSON.stringify({\n    agentId: "ID_AGENT",\n    prompt: "Votre message ici"\n  })\n});\n\nconst data = await response.json();\nconsole.log(data.reply);`,
                        "Exemple JavaScript"
                      )}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Python Example */}
              <Collapsible>
                <CollapsibleTrigger className="flex items-center justify-between w-full p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                  <div className="flex items-center gap-2">
                    <Code className="w-4 h-4" />
                    <span className="font-medium">Python</span>
                  </div>
                  <ChevronDown className="w-4 h-4" />
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <div className="relative">
                    <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-sm overflow-x-auto">
{`import requests

response = requests.post(
    "${apiEndpoint}/chat",
    headers={
        "Content-Type": "application/json",
        "X-API-Key": "VOTRE_CLE_API"
    },
    json={
        "agentId": "ID_AGENT",
        "prompt": "Votre message ici"
    }
)

data = response.json()
print(data["reply"])`}
                    </pre>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute top-2 right-2"
                      onClick={() => copyToClipboard(
                        `import requests\n\nresponse = requests.post(\n    "${apiEndpoint}/chat",\n    headers={\n        "Content-Type": "application/json",\n        "X-API-Key": "VOTRE_CLE_API"\n    },\n    json={\n        "agentId": "ID_AGENT",\n        "prompt": "Votre message ici"\n    }\n)\n\ndata = response.json()\nprint(data["reply"])`,
                        "Exemple Python"
                      )}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </CardContent>
          </Card>

          {/* Response Format */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Code className="w-5 h-5 text-primary" />
                Format de réponse
              </CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-sm overflow-x-auto">
{`{
  "success": true,
  "reply": "Réponse de l'agent IA...",
  "source": "server" | "lovable_ai",
  "usage": {
    "remaining": 55,
    "limit": 60,
    "reset_at": "2026-01-16T15:00:00Z"
  }
}`}
              </pre>
            </CardContent>
          </Card>

          {/* Help Card */}
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="flex items-start gap-3 pt-4">
              <BookOpen className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-primary">Besoin d'aide ?</p>
                <p className="text-muted-foreground">
                  Contactez l'équipe AI-Partners pour obtenir de l'aide sur l'intégration de vos agents dans vos applications.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
