import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Trophy, Rocket, UserCheck, Compass, Crown,
  BookOpen, GraduationCap, Award, Bot, Zap,
  Sparkles, MessageCircle, Megaphone, Lock
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface BadgeCardProps {
  nom: string;
  description: string | null;
  icone: string;
  couleur: string;
  unlocked: boolean;
  dateObtention?: string;
  size?: "sm" | "md" | "lg";
}

const iconMap: Record<string, React.ElementType> = {
  trophy: Trophy,
  rocket: Rocket,
  "user-check": UserCheck,
  compass: Compass,
  crown: Crown,
  "book-open": BookOpen,
  "graduation-cap": GraduationCap,
  award: Award,
  bot: Bot,
  zap: Zap,
  sparkles: Sparkles,
  "message-circle": MessageCircle,
  megaphone: Megaphone,
};

const colorMap: Record<string, string> = {
  blue: "from-blue-500 to-blue-600",
  green: "from-green-500 to-green-600",
  purple: "from-purple-500 to-purple-600",
  yellow: "from-yellow-500 to-amber-600",
  gold: "from-amber-400 to-amber-600",
  orange: "from-orange-500 to-orange-600",
  primary: "from-primary to-primary/80",
};

const sizeClasses = {
  sm: "w-12 h-12",
  md: "w-16 h-16",
  lg: "w-20 h-20",
};

const iconSizes = {
  sm: "w-5 h-5",
  md: "w-7 h-7",
  lg: "w-9 h-9",
};

export function BadgeCard({
  nom,
  description,
  icone,
  couleur,
  unlocked,
  dateObtention,
  size = "md",
}: BadgeCardProps) {
  const IconComponent = iconMap[icone] || Trophy;
  const gradientClass = colorMap[couleur] || colorMap.primary;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="flex flex-col items-center gap-2">
          <div
            className={cn(
              "relative rounded-full flex items-center justify-center transition-all duration-300",
              sizeClasses[size],
              unlocked
                ? `bg-gradient-to-br ${gradientClass} shadow-lg`
                : "bg-muted/50 border-2 border-dashed border-muted-foreground/30"
            )}
          >
            {unlocked ? (
              <IconComponent className={cn(iconSizes[size], "text-white")} />
            ) : (
              <Lock className={cn(iconSizes[size], "text-muted-foreground/50")} />
            )}
            {unlocked && (
              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full flex items-center justify-center border-2 border-background">
                <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            )}
          </div>
          <span className={cn(
            "text-xs font-medium text-center max-w-[80px] truncate",
            unlocked ? "text-foreground" : "text-muted-foreground"
          )}>
            {nom}
          </span>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-[200px]">
        <div className="space-y-1">
          <p className="font-semibold">{nom}</p>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
          {unlocked && dateObtention && (
            <p className="text-xs text-green-500">
              Obtenu le {format(new Date(dateObtention), "d MMMM yyyy", { locale: fr })}
            </p>
          )}
          {!unlocked && (
            <p className="text-xs text-muted-foreground italic">Non débloqué</p>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
