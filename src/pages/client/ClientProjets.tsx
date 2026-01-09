import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  FolderKanban,
  Clock,
  CheckCircle2,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";

interface Projet {
  id: string;
  nom_projet: string;
  statut: string;
  date_debut: string | null;
  created_at: string;
}

interface Avancement {
  id: string;
  etape_id: string;
  statut: string;
  date_debut: string | null;
  date_fin: string | null;
  commentaire: string | null;
  etapes_accompagnement: {
    libelle: string;
    ordre: number;
    description: string | null;
  };
}

export default function ClientProjets() {
  const { clientUser } = useClientAuth();
  const [selectedProjet, setSelectedProjet] = useState<Projet | null>(null);

  const { data: projets = [], isLoading } = useQuery({
    queryKey: ["client-projets", clientUser?.client_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Projet[];
    },
    enabled: !!clientUser?.client_id,
  });

  // Fetch client's active etapes configuration
  const { data: etapesClient = [] } = useQuery({
    queryKey: ["etapes-client", clientUser?.client_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("etapes_client")
        .select("*")
        .eq("client_id", clientUser!.client_id);

      if (error) throw error;
      return data as { id: string; etape_id: string; active: boolean }[];
    },
    enabled: !!clientUser?.client_id,
  });

  const { data: avancements = [] } = useQuery({
    queryKey: ["projet-avancements", selectedProjet?.id],
    queryFn: async () => {
      if (!selectedProjet) return [];
      const { data, error } = await supabase
        .from("avancements_projet")
        .select(`
          id, etape_id, statut, date_debut, date_fin, commentaire,
          etapes_accompagnement (libelle, ordre, description)
        `)
        .eq("projet_id", selectedProjet.id)
        .order("etapes_accompagnement(ordre)", { ascending: true });

      if (error) throw error;
      return data as Avancement[];
    },
    enabled: !!selectedProjet,
  });

  // Filter avancements based on client configuration (if no config, show all)
  const filteredAvancements = avancements.filter((avancement) => {
    if (etapesClient.length === 0) return true; // No config = all active
    const config = etapesClient.find((ec) => ec.etape_id === avancement.etape_id);
    return config ? config.active : true;
  });

  const getStatutBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      en_preparation: { label: "En préparation", className: "bg-yellow-500/20 text-yellow-500" },
      en_cours: { label: "En cours", className: "bg-blue-500/20 text-blue-500" },
      suspendu: { label: "Suspendu", className: "bg-orange-500/20 text-orange-500" },
      termine: { label: "Terminé", className: "bg-green-500/20 text-green-500" },
    };
    const variant = variants[statut] || { label: statut, className: "bg-muted text-muted-foreground" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  const getEtapeStatutIcon = (statut: string) => {
    switch (statut) {
      case "terminee":
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case "en_cours":
        return <Clock className="w-5 h-5 text-blue-500 animate-pulse" />;
      default:
        return <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30" />;
    }
  };

  const calculateProgress = (projetId: string) => {
    if (!filteredAvancements.length) return 0;
    const completed = filteredAvancements.filter(a => a.statut === "terminee").length;
    return Math.round((completed / filteredAvancements.length) * 100);
  };

  return (
    <div className="space-y-6">
      <SectionTitleWithHelp
        title="Mes projets"
        description="Suivez l'avancement de vos projets IA"
        tooltip="Consultez le détail et la progression de chaque projet IA. Cliquez sur un projet pour voir les étapes d'accompagnement et leur statut."
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Clock className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : projets.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <FolderKanban className="w-12 h-12 text-muted-foreground mb-4" />
            <CardTitle className="text-xl mb-2">Aucun projet</CardTitle>
            <p className="text-muted-foreground max-w-md">
              Vous n'avez pas encore de projet en cours. Contactez-nous pour démarrer votre transformation IA.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {projets.map((projet) => (
            <Card
              key={projet.id}
              className="cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => setSelectedProjet(projet)}
            >
              <CardHeader className="flex flex-row items-start justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-lg">{projet.nom_projet}</CardTitle>
                  {projet.date_debut && (
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      Démarré le {format(new Date(projet.date_debut), "dd MMMM yyyy", { locale: fr })}
                    </p>
                  )}
                </div>
                {getStatutBadge(projet.statut)}
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Voir le détail</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Projet Detail Dialog */}
      <Dialog open={!!selectedProjet} onOpenChange={() => setSelectedProjet(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between pr-8">
              <span>{selectedProjet?.nom_projet}</span>
              {selectedProjet && getStatutBadge(selectedProjet.statut)}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            {/* Progress */}
            {filteredAvancements.length > 0 && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Progression globale</span>
                  <span className="font-medium">{calculateProgress(selectedProjet?.id || "")}%</span>
                </div>
                <Progress value={calculateProgress(selectedProjet?.id || "")} className="h-2" />
              </div>
            )}

            {/* Étapes */}
            <div className="space-y-4">
              <h3 className="font-semibold">Étapes d'accompagnement</h3>
              {filteredAvancements.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Les étapes d'avancement seront affichées ici une fois le projet démarré.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredAvancements.map((avancement, index) => (
                    <div
                      key={avancement.id}
                      className="flex gap-4 p-4 rounded-lg bg-muted/50"
                    >
                      <div className="flex flex-col items-center">
                        {getEtapeStatutIcon(avancement.statut)}
                        {index < filteredAvancements.length - 1 && (
                          <div className="w-0.5 h-full bg-muted-foreground/20 mt-2" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-medium">
                              {avancement.etapes_accompagnement?.libelle}
                            </p>
                            {avancement.etapes_accompagnement?.description && (
                              <p className="text-sm text-muted-foreground mt-1">
                                {avancement.etapes_accompagnement.description}
                              </p>
                            )}
                          </div>
                          <Badge
                            variant="outline"
                            className={
                              avancement.statut === "terminee"
                                ? "border-green-500 text-green-500"
                                : avancement.statut === "en_cours"
                                ? "border-blue-500 text-blue-500"
                                : "border-muted-foreground/50"
                            }
                          >
                            {avancement.statut === "terminee"
                              ? "Terminée"
                              : avancement.statut === "en_cours"
                              ? "En cours"
                              : "À venir"}
                          </Badge>
                        </div>
                        {avancement.commentaire && (
                          <p className="text-sm text-muted-foreground mt-2 italic">
                            {avancement.commentaire}
                          </p>
                        )}
                        {(avancement.date_debut || avancement.date_fin) && (
                          <p className="text-xs text-muted-foreground mt-2">
                            {avancement.date_debut &&
                              `Début: ${format(new Date(avancement.date_debut), "dd/MM/yyyy", { locale: fr })}`}
                            {avancement.date_debut && avancement.date_fin && " • "}
                            {avancement.date_fin &&
                              `Fin: ${format(new Date(avancement.date_fin), "dd/MM/yyyy", { locale: fr })}`}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
