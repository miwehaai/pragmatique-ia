import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  Circle,
  Clock,
  ArrowRight,
  Edit,
  Loader2,
  X,
} from "lucide-react";

interface Etape {
  id: string;
  code: string;
  libelle: string;
  description: string | null;
  ordre: number;
}

interface Avancement {
  id: string;
  etape_id: string;
  projet_id: string;
  statut: "non_demarree" | "en_cours" | "terminee";
  date_debut: string | null;
  date_fin: string | null;
  commentaire: string | null;
}

interface ProjetAvancementManagerProps {
  projetId: string;
  projetNom: string;
  clientId: string;
  onClose: () => void;
}

export function ProjetAvancementManager({
  projetId,
  projetNom,
  clientId,
  onClose,
}: ProjetAvancementManagerProps) {
  const queryClient = useQueryClient();
  const [editingEtape, setEditingEtape] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    statut: "non_demarree" as "non_demarree" | "en_cours" | "terminee",
    commentaire: "",
  });

  // Fetch all etapes
  const { data: etapes = [], isLoading: isLoadingEtapes } = useQuery({
    queryKey: ["etapes-accompagnement"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("etapes_accompagnement")
        .select("*")
        .order("ordre", { ascending: true });

      if (error) throw error;
      return data as Etape[];
    },
  });

  // Fetch client's active etapes configuration
  const { data: etapesClient = [] } = useQuery({
    queryKey: ["etapes-client", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("etapes_client")
        .select("*")
        .eq("client_id", clientId);

      if (error) throw error;
      return data as { id: string; etape_id: string; active: boolean }[];
    },
    enabled: !!clientId,
  });

  // Fetch avancements for this project
  const { data: avancements = [], isLoading: isLoadingAvancements } = useQuery({
    queryKey: ["projet-avancements", projetId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("avancements_projet")
        .select("*")
        .eq("projet_id", projetId);

      if (error) throw error;
      return data as Avancement[];
    },
  });

  // Filter etapes based on client configuration (if no config, show all)
  const filteredEtapes = etapes.filter((etape) => {
    if (etapesClient.length === 0) return true; // No config = all active
    const config = etapesClient.find((ec) => ec.etape_id === etape.id);
    return config ? config.active : true;
  });

  // Update or create avancement mutation
  const updateAvancementMutation = useMutation({
    mutationFn: async ({
      etapeId,
      statut,
      commentaire,
    }: {
      etapeId: string;
      statut: "non_demarree" | "en_cours" | "terminee";
      commentaire: string;
    }) => {
      const existingAvancement = avancements.find(
        (a) => a.etape_id === etapeId
      );

      const now = new Date().toISOString();

      if (existingAvancement) {
        const { error } = await supabase
          .from("avancements_projet")
          .update({
            statut,
            commentaire: commentaire || null,
            date_debut:
              statut !== "non_demarree" && !existingAvancement.date_debut
                ? now
                : existingAvancement.date_debut,
            date_fin: statut === "terminee" ? now : null,
          })
          .eq("id", existingAvancement.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from("avancements_projet").insert({
          projet_id: projetId,
          etape_id: etapeId,
          statut,
          commentaire: commentaire || null,
          date_debut: statut !== "non_demarree" ? now : null,
          date_fin: statut === "terminee" ? now : null,
        });

        if (error) throw error;
      }

      // Update project's current step if this is the "en_cours" step
      if (statut === "en_cours") {
        await supabase
          .from("projets")
          .update({ etape_actuelle_id: etapeId })
          .eq("id", projetId);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["projet-avancements", projetId],
      });
      queryClient.invalidateQueries({ queryKey: ["client-projets"] });
      toast.success("Avancement mis à jour");
      setEditingEtape(null);
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de la mise à jour");
    },
  });

  const getAvancementForEtape = (etapeId: string) => {
    return avancements.find((a) => a.etape_id === etapeId);
  };

  const getStepStatus = (
    etapeId: string
  ): "completed" | "current" | "upcoming" => {
    const avancement = getAvancementForEtape(etapeId);
    if (!avancement || avancement.statut === "non_demarree") return "upcoming";
    if (avancement.statut === "terminee") return "completed";
    return "current";
  };

  const getStepIcon = (status: "completed" | "current" | "upcoming") => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-6 h-6 text-green-500" />;
      case "current":
        return <Clock className="w-6 h-6 text-primary animate-pulse" />;
      default:
        return <Circle className="w-6 h-6 text-muted-foreground/40" />;
    }
  };

  const getStatusBadge = (statut: string) => {
    switch (statut) {
      case "terminee":
        return <Badge className="bg-green-100 text-green-800">Terminée</Badge>;
      case "en_cours":
        return <Badge className="bg-blue-100 text-blue-800">En cours</Badge>;
      default:
        return <Badge variant="secondary">Non démarrée</Badge>;
    }
  };

  const handleEditClick = (etapeId: string) => {
    const avancement = getAvancementForEtape(etapeId);
    setEditForm({
      statut: avancement?.statut || "non_demarree",
      commentaire: avancement?.commentaire || "",
    });
    setEditingEtape(etapeId);
  };

  const handleSave = () => {
    if (!editingEtape) return;
    updateAvancementMutation.mutate({
      etapeId: editingEtape,
      statut: editForm.statut,
      commentaire: editForm.commentaire,
    });
  };

  const currentStepIndex = filteredEtapes.findIndex(
    (e) => getStepStatus(e.id) === "current"
  );
  const completedCount = filteredEtapes.filter(
    (e) => getStepStatus(e.id) === "completed"
  ).length;
  const progressPercentage =
    filteredEtapes.length > 0
      ? currentStepIndex >= 0
        ? ((currentStepIndex + 0.5) / filteredEtapes.length) * 100
        : completedCount === filteredEtapes.length
        ? 100
        : 0
      : 0;

  const isLoading = isLoadingEtapes || isLoadingAvancements;

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRight className="w-5 h-5 text-primary" />
            Avancements du projet : {projetNom}
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Progress bar */}
            <div className="relative">
              <div className="h-3 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary to-primary/80 transition-all duration-500"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
              <div className="flex justify-between mt-1">
                <p className="text-xs text-muted-foreground">
                  {completedCount}/{filteredEtapes.length} étapes terminées
                </p>
                <p className="text-xs text-muted-foreground">
                  {Math.round(progressPercentage)}%
                </p>
              </div>
            </div>

            {/* Timeline */}
            <div className="relative">
              <div className="absolute left-3 top-3 bottom-3 w-0.5 bg-muted" />

              <div className="space-y-4">
                {filteredEtapes.map((etape) => {
                  const status = getStepStatus(etape.id);
                  const avancement = getAvancementForEtape(etape.id);
                  const isEditing = editingEtape === etape.id;

                  return (
                    <div key={etape.id} className="relative flex gap-4">
                      {/* Icon */}
                      <div
                        className={cn(
                          "relative z-10 flex items-center justify-center w-6 h-6 rounded-full bg-background",
                          status === "completed" && "ring-2 ring-green-500/20",
                          status === "current" && "ring-2 ring-primary/20"
                        )}
                      >
                        {getStepIcon(status)}
                      </div>

                      {/* Content */}
                      <div
                        className={cn(
                          "flex-1 p-3 rounded-lg border bg-card",
                          status === "upcoming" && "opacity-60"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4
                                className={cn(
                                  "font-medium",
                                  status === "current" && "text-primary"
                                )}
                              >
                                {etape.ordre}. {etape.libelle}
                              </h4>
                              {getStatusBadge(
                                avancement?.statut || "non_demarree"
                              )}
                            </div>
                            {etape.description && (
                              <p className="text-sm text-muted-foreground mt-1">
                                {etape.description}
                              </p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditClick(etape.id)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                        </div>

                        {avancement?.commentaire && !isEditing && (
                          <p className="text-sm text-muted-foreground mt-2 italic border-l-2 border-primary/30 pl-2">
                            {avancement.commentaire}
                          </p>
                        )}

                        {avancement?.date_debut && (
                          <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                            <span>
                              Démarré le:{" "}
                              {format(
                                new Date(avancement.date_debut),
                                "dd/MM/yyyy",
                                { locale: fr }
                              )}
                            </span>
                            {avancement.date_fin && (
                              <span>
                                Terminé le:{" "}
                                {format(
                                  new Date(avancement.date_fin),
                                  "dd/MM/yyyy",
                                  { locale: fr }
                                )}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Edit form */}
                        {isEditing && (
                          <div className="mt-3 p-3 bg-muted/50 rounded-md space-y-3">
                            <div>
                              <label className="text-sm font-medium">
                                Statut
                              </label>
                              <Select
                                value={editForm.statut}
                                onValueChange={(value) =>
                                  setEditForm({
                                    ...editForm,
                                    statut: value as typeof editForm.statut,
                                  })
                                }
                              >
                                <SelectTrigger className="mt-1">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="non_demarree">
                                    Non démarrée
                                  </SelectItem>
                                  <SelectItem value="en_cours">
                                    En cours
                                  </SelectItem>
                                  <SelectItem value="terminee">
                                    Terminée
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <label className="text-sm font-medium">
                                Commentaire (optionnel)
                              </label>
                              <Textarea
                                value={editForm.commentaire}
                                onChange={(e) =>
                                  setEditForm({
                                    ...editForm,
                                    commentaire: e.target.value,
                                  })
                                }
                                placeholder="Notes sur l'avancement..."
                                className="mt-1"
                                rows={2}
                              />
                            </div>
                            <div className="flex gap-2 justify-end">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setEditingEtape(null)}
                              >
                                <X className="w-4 h-4 mr-1" />
                                Annuler
                              </Button>
                              <Button
                                size="sm"
                                onClick={handleSave}
                                disabled={updateAvancementMutation.isPending}
                              >
                                {updateAvancementMutation.isPending ? (
                                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4 mr-1" />
                                )}
                                Enregistrer
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Fermer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
