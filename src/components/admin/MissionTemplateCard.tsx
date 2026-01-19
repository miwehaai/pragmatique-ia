import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Play, 
  Clock, 
  Zap, 
  Settings,
  ChevronRight,
  Briefcase,
  TrendingUp,
  Megaphone,
  HeadphonesIcon,
  Users,
  Calculator,
  FileText,
  Factory,
  Server,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface MissionTemplate {
  id: string;
  code: string;
  nom: string;
  description: string | null;
  objectif: string | null;
  duree_estimee_minutes: number | null;
  complexite: string;
  outils_requis: string[];
  categorie?: {
    code: string;
    nom: string;
    icone: string;
    couleur: string;
  };
}

interface MissionTemplateCardProps {
  template: MissionTemplate;
  onSelect?: () => void;
  onConfigure?: () => void;
  selected?: boolean;
}

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  ventes: TrendingUp,
  marketing: Megaphone,
  support: HeadphonesIcon,
  rh: Users,
  compta: Calculator,
  documents: FileText,
  production: Factory,
  it: Server,
};

const COMPLEXITY_CONFIG: Record<string, { label: string; color: string }> = {
  low: { label: "Simple", color: "bg-green-500" },
  medium: { label: "Moyen", color: "bg-yellow-500" },
  high: { label: "Complexe", color: "bg-orange-500" },
  expert: { label: "Expert", color: "bg-red-500" },
};

export function MissionTemplateCard({ 
  template, 
  onSelect, 
  onConfigure,
  selected = false 
}: MissionTemplateCardProps) {
  const CategoryIcon = template.categorie?.icone 
    ? CATEGORY_ICONS[template.categorie.code] || Briefcase
    : Briefcase;
  
  const complexity = COMPLEXITY_CONFIG[template.complexite] || COMPLEXITY_CONFIG.medium;

  return (
    <Card 
      className={cn(
        "cursor-pointer transition-all hover:shadow-md",
        selected && "ring-2 ring-primary border-primary"
      )}
      onClick={onSelect}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className={cn(
              "p-2 rounded-lg",
              `bg-${template.categorie?.couleur || 'primary'}-500/10`
            )}>
              <CategoryIcon className={cn(
                "w-4 h-4",
                `text-${template.categorie?.couleur || 'primary'}-500`
              )} />
            </div>
            <div>
              <CardTitle className="text-base">{template.nom}</CardTitle>
              {template.categorie && (
                <p className="text-xs text-muted-foreground">{template.categorie.nom}</p>
              )}
            </div>
          </div>
          <Badge variant="secondary" className="text-xs gap-1">
            <span className={cn("w-2 h-2 rounded-full", complexity.color)} />
            {complexity.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <CardDescription className="line-clamp-2">
          {template.description || template.objectif || "Pas de description"}
        </CardDescription>
        
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          {template.duree_estimee_minutes && (
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              ~{template.duree_estimee_minutes} min
            </span>
          )}
          {template.outils_requis.length > 0 && (
            <span className="flex items-center gap-1">
              <Zap className="w-3 h-3" />
              {template.outils_requis.length} outils
            </span>
          )}
        </div>

        {template.outils_requis.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {template.outils_requis.slice(0, 3).map((tool, idx) => (
              <Badge key={idx} variant="outline" className="text-xs">
                {tool}
              </Badge>
            ))}
            {template.outils_requis.length > 3 && (
              <Badge variant="outline" className="text-xs">
                +{template.outils_requis.length - 3}
              </Badge>
            )}
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <Button 
            size="sm" 
            variant="outline" 
            className="flex-1"
            onClick={(e) => {
              e.stopPropagation();
              onConfigure?.();
            }}
          >
            <Settings className="w-3 h-3 mr-1" />
            Configurer
          </Button>
          <Button 
            size="sm" 
            className="flex-1"
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.();
            }}
          >
            <Play className="w-3 h-3 mr-1" />
            Utiliser
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}