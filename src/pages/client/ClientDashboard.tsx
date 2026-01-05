import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  FolderKanban,
  FileText,
  Bot,
  LifeBuoy,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { AccompagnementTimeline } from "@/components/client/AccompagnementTimeline";
import { OnboardingProgress } from "@/components/client/OnboardingProgress";
import { OnboardingWizard } from "@/components/client/OnboardingWizard";

export default function ClientDashboard() {
  const { clientUser } = useClientAuth();

  const { data: stats } = useQuery({
    queryKey: ["client-dashboard-stats", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;

      const [
        projetsRes,
        documentsRes,
        agentsRes,
        ticketsRes,
      ] = await Promise.all([
        supabase.from("projets").select("id, statut, nom_projet"),
        supabase.from("documents").select("id, titre_affiche, statut, created_at").eq("visible_client", true),
        supabase.from("agents_ia").select("id, nom_agent, actif"),
        supabase.from("tickets_support").select("id, titre, statut, created_at"),
      ]);

      const projets = projetsRes.data || [];
      const documents = documentsRes.data || [];
      const agents = agentsRes.data || [];
      const tickets = ticketsRes.data || [];

      return {
        projets: {
          total: projets.length,
          enCours: projets.filter((p) => p.statut === "en_cours").length,
          items: projets.slice(0, 3),
        },
        documents: {
          total: documents.length,
          items: documents.slice(0, 3),
        },
        agents: {
          total: agents.length,
          actifs: agents.filter((a) => a.actif).length,
        },
        tickets: {
          total: tickets.length,
          ouverts: tickets.filter((t) => t.statut === "ouvert" || t.statut === "en_cours").length,
          items: tickets.filter((t) => t.statut !== "resolu").slice(0, 3),
        },
      };
    },
    enabled: !!clientUser?.client_id,
  });

  const { data: clientInfo } = useQuery({
    queryKey: ["client-info", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;
      const { data } = await supabase
        .from("clients")
        .select("nom_entreprise, secteur_activite")
        .eq("id", clientUser.client_id)
        .single();
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  const { data: licence } = useQuery({
    queryKey: ["client-licence", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;
      const { data } = await supabase
        .from("licences")
        .select("plan, date_debut, date_fin, nb_agents_autorises, nb_utilisateurs_autorises, actif")
        .eq("client_id", clientUser.client_id)
        .eq("actif", true)
        .single();
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  const getStatutBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      en_preparation: { label: "En préparation", className: "bg-yellow-500/20 text-yellow-500" },
      en_cours: { label: "En cours", className: "bg-blue-500/20 text-blue-500" },
      suspendu: { label: "Suspendu", className: "bg-orange-500/20 text-orange-500" },
      termine: { label: "Terminé", className: "bg-green-500/20 text-green-500" },
      ouvert: { label: "Ouvert", className: "bg-yellow-500/20 text-yellow-500" },
      resolu: { label: "Résolu", className: "bg-green-500/20 text-green-500" },
      brouillon: { label: "Brouillon", className: "bg-gray-500/20 text-gray-500" },
      valide: { label: "Validé", className: "bg-green-500/20 text-green-500" },
      signe: { label: "Signé", className: "bg-blue-500/20 text-blue-500" },
    };
    const variant = variants[statut] || { label: statut, className: "bg-muted text-muted-foreground" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  const planLabels: Record<string, string> = {
    essentiel: "Essentiel",
    pro: "Pro",
    entreprise: "Entreprise",
    sur_mesure: "Sur mesure",
  };

  return (
    <div className="space-y-6">
      {/* Onboarding */}
      <OnboardingWizard />
      <OnboardingProgress />

      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-display font-bold">
          Bonjour {clientUser?.nom_complet?.split(" ")[0]} 👋
        </h1>
        <p className="text-muted-foreground">
          Bienvenue sur votre espace client {clientInfo?.nom_entreprise && `- ${clientInfo.nom_entreprise}`}
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Projets</p>
                <p className="text-2xl font-bold">{stats?.projets.total || 0}</p>
                {(stats?.projets.enCours ?? 0) > 0 && (
                  <p className="text-xs text-muted-foreground">{stats?.projets.enCours} en cours</p>
                )}
              </div>
              <FolderKanban className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Documents</p>
                <p className="text-2xl font-bold">{stats?.documents.total || 0}</p>
              </div>
              <FileText className="w-8 h-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Agents IA</p>
                <p className="text-2xl font-bold">{stats?.agents.total || 0}</p>
                {(stats?.agents.actifs ?? 0) > 0 && (
                  <p className="text-xs text-muted-foreground">{stats?.agents.actifs} actifs</p>
                )}
              </div>
              <Bot className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Tickets</p>
                <p className="text-2xl font-bold">{stats?.tickets.total || 0}</p>
                {(stats?.tickets.ouverts ?? 0) > 0 && (
                  <p className="text-xs text-yellow-500">{stats?.tickets.ouverts} ouverts</p>
                )}
              </div>
              <LifeBuoy className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Licence Info */}
      {licence && (
        <Card className="bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Votre abonnement</span>
              <Badge className="bg-primary text-primary-foreground">
                {planLabels[licence.plan] || licence.plan}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Agents IA autorisés</p>
                <p className="text-lg font-semibold">
                  {stats?.agents.total || 0} / {licence.nb_agents_autorises}
                </p>
                <Progress 
                  value={((stats?.agents.total || 0) / licence.nb_agents_autorises) * 100} 
                  className="h-2 mt-2"
                />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Utilisateurs autorisés</p>
                <p className="text-lg font-semibold">{licence.nb_utilisateurs_autorises}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Valide jusqu'au</p>
                <p className="text-lg font-semibold">
                  {licence.date_fin 
                    ? format(new Date(licence.date_fin), "dd MMMM yyyy", { locale: fr })
                    : "Illimité"
                  }
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Timeline Accompagnement */}
      <AccompagnementTimeline />

      {/* Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Projets */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Mes projets</CardTitle>
            <Link to="/portail/projets">
              <Button variant="ghost" size="sm">
                Voir tout
                <ArrowUpRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {!stats?.projets.items?.length ? (
              <p className="text-muted-foreground text-sm text-center py-8">
                Aucun projet pour le moment
              </p>
            ) : (
              <div className="space-y-3">
                {stats.projets.items.map((projet: any) => (
                  <div
                    key={projet.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{projet.nom_projet}</p>
                    </div>
                    {getStatutBadge(projet.statut)}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tickets ouverts */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Tickets ouverts</CardTitle>
            <Link to="/portail/support">
              <Button variant="ghost" size="sm">
                Voir tout
                <ArrowUpRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {!stats?.tickets.items?.length ? (
              <div className="text-center py-8">
                <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-2" />
                <p className="text-muted-foreground text-sm">
                  Aucun ticket ouvert
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats.tickets.items.map((ticket: any) => (
                  <div
                    key={ticket.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{ticket.titre}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(ticket.created_at), "dd/MM/yyyy", { locale: fr })}
                      </p>
                    </div>
                    {getStatutBadge(ticket.statut)}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
