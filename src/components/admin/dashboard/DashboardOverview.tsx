import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Users,
  ClipboardList,
  FolderKanban,
  FileText,
  Bot,
  LifeBuoy,
  Euro,
  ArrowUpRight,
  AlertCircle,
  FileCheck,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";

const formatCurrency = (amount: number | null) => {
  if (amount === null || amount === undefined) return "0 €";
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

export function DashboardOverview() {
  const { data: stats } = useQuery({
    queryKey: ["dashboard-overview-stats"],
    queryFn: async () => {
      const [
        clientsRes,
        leadsRes,
        projetsRes,
        documentsRes,
        agentsRes,
        ticketsRes,
        docsClientsRes,
        invoicesRes,
      ] = await Promise.all([
        supabase.from("clients").select("id", { count: "exact", head: true }),
        supabase.from("leads").select("id, status", { count: "exact" }),
        supabase.from("projets").select("id, statut", { count: "exact" }),
        supabase.from("documents").select("id", { count: "exact", head: true }),
        supabase.from("agents_ia").select("id, actif", { count: "exact" }),
        supabase.from("tickets_support").select("id, statut", { count: "exact" }),
        supabase.from("documents_client").select("id, valide_admin, commentaire_admin", { count: "exact" }),
        supabase.from("documents").select("montant_ttc, statut").eq("type_document", "invoice").eq("statut", "signe"),
      ]);

      const leads = leadsRes.data || [];
      const projets = projetsRes.data || [];
      const agents = agentsRes.data || [];
      const tickets = ticketsRes.data || [];
      const docsClients = docsClientsRes.data || [];
      const invoices = invoicesRes.data || [];

      const totalRevenue = invoices.reduce((sum, inv) => sum + (inv.montant_ttc || 0), 0);

      return {
        clients: clientsRes.count || 0,
        demandes: {
          total: leads.length,
          nouvelles: leads.filter((d) => d.status === "nouveau").length,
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
        docsClients: {
          total: docsClients.length,
          enAttente: docsClients.filter((d) => !d.valide_admin && !d.commentaire_admin).length,
        },
        revenue: totalRevenue,
      };
    },
  });

  const { data: recentLeads } = useQuery({
    queryKey: ["dashboard-recent-leads"],
    queryFn: async () => {
      const { data } = await supabase
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5);
      return data || [];
    },
  });

  const { data: recentTickets } = useQuery({
    queryKey: ["dashboard-recent-tickets"],
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets_support")
        .select("*, clients(nom_entreprise)")
        .order("created_at", { ascending: false })
        .limit(5);
      return data || [];
    },
  });

  const { data: alerts } = useQuery({
    queryKey: ["dashboard-alerts"],
    queryFn: async () => {
      const [pendingDocsRes, overdueInvoicesRes, criticalTicketsRes] = await Promise.all([
        supabase.from("documents_client").select("id").eq("valide_admin", false).is("commentaire_admin", null),
        supabase.from("documents").select("id").eq("type_document", "invoice").eq("statut", "valide"),
        supabase.from("tickets_support").select("id").eq("statut", "ouvert").eq("priorite", "haute"),
      ]);

      return {
        pendingDocs: pendingDocsRes.data?.length || 0,
        overdueInvoices: overdueInvoicesRes.data?.length || 0,
        criticalTickets: criticalTicketsRes.data?.length || 0,
      };
    },
  });

  const statCards = [
    {
      title: "Chiffre d'affaires",
      value: formatCurrency(stats?.revenue || 0),
      icon: Euro,
      href: "/admin/finances",
      color: "text-green-500",
    },
    {
      title: "Clients",
      value: stats?.clients || 0,
      icon: Users,
      href: "/admin/clients",
      color: "text-blue-500",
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
      title: "Agents IA",
      value: stats?.agents.total || 0,
      badge: stats?.agents.actifs ? `${stats.agents.actifs} actifs` : undefined,
      icon: Bot,
      href: "/admin/agents",
      color: "text-primary",
    },
  ];

  const getStatutBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      nouveau: { label: "Nouveau", className: "bg-yellow-500/20 text-yellow-500" },
      contacte: { label: "Contacté", className: "bg-blue-500/20 text-blue-500" },
      qualifie: { label: "Qualifié", className: "bg-green-500/20 text-green-500" },
      perdu: { label: "Perdu", className: "bg-red-500/20 text-red-500" },
      converti: { label: "Converti", className: "bg-primary/20 text-primary" },
      ouvert: { label: "Ouvert", className: "bg-yellow-500/20 text-yellow-500" },
      en_cours: { label: "En cours", className: "bg-blue-500/20 text-blue-500" },
      resolu: { label: "Résolu", className: "bg-green-500/20 text-green-500" },
    };
    const variant = variants[statut] || { label: statut, className: "bg-muted text-muted-foreground" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  const totalAlerts = (alerts?.pendingDocs || 0) + (alerts?.overdueInvoices || 0) + (alerts?.criticalTickets || 0);

  return (
    <div className="space-y-6">
      {/* Alerts Banner */}
      {totalAlerts > 0 && (
        <Card className="border-orange-500/50 bg-orange-50/50 dark:bg-orange-950/20">
          <CardContent className="py-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-orange-500" />
              <div className="flex-1">
                <p className="font-medium text-orange-700 dark:text-orange-400">
                  {totalAlerts} élément(s) nécessitent votre attention
                </p>
                <div className="flex flex-wrap gap-4 mt-1 text-sm text-orange-600 dark:text-orange-300">
                  {alerts?.pendingDocs > 0 && (
                    <Link to="/admin/documents-clients" className="hover:underline">
                      {alerts.pendingDocs} doc(s) à valider
                    </Link>
                  )}
                  {alerts?.overdueInvoices > 0 && (
                    <Link to="/admin/finances" className="hover:underline">
                      {alerts.overdueInvoices} facture(s) impayée(s)
                    </Link>
                  )}
                  {alerts?.criticalTickets > 0 && (
                    <Link to="/admin/support" className="hover:underline">
                      {alerts.criticalTickets} ticket(s) urgent(s)
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
                  <p className="text-xs mt-1 text-muted-foreground">{stat.badge}</p>
                )}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Link to="/admin/demandes">
          <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
                Demandes
                <ClipboardList className="w-4 h-4 text-yellow-500" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.demandes.total || 0}</div>
              {stats?.demandes.nouvelles ? (
                <p className="text-xs mt-1 text-yellow-600">{stats.demandes.nouvelles} nouvelles</p>
              ) : null}
            </CardContent>
          </Card>
        </Link>
        <Link to="/admin/documents">
          <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
                Documents
                <FileText className="w-4 h-4 text-purple-500" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.documents || 0}</div>
            </CardContent>
          </Card>
        </Link>
        <Link to="/admin/documents-clients">
          <Card className={`hover:border-primary/50 transition-colors cursor-pointer h-full ${(stats?.docsClients?.enAttente || 0) > 0 ? 'border-orange-500/50 bg-orange-50/50 dark:bg-orange-950/20' : ''}`}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
                Docs clients
                <div className="relative">
                  <FileCheck className="w-4 h-4 text-orange-500" />
                  {(stats?.docsClients?.enAttente || 0) > 0 && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 bg-orange-500 rounded-full animate-pulse" />
                  )}
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.docsClients?.total || 0}</div>
              {stats?.docsClients?.enAttente ? (
                <p className="text-xs mt-1 text-orange-600 font-medium">{stats.docsClients.enAttente} en attente</p>
              ) : null}
            </CardContent>
          </Card>
        </Link>
        <Link to="/admin/support">
          <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
                Tickets
                <LifeBuoy className="w-4 h-4 text-red-500" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.tickets?.total || 0}</div>
              {stats?.tickets?.ouverts ? (
                <p className="text-xs mt-1 text-muted-foreground">{stats.tickets.ouverts} ouverts</p>
              ) : null}
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent Leads */}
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
            {recentLeads?.length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-8">
                Aucune demande
              </p>
            ) : (
              <div className="space-y-3">
                {recentLeads?.map((lead) => (
                  <div
                    key={lead.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{lead.company_name}</p>
                      <p className="text-sm text-muted-foreground truncate">
                        {lead.first_name} {lead.last_name} • {lead.email}
                      </p>
                    </div>
                    {getStatutBadge(lead.status)}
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
