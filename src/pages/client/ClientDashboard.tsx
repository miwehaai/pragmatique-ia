import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { useLanguage } from "@/i18n/LanguageContext";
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
} from "lucide-react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { fr, enUS, de, es } from "date-fns/locale";
import { AccompagnementTimeline } from "@/components/client/AccompagnementTimeline";
import { StatCardWithHelp } from "@/components/client/HelpTooltip";
import { BadgeSummary } from "@/components/client/BadgeSummary";
import { QuickActions } from "@/components/client/QuickActions";
import { MiniMonitoring } from "@/components/client/MiniMonitoring";
import { RecentActivity } from "@/components/client/RecentActivity";

const dateLocales = { fr, en: enUS, de, es };

export default function ClientDashboard() {
  const { clientUser } = useClientAuth();
  const { t, language } = useLanguage();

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
    const translatedLabel = t(`portal.status.${statut}`);
    const variants: Record<string, string> = {
      en_preparation: "bg-yellow-500/20 text-yellow-500",
      en_cours: "bg-blue-500/20 text-blue-500",
      suspendu: "bg-orange-500/20 text-orange-500",
      termine: "bg-green-500/20 text-green-500",
      ouvert: "bg-yellow-500/20 text-yellow-500",
      resolu: "bg-green-500/20 text-green-500",
      brouillon: "bg-gray-500/20 text-gray-500",
      valide: "bg-green-500/20 text-green-500",
      signe: "bg-blue-500/20 text-blue-500",
    };
    const className = variants[statut] || "bg-muted text-muted-foreground";
    return <Badge className={className}>{translatedLabel !== `portal.status.${statut}` ? translatedLabel : statut}</Badge>;
  };

  const currentLocale = dateLocales[language] || fr;

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-display font-bold">
          {t('portal.dashboard.hello')} {clientUser?.nom_complet?.split(" ")[0]} 👋
        </h1>
        <p className="text-muted-foreground">
          {t('portal.dashboard.welcome')} {clientInfo?.nom_entreprise && `- ${clientInfo.nom_entreprise}`}
        </p>
      </div>

      {/* Quick Actions */}
      <QuickActions />

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <StatCardWithHelp
              label={t('portal.dashboard.projects')}
              value={stats?.projets.total || 0}
              tooltip={t('portal.dashboard.projectsTooltip')}
              icon={<FolderKanban className="w-8 h-8 text-primary" />}
              subtext={(stats?.projets.enCours ?? 0) > 0 ? `${stats?.projets.enCours} ${t('portal.dashboard.inProgress')}` : undefined}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <StatCardWithHelp
              label={t('portal.dashboard.documents')}
              value={stats?.documents.total || 0}
              tooltip={t('portal.dashboard.documentsTooltip')}
              icon={<FileText className="w-8 h-8 text-purple-500" />}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <StatCardWithHelp
              label={t('portal.dashboard.aiAgents')}
              value={stats?.agents.total || 0}
              tooltip={t('portal.dashboard.agentsTooltip')}
              icon={<Bot className="w-8 h-8 text-primary" />}
              subtext={(stats?.agents.actifs ?? 0) > 0 ? `${stats?.agents.actifs} ${t('portal.dashboard.active')}` : undefined}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <StatCardWithHelp
              label={t('portal.dashboard.tickets')}
              value={stats?.tickets.total || 0}
              tooltip={t('portal.dashboard.ticketsTooltip')}
              icon={<LifeBuoy className="w-8 h-8 text-red-500" />}
              subtext={(stats?.tickets.ouverts ?? 0) > 0 ? `${stats?.tickets.ouverts} ${t('portal.dashboard.open')}` : undefined}
              valueClassName={(stats?.tickets.ouverts ?? 0) > 0 ? "text-yellow-500" : undefined}
            />
          </CardContent>
        </Card>
      </div>

      {/* Licence Info */}
      {licence && (
        <Card className="bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>{t('portal.dashboard.subscription')}</span>
              <Badge className="bg-primary text-primary-foreground">
                {t(`portal.plans.${licence.plan}`) || licence.plan}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">{t('portal.dashboard.authorizedAgents')}</p>
                <p className="text-lg font-semibold">
                  {stats?.agents.total || 0} / {licence.nb_agents_autorises}
                </p>
                <Progress 
                  value={((stats?.agents.total || 0) / licence.nb_agents_autorises) * 100} 
                  className="h-2 mt-2"
                />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t('portal.dashboard.authorizedUsers')}</p>
                <p className="text-lg font-semibold">{licence.nb_utilisateurs_autorises}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t('portal.dashboard.validUntil')}</p>
                <p className="text-lg font-semibold">
                  {licence.date_fin 
                    ? format(new Date(licence.date_fin), "dd MMMM yyyy", { locale: currentLocale })
                    : t('portal.dashboard.unlimited')
                  }
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Mini Monitoring */}
      <MiniMonitoring />

      {/* Timeline Accompagnement */}
      <AccompagnementTimeline />

      {/* Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Badges & Projets */}
        <div className="space-y-6">
          <BadgeSummary />
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">{t('portal.dashboard.myProjects')}</CardTitle>
            <Link to="/portail/projets">
              <Button variant="ghost" size="sm">
                {t('common.seeAll')}
                <ArrowUpRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {!stats?.projets.items?.length ? (
              <p className="text-muted-foreground text-sm text-center py-8">
                {t('portal.dashboard.noProjects')}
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
        </div>

        {/* Activité récente */}
        <RecentActivity />
      </div>
    </div>
  );
}
