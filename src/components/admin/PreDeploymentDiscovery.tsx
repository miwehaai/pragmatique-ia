import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Globe,
  Server,
  Key,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronDown,
  Eye,
  FileText,
  Palette,
  Code,
  Link2,
  Building,
  Sparkles,
  RefreshCw,
  Lock,
  Database,
  Zap,
} from "lucide-react";

export interface DiscoveryConfig {
  websiteUrl: string;
  serverEndpoint: string;
  serverAuthType: "none" | "api_key" | "basic" | "bearer";
  serverApiKey: string;
  serverUsername: string;
  serverPassword: string;
  serverBearerToken: string;
}

export interface DiscoveryResult {
  success: boolean;
  website?: {
    summary: string;
    tech_stack: Record<string, string[]>;
    branding: {
      colors?: Record<string, string>;
      logo?: string;
      fonts?: Array<{ family: string }>;
    };
    key_pages: string[];
    business_type: string;
  };
  integrations?: Array<{
    code: string;
    name: string;
    status: "connected" | "error";
    capabilities: string[];
  }>;
  serverConnection?: {
    status: "connected" | "error";
    latency?: number;
    version?: string;
    models?: string[];
    message?: string;
  };
  discovered_at: string;
}

interface PreDeploymentDiscoveryProps {
  clientId?: string | null;
  config: DiscoveryConfig;
  onConfigChange: (config: DiscoveryConfig) => void;
  discoveryResult: DiscoveryResult | null;
  onDiscoveryComplete: (result: DiscoveryResult) => void;
  isExternal: boolean;
}

