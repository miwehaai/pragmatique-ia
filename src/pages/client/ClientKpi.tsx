import { useEffect, useState } from "react";
import { EnhancedKpiDashboard } from "@/components/client/kpi";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";

export default function ClientKpi() {
  const [clientId, setClientId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<"user" | "referent_ia" | "admin_client" | "owner">("user");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchClientInfo = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data: utilisateur } = await supabase
          .from("utilisateurs_client")
          .select("client_id, role_client")
          .eq("user_id", user.id)
          .single();

        if (utilisateur) {
          setClientId(utilisateur.client_id);
          
          // Map role to visibility level
          const role = utilisateur.role_client as string;
          if (role === "admin_client" || role === "owner") {
            setUserRole(role as "admin_client" | "owner");
          } else if (role === "referent_ia") {
            setUserRole("referent_ia");
          } else {
            setUserRole("user");
          }
        }
      } catch (err) {
        console.error("Error fetching client info:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchClientInfo();
  }, []);

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
        <Skeleton className="h-[300px]" />
      </div>
    );
  }

  if (!clientId) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">
          Impossible de charger les KPI. Veuillez vous reconnecter.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6">
      <EnhancedKpiDashboard clientId={clientId} userRole={userRole} />
    </div>
  );
}
