import { useClientAuth } from "@/hooks/useClientAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Puzzle, Check, X, Zap, Settings, Calendar, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";

const complexiteConfig = {
  simple: { label: "Simple", color: "bg-green-500/10 text-green-600" },
  intermediaire: { label: "Intermédiaire", color: "bg-amber-500/10 text-amber-600" },
  avance: { label: "Avancé", color: "bg-red-500/10 text-red-600" },
};

export default function ClientIntegrations() {
  const { clientUser } = useClientAuth();

  // Get all available integrations
  const { data: integrations, isLoading: loadingIntegrations } = useQuery({
    queryKey: ["all-integrations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("integrations")
        .select("*")
        .order("nom", { ascending: true });
      
      if (error) throw error;
      return data;
    },
  });

  // Get client's activated integrations
  const { data: activations, isLoading: loadingActivations } = useQuery({
    queryKey: ["client-activations", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      
      const { data, error } = await supabase
        .from("activations_integration")
        .select("*, integrations(*), projets(nom_projet)")
        .eq("client_id", clientUser.client_id)
        .order("date_activation", { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  const activatedIntegrationIds = new Set(activations?.filter(a => a.actif).map(a => a.integration_id) || []);

  const isLoading = loadingIntegrations || loadingActivations;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SectionTitleWithHelp
          title="Intégrations"
          description="Marketplace et intégrations activées"
          tooltip="Chargement des intégrations..."
        />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionTitleWithHelp
        title="Intégrations"
        description="Marketplace et intégrations activées"
        tooltip="Découvrez les intégrations disponibles pour connecter vos outils métiers (CRM, ERP, messagerie...) à vos agents IA. Contactez AI-Partners pour activer une intégration."
      />

      {/* Summary cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Intégrations disponibles</CardTitle>
            <Puzzle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{integrations?.length || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Activées</CardTitle>
            <Check className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{activatedIntegrationIds.size}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">À découvrir</CardTitle>
            <Zap className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              {(integrations?.length || 0) - activatedIntegrationIds.size}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="active" className="space-y-4">
        <TabsList>
          <TabsTrigger value="active" className="flex items-center gap-1">
            <Check className="h-4 w-4" />
            Mes intégrations ({activatedIntegrationIds.size})
          </TabsTrigger>
          <TabsTrigger value="marketplace" className="flex items-center gap-1">
            <Puzzle className="h-4 w-4" />
            Marketplace ({integrations?.length || 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          {activations && activations.filter(a => a.actif).length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {activations.filter(a => a.actif).map((activation) => {
                const integration = activation.integrations;
                const complexite = complexiteConfig[integration?.niveau_complexite as keyof typeof complexiteConfig];
                
                return (
                  <Card key={activation.id} className="border-green-500/30 bg-green-500/5">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <div className="p-2 bg-green-500/10 rounded-lg">
                            <Settings className="h-5 w-5 text-green-500" />
                          </div>
                          <div>
                            <CardTitle className="text-lg">{integration?.nom}</CardTitle>
                            <code className="text-xs text-muted-foreground">{integration?.code}</code>
                          </div>
                        </div>
                        <Badge variant="default" className="bg-green-500">
                          <Check className="h-3 w-3 mr-1" />
                          Active
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {integration?.description && (
                        <p className="text-sm text-muted-foreground">{integration.description}</p>
                      )}
                      
                      <div className="flex items-center gap-2 text-sm">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span>Activée le {format(new Date(activation.date_activation), "d MMM yyyy", { locale: fr })}</span>
                      </div>

                      {activation.projets && (
                        <div className="text-sm">
                          <span className="text-muted-foreground">Projet :</span>{" "}
                          <span className="font-medium">{activation.projets.nom_projet}</span>
                        </div>
                      )}

                      {activation.commentaire && (
                        <p className="text-xs text-muted-foreground italic">
                          {activation.commentaire}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Settings className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Aucune intégration active</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  Contactez l'équipe AI-Partners pour activer des intégrations sur votre projet.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="marketplace">
          {integrations && integrations.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {integrations.map((integration) => {
                const isActive = activatedIntegrationIds.has(integration.id);
                const complexite = complexiteConfig[integration.niveau_complexite as keyof typeof complexiteConfig];
                
                return (
                  <Card key={integration.id} className={isActive ? "border-green-500/30" : ""}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`p-2 rounded-lg ${isActive ? "bg-green-500/10" : "bg-muted"}`}>
                            <Puzzle className={`h-5 w-5 ${isActive ? "text-green-500" : "text-muted-foreground"}`} />
                          </div>
                          <div>
                            <CardTitle className="text-lg">{integration.nom}</CardTitle>
                            <code className="text-xs text-muted-foreground">{integration.code}</code>
                          </div>
                        </div>
                        {isActive ? (
                          <Badge variant="default" className="bg-green-500">
                            <Check className="h-3 w-3 mr-1" />
                            Active
                          </Badge>
                        ) : (
                          <Badge variant={complexite?.color.includes("green") ? "default" : complexite?.color.includes("amber") ? "outline" : "destructive"} className={complexite?.color}>
                            {complexite?.label}
                          </Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent>
                      {integration.description && (
                        <p className="text-sm text-muted-foreground">{integration.description}</p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Puzzle className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Marketplace en cours de configuration</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  Les intégrations disponibles apparaîtront ici bientôt.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
