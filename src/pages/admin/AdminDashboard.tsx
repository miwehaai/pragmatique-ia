import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  ClipboardList,
  FolderKanban,
  FileText,
  Bot,
  LifeBuoy,
  TrendingUp,
  Activity,
  ArrowUpRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function AdminDashboard() {
  const { data: stats } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const [
        clientsRes,
        demandesRes,
        projetsRes,
        documentsRes,
        agentsRes,
        ticketsRes,
      ] = await Promise.all([
        supabase.from("clients").select("id", { count: "exact", head: true }),
        supabase.from("demandes_inscription").select("id, statut", { count: "exact" }),
        supabase.from("projets").select("id, statut", { count: "exact" }),
        supabase.from("documents").select("id", { count: "exact", head: true }),
        supabase.from("agents_ia").select("id, actif", { count: "exact" }),
        supabase.from("tickets_support").select("id, statut", { count: "exact" }),
      ]);

      const demandes = demandesRes.data || [];
      const projets = projetsRes.data || [];
      const agents = agentsRes.data || [];
      const tickets = ticketsRes.data || [];

      return {
        clients: clientsRes.count || 0,
        demandes: {
          total: demandes.length,
          nouvelles: demandes.filter((d) => d.statut === "nouveau").length,
        },
        projets: {
          total: projets.length,
          enCours: projets.filter((p) => p.statut === "en_cours").length,
        },
        documents: documentsRes.count || 0,
        agents: {
          total: agents.length,
          actifs: agents.filter((a) => a.actif).length,
        },
        tickets: {
          total: tickets.length,
          ouverts: tickets.filter((t) => t.statut === "ouvert").length,
        },
      };
    },
  });

  const { data: recentDemandes } = useQuery({
    queryKey: ["recent-demandes"],
    queryFn: async () => {
      const { data } = await supabase
        .from("demandes_inscription")
        .select("*")
        .order("date_demande", { ascending: false })
        .limit(5);
      return data || [];
    },
  });

  const { data: recentTickets } = useQuery({
    queryKey: ["recent-tickets"],
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets_support")
        .select("*, clients(nom_entreprise)")
        .order("created_at", { ascending: false })
        .limit(5);
      return data || [];
    },
  });

  const statCards = [
    {
      title: "Clients",
      value: stats?.clients || 0,
      icon: Users,
      href: "/admin/clients",
      color: "text-blue-500",
    },
    {
      title: "Demandes",
      value: stats?.demandes.total || 0,
      badge: stats?.demandes.nouvelles ? `${stats.demandes.nouvelles} nouvelles` : undefined,
      icon: ClipboardList,
      href: "/admin/demandes",
      color: "text-yellow-500",
    },
    {
      title: "Projets",
      value: stats?.projets.total || 0,
      badge: stats?.projets.enCours ? `${stats.projets.enCours} en cours` : undefined,
      icon: FolderKanban,
      href: "/admin/projets",
      color: "text-green-500",
    },
    {
      title: "Documents",
      value: stats?.documents || 0,
      icon: FileText,
      href: "/admin/documents",
      color: "text-purple-500",
    },
    {
      title: "Agents IA",
      value: stats?.agents.total || 0,
      badge: stats?.agents.actifs ? `${stats.agents.actifs} actifs` : undefined,
      icon: Bot,
      href: "/admin/agents",
      color: "text-primary",
    },
    {
      title: "Tickets",
      value: stats?.tickets.total || 0,
      badge: stats?.tickets.ouverts ? `${stats.tickets.ouverts} ouverts` : undefined,
      icon: LifeBuoy,
      href: "/admin/support",
      color: "text-red-500",
    },
  ];

  const getStatutBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      nouveau: { label: "Nouveau", className: "bg-yellow-500/20 text-yellow-500" },
      en_contact: { label: "En contact", className: "bg-blue-500/20 text-blue-500" },
      qualifie: { label: "Qualifié", className: "bg-green-500/20 text-green-500" },
      refuse: { label: "Refusé", className: "bg-red-500/20 text-red-500" },
      converti: { label: "Converti", className: "bg-primary/20 text-primary" },
      ouvert: { label: "Ouvert", className: "bg-yellow-500/20 text-yellow-500" },
      en_cours: { label: "En cours", className: "bg-blue-500/20 text-blue-500" },
      resolu: { label: "Résolu", className: "bg-green-500/20 text-green-500" },
    };
    const variant = variants[statut] || { label: statut, className: "bg-muted text-muted-foreground" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Vue d'ensemble de l'activité AI-Partners</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {statCards.map((stat) => (
          <Link key={stat.title} to={stat.href}>
            <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
                  {stat.title}
                  <stat.icon className={`w-4 h-4 ${stat.color}`} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                {stat.badge && (
                  <p className="text-xs text-muted-foreground mt-1">{stat.badge}</p>
                )}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent Demandes */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Dernières demandes</CardTitle>
            <Link to="/admin/demandes">
              <Button variant="ghost" size="sm">
                Voir tout
                <ArrowUpRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {recentDemandes?.length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-8">
                Aucune demande d'inscription
              </p>
            ) : (
              <div className="space-y-3">
                {recentDemandes?.map((demande) => (
                  <div
                    key={demande.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{demande.nom_entreprise}</p>
                      <p className="text-sm text-muted-foreground truncate">
                        {demande.nom_contact} • {demande.email_contact}
                      </p>
                    </div>
                    {getStatutBadge(demande.statut)}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Tickets */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Derniers tickets</CardTitle>
            <Link to="/admin/support">
              <Button variant="ghost" size="sm">
                Voir tout
                <ArrowUpRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {recentTickets?.length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-8">
                Aucun ticket support
              </p>
            ) : (
              <div className="space-y-3">
                {recentTickets?.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{ticket.titre}</p>
                      <p className="text-sm text-muted-foreground truncate">
                        {(ticket.clients as any)?.nom_entreprise || "Client inconnu"}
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
