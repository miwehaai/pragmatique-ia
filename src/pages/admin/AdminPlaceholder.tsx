import { useLocation } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Construction } from "lucide-react";

const pageTitles: Record<string, string> = {
  "/admin/documents-clients": "Documents clients",
  "/admin/workflows": "Workflows IA",
  "/admin/agents": "Agents IA",
  "/admin/monitoring": "Monitoring IA",
  "/admin/impact": "Impact IA",
  "/admin/api-licences": "Clés API & Licences",
  "/admin/integrations": "Intégrations",
  "/admin/formation": "Formation",
  "/admin/ressources": "Ressources exclusives",
  "/admin/support": "Tickets Support",
  "/admin/journal": "Journal d'activité",
};

export default function AdminPlaceholder() {
  const location = useLocation();
  const title = pageTitles[location.pathname] || "Page en construction";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold">{title}</h1>
        <p className="text-muted-foreground">Cette section est en cours de développement</p>
      </div>

      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Construction className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="text-xl mb-2">Section en développement</CardTitle>
          <p className="text-muted-foreground max-w-md">
            Cette fonctionnalité sera bientôt disponible. Elle permettra de gérer {title.toLowerCase()} 
            depuis l'interface d'administration.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
