import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, Circle, Clock, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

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
  statut: "non_demarree" | "en_cours" | "terminee";
  date_debut: string | null;
  date_fin: string | null;
  commentaire: string | null;
}

export function AccompagnementTimeline() {
  const { clientUser } = useClientAuth();

  // Fetch all etapes
  const { data: etapes = [] } = useQuery({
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

  // Fetch avancements for the client's first active project
  const { data: avancements } = useQuery({
    queryKey: ["client-avancements", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];

      // Get the first active project
      const { data: projets } = await supabase
        .from("projets")
        .select("id")
        .eq("client_id", clientUser.client_id)
        .in("statut", ["en_cours", "en_preparation"])
        .order("created_at", { ascending: false })
        .limit(1);

      if (!projets?.length) return [];

      const { data, error } = await supabase
        .from("avancements_projet")
        .select("*")
        .eq("projet_id", projets[0].id);

      if (error) throw error;
      return data as Avancement[];
    },
    enabled: !!clientUser?.client_id,
  });

  // Filter etapes based on client configuration (if no config, show all)
  const filteredEtapes = etapes.filter((etape) => {
    if (etapesClient.length === 0) return true; // No config = all active
    const config = etapesClient.find((ec) => ec.etape_id === etape.id);
    return config ? config.active : true;
  });

  if (!filteredEtapes.length) {
    return null;
  }

  const getAvancementForEtape = (etapeId: string) => {
    return avancements?.find((a) => a.etape_id === etapeId);
  };

  const getStepStatus = (etapeId: string): "completed" | "current" | "upcoming" => {
    const avancement = getAvancementForEtape(etapeId);
    if (!avancement) return "upcoming";
    if (avancement.statut === "terminee") return "completed";
    if (avancement.statut === "en_cours") return "current";
    return "upcoming";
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

  const currentStepIndex = filteredEtapes.findIndex((e) => getStepStatus(e.id) === "current");
  const progressPercentage = filteredEtapes.length > 0
    ? currentStepIndex >= 0 
      ? ((currentStepIndex + 0.5) / filteredEtapes.length) * 100
      : filteredEtapes.every((e) => getStepStatus(e.id) === "completed") 
        ? 100 
        : 0
    : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <ArrowRight className="w-5 h-5 text-primary" />
          Votre parcours d'accompagnement
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Progress bar */}
        <div className="relative mb-8">
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-primary to-primary/80 transition-all duration-500"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground mt-1 text-right">
            {Math.round(progressPercentage)}% complété
          </p>
        </div>

        {/* Timeline */}
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute left-3 top-3 bottom-3 w-0.5 bg-muted" />

          <div className="space-y-6">
            {filteredEtapes.map((etape, index) => {
              const status = getStepStatus(etape.id);
              const avancement = getAvancementForEtape(etape.id);

              return (
                <div key={etape.id} className="relative flex gap-4">
                  {/* Icon with connector */}
                  <div className={cn(
                    "relative z-10 flex items-center justify-center w-6 h-6 rounded-full bg-background",
                    status === "completed" && "ring-2 ring-green-500/20",
                    status === "current" && "ring-2 ring-primary/20"
                  )}>
                    {getStepIcon(status)}
                  </div>

                  {/* Content */}
                  <div className={cn(
                    "flex-1 pb-2",
                    status === "upcoming" && "opacity-50"
                  )}>
                    <div className="flex items-center gap-2">
                      <h4 className={cn(
                        "font-medium",
                        status === "current" && "text-primary"
                      )}>
                        {etape.libelle}
                      </h4>
                      {status === "current" && (
                        <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                          En cours
                        </span>
                      )}
                    </div>
                    {etape.description && (
                      <p className="text-sm text-muted-foreground mt-1">
                        {etape.description}
                      </p>
                    )}
                    {avancement?.commentaire && status !== "upcoming" && (
                      <p className="text-xs text-muted-foreground/80 mt-2 italic">
                        "{avancement.commentaire}"
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
