import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ClipboardList,
  LifeBuoy,
  FileCheck,
  ArrowUpRight,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

export function DashboardAdmin() {
  const { data: stats } = useQuery({
    queryKey: ["dashboard-admin-stats"],
    queryFn: async () => {
      const [leadsRes, ticketsRes, docsClientsRes, inscriptionsRes] = await Promise.all([
        supabase.from("leads").select("id, status"),
        supabase.from("tickets_support").select("id, statut, priorite"),
        supabase.from("documents_client").select("id, valide_admin, commentaire_admin"),
        supabase.from("demandes_inscription").select("id, statut"),
      ]);

      const leads = leadsRes.data || [];
      const tickets = ticketsRes.data || [];
      const docsClients = docsClientsRes.data || [];
      const inscriptions = inscriptionsRes.data || [];

      return {
        leads: {
          total: leads.length,
          nouveau: leads.filter(l => l.status === "nouveau").length,
          contacte: leads.filter(l => l.status === "contacte").length,
          qualifie: leads.filter(l => l.status === "qualifie").length,
          converti: leads.filter(l => l.status === "converti").length,
        },
        tickets: {
          total: tickets.length,
          ouverts: tickets.filter(t => t.statut === "ouvert").length,
          enCours: tickets.filter(t => t.statut === "en_cours").length,
          critiques: tickets.filter(t => t.priorite === "haute" && t.statut === "ouvert").length,
        },
        docsClients: {
          total: docsClients.length,
          enAttente: docsClients.filter(d => !d.valide_admin && !d.commentaire_admin).length,
          valides: docsClients.filter(d => d.valide_admin).length,
        },
        inscriptions: {
          total: inscriptions.length,
          enAttente: inscriptions.filter(i => i.statut === "en_attente").length,
        },
      };
    },
  });

  const { data: recentLeads } = useQuery({
    queryKey: ["dashboard-admin-recent-leads"],
    queryFn: async () => {
      const { data } = await supabase
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(6);
      return data || [];
    },
  });

  const { data: recentTickets } = useQuery({
    queryKey: ["dashboard-admin-recent-tickets"],
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets_support")
        .select("*, clients(nom_entreprise)")
        .order("created_at", { ascending: false })
        .limit(6);
      return data || [];
    },
  });

  const getLeadStatusBadge = (status: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      nouveau: { label: "Nouveau", className: "bg-yellow-500/20 text-yellow-600" },
      contacte: { label: "Contacté", className: "bg-blue-500/20 text-blue-600" },
      qualifie: { label: "Qualifié", className: "bg-green-500/20 text-green-600" },
      perdu: { label: "Perdu", className: "bg-red-500/20 text-red-600" },
      converti: { label: "Converti", className: "bg-primary/20 text-primary" },
    };
    const variant = variants[status] || { label: status, className: "bg-muted text-muted-foreground" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  const getTicketStatusBadge = (statut: string, priorite?: string) => {
    if (priorite === "haute" && statut === "ouvert") {
      return <Badge className="bg-red-500/20 text-red-600">Urgent</Badge>;
    }
    const variants: Record<string, { label: string; className: string }> = {
      ouvert: { label: "Ouvert", className: "bg-yellow-500/20 text-yellow-600" },
      en_cours: { label: "En cours", className: "bg-blue-500/20 text-blue-600" },
      resolu: { label: "Résolu", className: "bg-green-500/20 text-green-600" },
    };
    const variant = variants[statut] || { label: statut, className: "bg-muted text-muted-foreground" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Pipeline Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Leads
              <ClipboardList className="w-4 h-4 text-yellow-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.leads.total || 0}</div>
            <div className="flex gap-2 mt-2">
              <Badge variant="secondary" className="text-xs">
                {stats?.leads.nouveau || 0} nouveaux
              </Badge>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Tickets support
              <LifeBuoy className="w-4 h-4 text-red-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.tickets.total || 0}</div>
            <div className="flex gap-2 mt-2">
              {stats?.tickets.critiques ? (
                <Badge className="bg-red-500/20 text-red-600 text-xs">
                  {stats.tickets.critiques} urgent(s)
                </Badge>
              ) : null}
              <Badge variant="secondary" className="text-xs">
                {stats?.tickets.ouverts || 0} ouverts
              </Badge>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Documents clients
              <FileCheck className="w-4 h-4 text-orange-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.docsClients.total || 0}</div>
            <div className="flex gap-2 mt-2">
              {stats?.docsClients.enAttente ? (
                <Badge className="bg-orange-500/20 text-orange-600 text-xs">
                  {stats.docsClients.enAttente} à valider
                </Badge>
              ) : null}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
              Inscriptions
              <ClipboardList className="w-4 h-4 text-blue-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.inscriptions.total || 0}</div>
            <div className="flex gap-2 mt-2">
              {stats?.inscriptions.enAttente ? (
                <Badge className="bg-blue-500/20 text-blue-600 text-xs">
                  {stats.inscriptions.enAttente} en attente
                </Badge>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pipeline Funnel */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pipeline des leads</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-4">
            <div className="text-center p-4 rounded-lg bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-800">
              <div className="text-3xl font-bold text-yellow-600">{stats?.leads.nouveau || 0}</div>
              <p className="text-sm text-yellow-700 dark:text-yellow-400 mt-1">Nouveaux</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800">
              <div className="text-3xl font-bold text-blue-600">{stats?.leads.contacte || 0}</div>
              <p className="text-sm text-blue-700 dark:text-blue-400 mt-1">Contactés</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
              <div className="text-3xl font-bold text-green-600">{stats?.leads.qualifie || 0}</div>
              <p className="text-sm text-green-700 dark:text-green-400 mt-1">Qualifiés</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-primary/10 border border-primary/20">
              <div className="text-3xl font-bold text-primary">{stats?.leads.converti || 0}</div>
              <p className="text-sm text-primary mt-1">Convertis</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent Leads */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Derniers leads</CardTitle>
            <Link to="/admin/demandes">
              <Button variant="ghost" size="sm">
                Voir tout
                <ArrowUpRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentLeads?.map((lead) => (
                <div
                  key={lead.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">{lead.company_name}</p>
                    <p className="text-sm text-muted-foreground truncate">
                      {lead.first_name} {lead.last_name}
                    </p>
                  </div>
                  {getLeadStatusBadge(lead.status)}
                </div>
              ))}
              {recentLeads?.length === 0 && (
                <p className="text-center py-8 text-muted-foreground text-sm">Aucun lead</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Tickets */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Derniers tickets</CardTitle>
            <Link to="/admin/support">
              <Button variant="ghost" size="sm">
                Voir tout
                <ArrowUpRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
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
                  {getTicketStatusBadge(ticket.statut, ticket.priorite)}
                </div>
              ))}
              {recentTickets?.length === 0 && (
                <p className="text-center py-8 text-muted-foreground text-sm">Aucun ticket</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