export function PreDeploymentDiscovery({
  clientId,
  config,
  onConfigChange,
  discoveryResult,
  onDiscoveryComplete,
  isExternal,
}: PreDeploymentDiscoveryProps) {
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveryProgress, setDiscoveryProgress] = useState(0);
  const [discoveryStep, setDiscoveryStep] = useState<string>("");
  const [showAuthDetails, setShowAuthDetails] = useState(false);

  const runDiscovery = async () => {
    setIsDiscovering(true);
    setDiscoveryProgress(0);
    setDiscoveryStep("Initialisation...");

    const result: DiscoveryResult = {
      success: true,
      discovered_at: new Date().toISOString(),
    };

    try {
      // Step 1: Website analysis
      if (config.websiteUrl) {
        setDiscoveryStep("Analyse du site web...");
        setDiscoveryProgress(20);

        const { data: webData, error: webError } = await supabase.functions.invoke(
          "client-web-analyzer",
          {
            body: {
              url: config.websiteUrl,
              clientId: clientId,
              mode: "scrape",
              options: { formats: ["markdown", "html", "links", "branding"] },
            },
          }
        );

        if (!webError && webData?.success) {
          const techStack = webData.data?.tech_stack || {};
          const branding = webData.data?.branding || {};
          const links = webData.data?.links || [];
          const markdown = webData.data?.markdown || "";

          // Detect business type
          const businessType = detectBusinessType(markdown);

          result.website = {
            summary:
              webData.data?.metadata?.description ||
              markdown.substring(0, 300) + "...",
            tech_stack: techStack,
            branding: branding,
            key_pages: links.slice(0, 10),
            business_type: businessType,
          };
        }

        setDiscoveryProgress(50);
      }

      // Step 2: Server connection test (if external)
      if (isExternal && config.serverEndpoint) {
        setDiscoveryStep("Test de connexion au serveur...");
        setDiscoveryProgress(60);

        const authHeaders: Record<string, string> = {};

        if (config.serverAuthType === "api_key" && config.serverApiKey) {
          authHeaders["X-API-Key"] = config.serverApiKey;
        } else if (
          config.serverAuthType === "basic" &&
          config.serverUsername &&
          config.serverPassword
        ) {
          const credentials = btoa(
            `${config.serverUsername}:${config.serverPassword}`
          );
          authHeaders["Authorization"] = `Basic ${credentials}`;
        } else if (config.serverAuthType === "bearer" && config.serverBearerToken) {
          authHeaders["Authorization"] = `Bearer ${config.serverBearerToken}`;
        }

        const { data: connData, error: connError } = await supabase.functions.invoke(
          "crewai-test-connection",
          {
            body: {
              endpoint: config.serverEndpoint,
              headers: authHeaders,
            },
          }
        );

        if (!connError && connData) {
          result.serverConnection = {
            status: connData.success ? "connected" : "error",
            latency: connData.latency,
            version: connData.version,
            models: connData.models || [],
            message: connData.error,
          };
        } else {
          result.serverConnection = {
            status: "error",
            message: connError?.message || "Connexion échouée",
          };
        }

        setDiscoveryProgress(80);
      }

      // Step 3: Check client integrations
      if (clientId) {
        setDiscoveryStep("Vérification des intégrations...");
        setDiscoveryProgress(90);

        const { data: integrations } = await supabase
          .from("client_integrations")
          .select(
            `
            id,
            actif,
            connection_status,
            integration_templates(code, nom, categorie)
          `
          )
          .eq("client_id", clientId)
          .eq("actif", true);

        if (integrations && integrations.length > 0) {
          result.integrations = integrations.map((int: any) => {
            const template = int.integration_templates as any;
            return {
              code: template?.code || "unknown",
              name: template?.nom || "Unknown",
              status: int.connection_status === "connected" ? "connected" : "error",
              capabilities: getIntegrationCapabilities(template?.code),
            };
          });
        }
      }

      setDiscoveryProgress(100);
      setDiscoveryStep("Découverte terminée !");
      onDiscoveryComplete(result);
      toast.success("Découverte du contexte terminée !");
    } catch (err) {
      console.error("Discovery error:", err);
      result.success = false;
      toast.error("Erreur lors de la découverte");
    } finally {
      setIsDiscovering(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Website URL */}
      <Card className="border-2">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Globe className="w-4 h-4 text-primary" />
            Site web de la cible
            <Badge variant="outline" className="ml-auto">
              Base de connaissances
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="website-url">URL du site internet</Label>
            <div className="flex gap-2">
              <Input
                id="website-url"
                value={config.websiteUrl}
                onChange={(e) =>
                  onConfigChange({ ...config, websiteUrl: e.target.value })
                }
                placeholder="https://example.com"
                className="flex-1"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              L'équipe IA analysera ce site pour construire sa base de connaissances
              (branding, activité, structure, technologies).
            </p>
          </div>
        </CardContent>
      </Card>

      {/* External Server Configuration */}
      <AnimatePresence>
        {isExternal && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <Card className="border-2 border-accent/30">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Server className="w-4 h-4 text-accent" />
                  Connexion au serveur externe
                  <Badge variant="secondary" className="ml-auto">
                    Authentification
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>URL du serveur CrewAI/Ollama</Label>
                  <Input
                    value={config.serverEndpoint}
                    onChange={(e) =>
                      onConfigChange({ ...config, serverEndpoint: e.target.value })
                    }
                    placeholder="https://ollama.client.com"
                  />
                </div>

                {/* Auth Type Selection */}
                <div className="space-y-3">
                  <Label className="flex items-center gap-2">
                    <Lock className="w-4 h-4" />
                    Type d'authentification
                  </Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { value: "none", label: "Aucune" },
                        { value: "api_key", label: "API Key" },
                        { value: "basic", label: "Basic Auth" },
                        { value: "bearer", label: "Bearer Token" },
                      ] as const
                    ).map((authType) => (
                      <Button
                        key={authType.value}
                        type="button"
                        variant={
                          config.serverAuthType === authType.value
                            ? "default"
                            : "outline"
                        }
                        size="sm"
                        onClick={() =>
                          onConfigChange({
                            ...config,
                            serverAuthType: authType.value,
                          })
                        }
                        className="text-xs"
                      >
                        {authType.label}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Auth Details */}
                <AnimatePresence>
                  {config.serverAuthType !== "none" && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-3 pt-2"
                    >
                      <Collapsible open={showAuthDetails} onOpenChange={setShowAuthDetails}>
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" size="sm" className="w-full justify-between">
                            <span className="flex items-center gap-2">
                              <Key className="w-4 h-4" />
                              Secrets d'authentification
                            </span>
                            <ChevronDown
                              className={cn(
                                "w-4 h-4 transition-transform",
                                showAuthDetails && "rotate-180"
                              )}
                            />
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent className="space-y-3 pt-3">
                          {config.serverAuthType === "api_key" && (
                            <div className="space-y-2">
                              <Label>Clé API</Label>
                              <Input
                                type="password"
                                value={config.serverApiKey}
                                onChange={(e) =>
                                  onConfigChange({
                                    ...config,
                                    serverApiKey: e.target.value,
                                  })
                                }
                                placeholder="sk-..."
                              />
                            </div>
                          )}

                          {config.serverAuthType === "basic" && (
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-2">
                                <Label>Nom d'utilisateur</Label>
                                <Input
                                  value={config.serverUsername}
                                  onChange={(e) =>
                                    onConfigChange({
                                      ...config,
                                      serverUsername: e.target.value,
                                    })
                                  }
                                  placeholder="admin"
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>Mot de passe</Label>
                                <Input
                                  type="password"
                                  value={config.serverPassword}
                                  onChange={(e) =>
                                    onConfigChange({
                                      ...config,
                                      serverPassword: e.target.value,
                                    })
                                  }
                                />
                              </div>
                            </div>
                          )}

                          {config.serverAuthType === "bearer" && (
                            <div className="space-y-2">
                              <Label>Bearer Token</Label>
                              <Textarea
                                value={config.serverBearerToken}
                                onChange={(e) =>
                                  onConfigChange({
                                    ...config,
                                    serverBearerToken: e.target.value,
                                  })
                                }
                                placeholder="eyJhbGciOiJIUzI1NiIs..."
                                className="font-mono text-xs"
                                rows={3}
                              />
                            </div>
                          )}
                        </CollapsibleContent>
                      </Collapsible>
                    </motion.div>
                  )}
                </AnimatePresence>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Discovery Button & Progress */}
      <Card className="border-2 border-primary/30 bg-primary/5">
        <CardContent className="pt-6">
          {!isDiscovering && !discoveryResult && (
            <Button
              onClick={runDiscovery}
              disabled={!config.websiteUrl && !config.serverEndpoint}
              size="lg"
              className="w-full h-14 text-lg font-bold bg-gradient-to-r from-primary to-accent"
            >
              <Sparkles className="w-5 h-5 mr-2" />
              Lancer la découverte de contexte
            </Button>
          )}

          {isDiscovering && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
                <div className="flex-1">
                  <div className="font-medium">{discoveryStep}</div>
                  <Progress value={discoveryProgress} className="h-2 mt-2" />
                </div>
                <Badge variant="outline">{discoveryProgress}%</Badge>
              </div>
            </div>
          )}

          {discoveryResult && !isDiscovering && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-primary" />
                <span className="font-medium">Découverte terminée</span>
              </div>
              <Button variant="outline" size="sm" onClick={runDiscovery}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Relancer
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Discovery Results */}
      {discoveryResult && <DiscoveryReport result={discoveryResult} />}
    </div>
  );
}

