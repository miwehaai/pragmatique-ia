import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  LifeBuoy,
  FileText,
  GraduationCap,
  TrendingUp,
  User,
  BookOpen,
} from "lucide-react";

const quickActions = [
  { label: "Nouveau ticket", icon: LifeBuoy, href: "/portail/support", color: "text-red-500", bgColor: "bg-red-500/10" },
  { label: "Mes documents", icon: FileText, href: "/portail/documents", color: "text-purple-500", bgColor: "bg-purple-500/10" },
  { label: "Formation", icon: GraduationCap, href: "/portail/formation", color: "text-blue-500", bgColor: "bg-blue-500/10" },
  { label: "Impact IA", icon: TrendingUp, href: "/portail/impact", color: "text-green-500", bgColor: "bg-green-500/10" },
  { label: "Mon profil", icon: User, href: "/portail/profil", color: "text-primary", bgColor: "bg-primary/10" },
  { label: "Ressources", icon: BookOpen, href: "/portail/ressources", color: "text-amber-500", bgColor: "bg-amber-500/10" },
];

export function QuickActions() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Accès rapides</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
          {quickActions.map((action) => (
            <Link
              key={action.href}
              to={action.href}
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover:bg-muted transition-colors group"
            >
              <div className={`p-3 rounded-full ${action.bgColor} group-hover:scale-110 transition-transform`}>
                <action.icon className={`w-5 h-5 ${action.color}`} />
              </div>
              <span className="text-xs font-medium text-center text-muted-foreground group-hover:text-foreground transition-colors">
                {action.label}
              </span>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
