import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Bell, 
  FileText, 
  LifeBuoy, 
  CheckCircle, 
  AlertCircle,
  FolderKanban 
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { Link } from "react-router-dom";

interface ActivityItem {
  id: string;
  type: "notification" | "document" | "ticket" | "projet";
  title: string;
  description?: string;
  date: string;
  href?: string;
}

export function RecentActivity() {
  const { clientUser } = useClientAuth();

  const { data: activities, isLoading } = useQuery({
    queryKey: ["recent-activity", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];

      const [notificationsRes, documentsRes, ticketsRes, avancementsRes] = await Promise.all([
        // Notifications récentes
        supabase
          .from("notifications_client")
          .select("id, titre, message, created_at, lien, type")
          .eq("client_id", clientUser.client_id)
          .order("created_at", { ascending: false })
          .limit(5),
        
        // Documents récents
        supabase
          .from("documents")
          .select("id, titre_affiche, created_at, statut")
          .eq("visible_client", true)
          .order("created_at", { ascending: false })
          .limit(3),
        
        // Tickets récemment mis à jour
        supabase
          .from("tickets_support")
          .select("id, titre, updated_at, statut")
          .eq("client_id", clientUser.client_id)
          .order("updated_at", { ascending: false })
          .limit(3),
        
        // Avancements projet récents
        supabase
          .from("avancements_projet")
          .select(`
            id, 
            statut, 
            updated_at,
            etapes_accompagnement(libelle),
            projets(nom_projet, client_id)
          `)
          .eq("statut", "terminee")
          .order("updated_at", { ascending: false })
          .limit(3),
      ]);

      const items: ActivityItem[] = [];

      // Mapper les notifications
      (notificationsRes.data || []).forEach((n) => {
        items.push({
          id: `notif-${n.id}`,
          type: "notification",
          title: n.titre,
          description: n.message || undefined,
          date: n.created_at,
          href: n.lien || undefined,
        });
      });

      // Mapper les documents
      (documentsRes.data || []).forEach((d) => {
        items.push({
          id: `doc-${d.id}`,
          type: "document",
          title: `Document: ${d.titre_affiche}`,
          description: d.statut === "valide" ? "Prêt à consulter" : undefined,
          date: d.created_at,
          href: "/portail/documents",
        });
      });

      // Mapper les tickets
      (ticketsRes.data || []).forEach((t) => {
        items.push({
          id: `ticket-${t.id}`,
          type: "ticket",
          title: `Ticket: ${t.titre}`,
          description: t.statut === "resolu" ? "Résolu" : "Mise à jour",
          date: t.updated_at,
          href: "/portail/support",
        });
      });

      // Mapper les avancements (filtrer par client_id)
      (avancementsRes.data || []).forEach((a: any) => {
        if (a.projets?.client_id === clientUser.client_id) {
          items.push({
            id: `avancement-${a.id}`,
            type: "projet",
            title: `Étape validée: ${a.etapes_accompagnement?.libelle || "Étape"}`,
            description: a.projets?.nom_projet || undefined,
            date: a.updated_at,
            href: "/portail/projets",
          });
        }
      });

      // Trier par date et limiter
      return items
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 7);
    },
    enabled: !!clientUser?.client_id,
  });

  const getIcon = (type: ActivityItem["type"]) => {
    switch (type) {
      case "notification":
        return <Bell className="w-4 h-4 text-blue-500" />;
      case "document":
        return <FileText className="w-4 h-4 text-purple-500" />;
      case "ticket":
        return <LifeBuoy className="w-4 h-4 text-red-500" />;
      case "projet":
        return <FolderKanban className="w-4 h-4 text-green-500" />;
      default:
        return <Bell className="w-4 h-4 text-muted-foreground" />;
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Activité récente</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!activities?.length) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Activité récente</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <CheckCircle className="w-12 h-12 text-muted-foreground/50 mx-auto mb-2" />
            <p className="text-muted-foreground text-sm">
              Aucune activité récente
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Activité récente</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {activities.map((activity) => {
            const content = (
              <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                <div className="mt-0.5">{getIcon(activity.type)}</div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{activity.title}</p>
                  {activity.description && (
                    <p className="text-xs text-muted-foreground truncate">
                      {activity.description}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDistanceToNow(new Date(activity.date), { 
                      addSuffix: true, 
                      locale: fr 
                    })}
                  </p>
                </div>
              </div>
            );

            return activity.href ? (
              <Link key={activity.id} to={activity.href}>
                {content}
              </Link>
            ) : (
              <div key={activity.id}>{content}</div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
