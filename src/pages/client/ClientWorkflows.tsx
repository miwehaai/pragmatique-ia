import { useClientAuth } from "@/hooks/useClientAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { GitBranch, Play, FileEdit, Rocket, ArrowRight, Zap, Target, Users, Box } from "lucide-react";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";

const statusConfig = {
  brouillon: { label: "Brouillon", variant: "secondary" as const, icon: FileEdit },
  en_test: { label: "En test", variant: "outline" as const, icon: Play },
  production: { label: "Production", variant: "default" as const, icon: Rocket },
};

export default function ClientWorkflows() {
  const { clientUser } = useClientAuth();

  const { data: workflows, isLoading } = useQuery({
    queryKey: ["client-workflows", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      
      const { data: projets } = await supabase
        .from("projets")
        .select("id")
        .eq("client_id", clientUser.client_id);
      
      if (!projets || projets.length === 0) return [];
      
      const projetIds = projets.map(p => p.id);
      
      const { data, error } = await supabase
        .from("workflows_ia")
        .select("*")
        .in("projet_id", projetIds)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SectionTitleWithHelp
          title="Workflows IA"
          description="Vos workflows d'automatisation IA"
          tooltip="Chargement de vos workflows..."
        />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionTitleWithHelp
        title="Workflows IA"
        description="Vos workflows d'automatisation IA"
        tooltip="Les workflows décrivent les processus automatisés par l'IA : déclencheur, actions, acteurs impliqués et résultats attendus. Suivez leur statut de déploiement ici."
      />

      {workflows && workflows.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {workflows.map((workflow) => {
            const config = statusConfig[workflow.statut];
            const StatusIcon = config.icon;
            
            return (
              <Card key={workflow.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <GitBranch className="h-5 w-5 text-primary" />
                      <CardTitle className="text-lg">{workflow.nom_workflow}</CardTitle>
                    </div>
                    <Badge variant={config.variant} className="flex items-center gap-1">
                      <StatusIcon className="h-3 w-3" />
                      {config.label}
                    </Badge>
                  </div>
                  {workflow.objectif && (
                    <CardDescription>{workflow.objectif}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  {workflow.processus_concerne && (
                    <div className="flex items-center gap-2 text-sm">
                      <Target className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Processus :</span>
                      <span>{workflow.processus_concerne}</span>
                    </div>
                  )}
                  
                  {workflow.declencheur && (
                    <div className="flex items-center gap-2 text-sm">
                      <Zap className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Déclencheur :</span>
                      <span>{workflow.declencheur}</span>
                    </div>
                  )}
                  
                  {workflow.acteurs && (
                    <div className="flex items-center gap-2 text-sm">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Acteurs :</span>
                      <span>{workflow.acteurs}</span>
                    </div>
                  )}

                  {(workflow.entrees || workflow.sorties) && (
                    <div className="flex items-center gap-2 text-sm bg-muted/50 rounded-lg p-2">
                      <Box className="h-4 w-4 text-muted-foreground shrink-0" />
                      {workflow.entrees && <span className="truncate">{workflow.entrees}</span>}
                      {workflow.entrees && workflow.sorties && <ArrowRight className="h-4 w-4 shrink-0" />}
                      {workflow.sorties && <span className="truncate">{workflow.sorties}</span>}
                    </div>
                  )}

                  {workflow.outils_impliques && (
                    <div className="text-xs text-muted-foreground">
                      <span className="font-medium">Outils :</span> {workflow.outils_impliques}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <GitBranch className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Aucun workflow configuré</h3>
            <p className="text-muted-foreground text-center max-w-md">
              Vos workflows d'automatisation IA apparaîtront ici une fois configurés par l'équipe AI-Partners.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
