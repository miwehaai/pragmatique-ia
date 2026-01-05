import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  GraduationCap,
  PlayCircle,
  CheckCircle2,
  Clock,
  FileText,
  Video,
  BookOpen,
} from "lucide-react";
import { useState } from "react";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";

interface Module {
  id: string;
  code: string;
  titre: string;
  description: string | null;
  type_contenu: string;
  niveau: string;
  url_contenu: string | null;
}

interface Progression {
  id: string;
  module_id: string;
  statut: string;
}

export default function ClientFormation() {
  const { clientUser } = useClientAuth();
  const queryClient = useQueryClient();
  const [activeNiveau, setActiveNiveau] = useState<string>("all");

  const { data: modules = [], isLoading } = useQuery({
    queryKey: ["formation-modules"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("modules_formation")
        .select("*")
        .eq("accessible_client", true)
        .order("niveau", { ascending: true });

      if (error) throw error;
      return data as Module[];
    },
  });

  const { data: progressions = [] } = useQuery({
    queryKey: ["formation-progressions", clientUser?.id],
    queryFn: async () => {
      if (!clientUser?.id) return [];
      const { data, error } = await supabase
        .from("progressions_formation")
        .select("*")
        .eq("utilisateur_id", clientUser.id);

      if (error) throw error;
      return data as Progression[];
    },
    enabled: !!clientUser?.id,
  });

  const updateProgressionMutation = useMutation({
    mutationFn: async ({ moduleId, statut }: { moduleId: string; statut: "non_demarree" | "en_cours" | "terminee" }) => {
      if (!clientUser?.id) throw new Error("User not found");

      const existing = progressions.find((p) => p.module_id === moduleId);
      
      if (existing) {
        const { error } = await supabase
          .from("progressions_formation")
          .update({ statut, date_mise_a_jour: new Date().toISOString() })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("progressions_formation")
          .insert([{
            utilisateur_id: clientUser.id,
            module_id: moduleId,
            statut,
          }]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formation-progressions"] });
    },
  });

  const getModuleStatut = (moduleId: string) => {
    const progression = progressions.find((p) => p.module_id === moduleId);
    return progression?.statut || "non_demarree";
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "video":
        return <Video className="w-5 h-5 text-blue-500" />;
      case "pdf":
        return <FileText className="w-5 h-5 text-red-500" />;
      case "replay":
        return <PlayCircle className="w-5 h-5 text-purple-500" />;
      default:
        return <BookOpen className="w-5 h-5 text-green-500" />;
    }
  };

  const getNiveauBadge = (niveau: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      debutant: { label: "Débutant", className: "bg-green-500/20 text-green-500" },
      intermediaire: { label: "Intermédiaire", className: "bg-yellow-500/20 text-yellow-500" },
      avance: { label: "Avancé", className: "bg-red-500/20 text-red-500" },
    };
    const variant = variants[niveau] || { label: niveau, className: "bg-muted text-muted-foreground" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  const filteredModules = activeNiveau === "all"
    ? modules
    : modules.filter((m) => m.niveau === activeNiveau);

  const completedCount = progressions.filter((p) => p.statut === "terminee").length;
  const progressPercentage = modules.length > 0 ? (completedCount / modules.length) * 100 : 0;

  return (
    <div className="space-y-6">
      <SectionTitleWithHelp
        title="Formation"
        description="Développez vos compétences en IA"
        tooltip="Accédez à des modules de formation adaptés à votre niveau pour maîtriser l'utilisation des outils IA. Suivez votre progression et validez chaque module."
      />

      {/* Progress Card */}
      <Card className="bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5" />
            Votre progression
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">
                {completedCount} modules complétés sur {modules.length}
              </span>
              <span className="font-medium">{Math.round(progressPercentage)}%</span>
            </div>
            <Progress value={progressPercentage} className="h-2" />
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <Button
          variant={activeNiveau === "all" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveNiveau("all")}
        >
          Tous
        </Button>
        <Button
          variant={activeNiveau === "debutant" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveNiveau("debutant")}
        >
          Débutant
        </Button>
        <Button
          variant={activeNiveau === "intermediaire" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveNiveau("intermediaire")}
        >
          Intermédiaire
        </Button>
        <Button
          variant={activeNiveau === "avance" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveNiveau("avance")}
        >
          Avancé
        </Button>
      </div>

      {/* Modules Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Clock className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : filteredModules.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <GraduationCap className="w-12 h-12 text-muted-foreground mb-4" />
            <CardTitle className="text-xl mb-2">Aucun module disponible</CardTitle>
            <p className="text-muted-foreground">
              Les modules de formation seront bientôt disponibles.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredModules.map((module) => {
            const statut = getModuleStatut(module.id);
            const isCompleted = statut === "terminee";
            const isInProgress = statut === "en_cours";

            return (
              <Card
                key={module.id}
                className={cn(
                  "transition-all",
                  isCompleted && "border-green-500/50 bg-green-500/5"
                )}
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {getTypeIcon(module.type_contenu)}
                      {getNiveauBadge(module.niveau)}
                    </div>
                    {isCompleted && (
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                    )}
                    {isInProgress && (
                      <Clock className="w-5 h-5 text-blue-500" />
                    )}
                  </div>
                  <CardTitle className="text-lg mt-2">{module.titre}</CardTitle>
                  {module.description && (
                    <CardDescription>{module.description}</CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex gap-2">
                    {!isCompleted && (
                      <Button
                        variant={isInProgress ? "default" : "outline"}
                        className="flex-1"
                        onClick={() => {
                          if (!isInProgress) {
                            updateProgressionMutation.mutate({
                              moduleId: module.id,
                              statut: "en_cours",
                            });
                          }
                          if (module.url_contenu) {
                            window.open(module.url_contenu, "_blank");
                          }
                        }}
                      >
                        <PlayCircle className="w-4 h-4 mr-2" />
                        {isInProgress ? "Continuer" : "Commencer"}
                      </Button>
                    )}
                    {isInProgress && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          updateProgressionMutation.mutate({
                            moduleId: module.id,
                            statut: "terminee",
                          })
                        }
                      >
                        <CheckCircle2 className="w-4 h-4 mr-2" />
                        Terminer
                      </Button>
                    )}
                    {isCompleted && (
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={() => {
                          if (module.url_contenu) {
                            window.open(module.url_contenu, "_blank");
                          }
                        }}
                      >
                        Revoir
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Helper import
import { cn } from "@/lib/utils";