// Discovery Report Component
function DiscoveryReport({ result }: { result: DiscoveryResult }) {
  const [expandedSections, setExpandedSections] = useState<string[]>([
    "website",
    "server",
  ]);

  const toggleSection = (section: string) => {
    setExpandedSections((prev) =>
      prev.includes(section)
        ? prev.filter((s) => s !== section)
        : [...prev, section]
    );
  };

  return (
    <Card className="border-2 overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" />
          Rapport de découverte
          <Badge variant="outline" className="ml-auto">
            {new Date(result.discovered_at).toLocaleString("fr-FR")}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
        {/* Website Analysis */}
        {result.website && (
          <Collapsible
            open={expandedSections.includes("website")}
            onOpenChange={() => toggleSection("website")}
          >
            <CollapsibleTrigger className="flex items-center justify-between w-full p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors">
              <div className="flex items-center gap-3">
                <Globe className="w-5 h-5 text-primary" />
                <span className="font-medium">Analyse du site web</span>
                <Badge>{result.website.business_type}</Badge>
              </div>
              <ChevronDown
                className={cn(
                  "w-4 h-4 transition-transform",
                  expandedSections.includes("website") && "rotate-180"
                )}
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-3 space-y-4">
              {/* Summary */}
              <div className="p-3 bg-muted rounded-lg">
                <Label className="text-xs text-muted-foreground">Résumé</Label>
                <p className="text-sm mt-1">{result.website.summary}</p>
              </div>

              {/* Tech Stack */}
              {Object.keys(result.website.tech_stack).length > 0 && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Code className="w-4 h-4" />
                    Stack technique
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(result.website.tech_stack).map(
                      ([category, techs]) =>
                        (techs as string[]).map((tech) => (
                          <Badge key={tech} variant="secondary">
                            {tech}
                          </Badge>
                        ))
                    )}
                  </div>
                </div>
              )}

              {/* Branding */}
              {result.website.branding && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Palette className="w-4 h-4" />
                    Branding détecté
                  </Label>
                  <div className="flex flex-wrap gap-3 items-center">
                    {result.website.branding.colors &&
                      Object.entries(result.website.branding.colors).map(
                        ([name, color]) => (
                          <div
                            key={name}
                            className="flex items-center gap-2 text-xs"
                          >
                            <div
                              className="w-5 h-5 rounded border"
                              style={{ backgroundColor: color as string }}
                            />
                            <span>{name}</span>
                          </div>
                        )
                      )}
                    {result.website.branding.fonts?.map((font) => (
                      <Badge key={font.family} variant="outline">
                        {font.family}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Key Pages */}
              {result.website.key_pages.length > 0 && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Link2 className="w-4 h-4" />
                    Pages clés ({result.website.key_pages.length})
                  </Label>
                  <div className="flex flex-wrap gap-1">
                    {result.website.key_pages.slice(0, 6).map((page) => (
                      <Badge
                        key={page}
                        variant="outline"
                        className="text-xs font-mono truncate max-w-[200px]"
                      >
                        {new URL(page).pathname || "/"}
                      </Badge>
                    ))}
                    {result.website.key_pages.length > 6 && (
                      <Badge variant="outline" className="text-xs">
                        +{result.website.key_pages.length - 6} autres
                      </Badge>
                    )}
                  </div>
                </div>
              )}
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Server Connection */}
        {result.serverConnection && (
          <Collapsible
            open={expandedSections.includes("server")}
            onOpenChange={() => toggleSection("server")}
          >
            <CollapsibleTrigger
              className={cn(
                "flex items-center justify-between w-full p-3 rounded-lg transition-colors",
                result.serverConnection.status === "connected"
                  ? "bg-primary/10 hover:bg-primary/20"
                  : "bg-destructive/10 hover:bg-destructive/20"
              )}
            >
              <div className="flex items-center gap-3">
                <Server
                  className={cn(
                    "w-5 h-5",
                    result.serverConnection.status === "connected"
                      ? "text-primary"
                      : "text-destructive"
                  )}
                />
                <span className="font-medium">Connexion serveur</span>
                <Badge
                  variant={
                    result.serverConnection.status === "connected"
                      ? "default"
                      : "destructive"
                  }
                >
                  {result.serverConnection.status === "connected"
                    ? "Connecté"
                    : "Erreur"}
                </Badge>
              </div>
              <ChevronDown
                className={cn(
                  "w-4 h-4 transition-transform",
                  expandedSections.includes("server") && "rotate-180"
                )}
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-3 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-muted rounded-lg">
                  <div className="text-xs text-muted-foreground">Latence</div>
                  <div className="font-mono font-bold">
                    {result.serverConnection.latency || "-"}ms
                  </div>
                </div>
                <div className="p-3 bg-muted rounded-lg">
                  <div className="text-xs text-muted-foreground">Version</div>
                  <div className="font-mono">
                    {result.serverConnection.version || "N/A"}
                  </div>
                </div>
                <div className="p-3 bg-muted rounded-lg">
                  <div className="text-xs text-muted-foreground">Modèles</div>
                  <div className="font-mono">
                    {result.serverConnection.models?.length || 0}
                  </div>
                </div>
              </div>

              {result.serverConnection.models &&
                result.serverConnection.models.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {result.serverConnection.models.map((model) => (
                      <Badge key={model} variant="secondary">
                        {model}
                      </Badge>
                    ))}
                  </div>
                )}

              {result.serverConnection.message && (
                <div className="p-3 bg-destructive/10 rounded-lg text-destructive text-sm">
                  {result.serverConnection.message}
                </div>
              )}
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Integrations */}
        {result.integrations && result.integrations.length > 0 && (
          <Collapsible
            open={expandedSections.includes("integrations")}
            onOpenChange={() => toggleSection("integrations")}
          >
            <CollapsibleTrigger className="flex items-center justify-between w-full p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors">
              <div className="flex items-center gap-3">
                <Zap className="w-5 h-5 text-accent" />
                <span className="font-medium">Intégrations actives</span>
                <Badge variant="secondary">
                  {result.integrations.length} service(s)
                </Badge>
              </div>
              <ChevronDown
                className={cn(
                  "w-4 h-4 transition-transform",
                  expandedSections.includes("integrations") && "rotate-180"
                )}
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-3 space-y-2">
              {result.integrations.map((integration) => (
                <div
                  key={integration.code}
                  className={cn(
                    "flex items-center justify-between p-3 rounded-lg border",
                    integration.status === "connected"
                      ? "bg-primary/5 border-primary/30"
                      : "bg-destructive/5 border-destructive/30"
                  )}
                >
                  <div className="flex items-center gap-3">
                    {integration.status === "connected" ? (
                      <CheckCircle2 className="w-4 h-4 text-primary" />
                    ) : (
                      <XCircle className="w-4 h-4 text-destructive" />
                    )}
                    <span className="font-medium">{integration.name}</span>
                  </div>
                  <div className="flex gap-1">
                    {integration.capabilities.slice(0, 3).map((cap) => (
                      <Badge key={cap} variant="outline" className="text-xs">
                        {cap}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>
        )}

        <Separator />

        {/* Summary */}
        <div className="p-4 bg-gradient-to-r from-primary/10 to-accent/10 rounded-lg">
          <div className="flex items-center gap-3 mb-3">
            <CheckCircle2 className="w-5 h-5 text-primary" />
            <span className="font-semibold">Contexte prêt pour le déploiement</span>
          </div>
          <p className="text-sm text-muted-foreground">
            L'équipe IA a analysé les sources de données disponibles. Ces informations
            seront injectées dans le contexte de chaque agent au déploiement pour
            assurer une connaissance approfondie de la cible.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

// Helper functions
function detectBusinessType(content: string): string {
  const text = content.toLowerCase();
  if (text.includes("e-commerce") || text.includes("shop") || text.includes("acheter"))
    return "E-commerce";
  if (text.includes("saas") || text.includes("software") || text.includes("platform"))
    return "SaaS";
  if (text.includes("agence") || text.includes("agency") || text.includes("consulting"))
    return "Agence/Consulting";
  if (text.includes("restaurant") || text.includes("menu") || text.includes("réservation"))
    return "Restaurant";
  if (
    text.includes("immobilier") ||
    text.includes("real estate") ||
    text.includes("property")
  )
    return "Immobilier";
  return "Entreprise générale";
}

function getIntegrationCapabilities(code: string | undefined): string[] {
  const capabilities: Record<string, string[]> = {
    hubspot: ["Contacts", "Deals", "Pipeline"],
    salesforce: ["Contacts", "Opportunities", "Reports"],
    pipedrive: ["Persons", "Deals", "Activities"],
    notion: ["Databases", "Pages", "Search"],
    gmail: ["Emails", "Send"],
    stripe: ["Payments", "Subscriptions"],
  };
  return capabilities[code || ""] || [];
}
