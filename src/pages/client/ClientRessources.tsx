import { useClientAuth } from "@/hooks/useClientAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sparkles, FileText, Code, GitBranch, Download, ExternalLink, Lock, Star } from "lucide-react";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";

const categorieConfig = {
  prompts: { label: "Prompts", icon: Sparkles, color: "bg-purple-500/10 text-purple-500" },
  modeles: { label: "Modèles", icon: FileText, color: "bg-blue-500/10 text-blue-500" },
  scripts: { label: "Scripts", icon: Code, color: "bg-green-500/10 text-green-500" },
  workflows: { label: "Workflows", icon: GitBranch, color: "bg-amber-500/10 text-amber-500" },
};

const planOrder = ["essentiel", "pro", "entreprise", "sur_mesure"];

export default function ClientRessources() {
  const { clientUser } = useClientAuth();

  // Get client's current plan
  const { data: licence } = useQuery({
    queryKey: ["client-licence", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;
      
      const { data, error } = await supabase
        .from("licences")
        .select("plan")
        .eq("client_id", clientUser.client_id)
        .eq("actif", true)
        .single();
      
      if (error) return null;
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  const { data: ressources, isLoading } = useQuery({
    queryKey: ["client-ressources"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ressources_exclusives")
        .select("*")
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data;
    },
  });

  const currentPlanIndex = licence?.plan ? planOrder.indexOf(licence.plan) : -1;

  const canAccess = (ressourcePlan: string) => {
    if (currentPlanIndex === -1) return false;
    const ressourcePlanIndex = planOrder.indexOf(ressourcePlan);
    return currentPlanIndex >= ressourcePlanIndex;
  };

  const groupedRessources = ressources?.reduce((acc, ressource) => {
    const categorie = ressource.categorie;
    if (!acc[categorie]) acc[categorie] = [];
    acc[categorie].push(ressource);
    return acc;
  }, {} as Record<string, typeof ressources>) || {};

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SectionTitleWithHelp
          title="Ressources exclusives"
          description="Prompts, modèles, scripts et workflows prêts à l'emploi"
          tooltip="Chargement des ressources..."
        />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  const RessourceCard = ({ ressource }: { ressource: NonNullable<typeof ressources>[0] }) => {
    const config = categorieConfig[ressource.categorie as keyof typeof categorieConfig];
    const Icon = config?.icon || FileText;
    const hasAccess = canAccess(ressource.niveau_acces);

    return (
      <Card className={`hover:shadow-md transition-shadow ${!hasAccess ? "opacity-60" : ""}`}>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className={`p-2 rounded-lg ${config?.color || "bg-muted"}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="capitalize">
                {ressource.niveau_acces.replace("_", " ")}
              </Badge>
              {!hasAccess && <Lock className="h-4 w-4 text-muted-foreground" />}
            </div>
          </div>
          <CardTitle className="text-lg mt-2">{ressource.titre}</CardTitle>
          {ressource.description && (
            <CardDescription>{ressource.description}</CardDescription>
          )}
        </CardHeader>
        <CardContent>
          {ressource.url_telechargement && hasAccess ? (
            <Button asChild className="w-full">
              <a href={ressource.url_telechargement} target="_blank" rel="noopener noreferrer">
                <Download className="h-4 w-4 mr-2" />
                Télécharger
              </a>
            </Button>
          ) : !hasAccess ? (
            <Button variant="secondary" disabled className="w-full">
              <Lock className="h-4 w-4 mr-2" />
              Plan supérieur requis
            </Button>
          ) : (
            <Button variant="outline" disabled className="w-full">
              Bientôt disponible
            </Button>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <SectionTitleWithHelp
          title="Ressources exclusives"
          description="Prompts, modèles, scripts et workflows prêts à l'emploi"
          tooltip="Accédez à une bibliothèque de ressources prêtes à l'emploi selon votre plan. Les prompts, modèles et scripts optimisés vous aident à tirer le meilleur de l'IA."
        />
        {licence?.plan && (
          <Badge variant="secondary" className="flex items-center gap-1">
            <Star className="h-3 w-3" />
            Plan {licence.plan.replace("_", " ")}
          </Badge>
        )}
      </div>

      {ressources && ressources.length > 0 ? (
        <Tabs defaultValue="all" className="space-y-4">
          <TabsList>
            <TabsTrigger value="all">Tout</TabsTrigger>
            {Object.entries(categorieConfig).map(([key, config]) => (
              <TabsTrigger key={key} value={key} className="flex items-center gap-1">
                <config.icon className="h-4 w-4" />
                {config.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="all">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {ressources.map((ressource) => (
                <RessourceCard key={ressource.id} ressource={ressource} />
              ))}
            </div>
          </TabsContent>

          {Object.keys(categorieConfig).map((categorie) => (
            <TabsContent key={categorie} value={categorie}>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {(groupedRessources[categorie] || []).map((ressource) => (
                  <RessourceCard key={ressource.id} ressource={ressource} />
                ))}
                {!groupedRessources[categorie]?.length && (
                  <Card className="col-span-full">
                    <CardContent className="flex flex-col items-center justify-center py-12">
                      <p className="text-muted-foreground">Aucune ressource dans cette catégorie</p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Sparkles className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Aucune ressource disponible</h3>
            <p className="text-muted-foreground text-center max-w-md">
              Les ressources exclusives (prompts, modèles, scripts) apparaîtront ici une fois ajoutées par l'équipe AI-Partners.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
