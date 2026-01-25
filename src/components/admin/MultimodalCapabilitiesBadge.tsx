import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Eye, Palette, MessageSquare, Brain, Sparkles, Database, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MultimodalCapabilities {
  vision_enabled?: boolean | null;
  vision_model?: string | null;
  image_generation_enabled?: boolean | null;
  comfyui_workflows?: string[] | null;
  modalities?: string[] | null;
  // Memory and learning
  use_memory?: boolean | null;
  memory_type?: string | null;
  learning_enabled?: boolean | null;
}

interface MultimodalCapabilitiesBadgeProps {
  capabilities: MultimodalCapabilities;
  size?: "sm" | "md";
  showLabels?: boolean;
  className?: string;
}

const CAPABILITY_CONFIG = {
  vision: {
    icon: Eye,
    label: "Vision",
    color: "bg-blue-500/10 text-blue-600 border-blue-200 hover:bg-blue-500/20",
    description: "Analyse d'images et documents visuels",
  },
  imageGeneration: {
    icon: Palette,
    label: "Génération",
    color: "bg-purple-500/10 text-purple-600 border-purple-200 hover:bg-purple-500/20",
    description: "Création d'images via ComfyUI",
  },
  memory: {
    icon: Database,
    label: "Mémoire",
    color: "bg-emerald-500/10 text-emerald-600 border-emerald-200 hover:bg-emerald-500/20",
    description: "Mémoire persistante pour le contexte",
  },
  learning: {
    icon: GraduationCap,
    label: "Apprentissage",
    color: "bg-amber-500/10 text-amber-600 border-amber-200 hover:bg-amber-500/20",
    description: "Apprentissage et adaptation au client",
  },
  text: {
    icon: MessageSquare,
    label: "Texte",
    color: "bg-gray-500/10 text-gray-600 border-gray-200 hover:bg-gray-500/20",
    description: "Traitement du langage naturel",
  },
  reasoning: {
    icon: Brain,
    label: "Raisonnement",
    color: "bg-cyan-500/10 text-cyan-600 border-cyan-200 hover:bg-cyan-500/20",
    description: "Analyse et raisonnement avancé",
  },
};

export function MultimodalCapabilitiesBadge({
  capabilities,
  size = "md",
  showLabels = false,
  className,
}: MultimodalCapabilitiesBadgeProps) {
  const hasVision = capabilities.vision_enabled === true;
  const hasImageGen = capabilities.image_generation_enabled === true;
  const hasMemory = capabilities.use_memory === true;
  const hasLearning = capabilities.learning_enabled === true;
  const modalities = capabilities.modalities || [];
  
  const activeCapabilities: Array<keyof typeof CAPABILITY_CONFIG> = [];
  
  if (hasMemory) activeCapabilities.push("memory");
  if (hasLearning) activeCapabilities.push("learning");
  if (hasVision) activeCapabilities.push("vision");
  if (hasImageGen) activeCapabilities.push("imageGeneration");
  if (modalities.includes("reasoning")) activeCapabilities.push("reasoning");
  
  // Always show text for non-empty agents
  if (activeCapabilities.length === 0) {
    activeCapabilities.push("text");
  }
  
  // Always show text for non-empty agents
  if (activeCapabilities.length === 0) {
    activeCapabilities.push("text");
  }

  const iconSize = size === "sm" ? "w-3 h-3" : "w-3.5 h-3.5";
  const badgeSize = size === "sm" ? "h-5 px-1.5 text-xs" : "h-6 px-2 text-xs";

  if (activeCapabilities.length === 0) return null;

  return (
    <div className={cn("flex items-center gap-1 flex-wrap", className)}>
      {activeCapabilities.map((cap) => {
        const config = CAPABILITY_CONFIG[cap];
        const Icon = config.icon;

        return (
          <TooltipProvider key={cap}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge
                  variant="outline"
                  className={cn(
                    "gap-1 cursor-default transition-colors",
                    badgeSize,
                    config.color
                  )}
                >
                  <Icon className={iconSize} />
                  {showLabels && <span>{config.label}</span>}
                </Badge>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <p className="font-medium">{config.label}</p>
                <p className="text-xs text-muted-foreground">{config.description}</p>
                {cap === "vision" && capabilities.vision_model && (
                  <p className="text-xs mt-1">Modèle: {capabilities.vision_model}</p>
                )}
                {cap === "imageGeneration" && capabilities.comfyui_workflows?.length && (
                  <p className="text-xs mt-1">
                    {capabilities.comfyui_workflows.length} workflow(s) configuré(s)
                  </p>
                )}
                {cap === "memory" && capabilities.memory_type && (
                  <p className="text-xs mt-1">Type: {capabilities.memory_type === 'long_term' ? 'Long terme' : 'Court terme'}</p>
                )}
                {cap === "learning" && (
                  <p className="text-xs mt-1">Adaptation automatique au client</p>
                )}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        );
      })}
    </div>
  );
}

// Summary badge showing count of multimodal capabilities
export function MultimodalSummaryBadge({
  capabilities,
  className,
}: {
  capabilities: MultimodalCapabilities;
  className?: string;
}) {
  const hasVision = capabilities.vision_enabled === true;
  const hasImageGen = capabilities.image_generation_enabled === true;
  const hasMemory = capabilities.use_memory === true;
  const hasLearning = capabilities.learning_enabled === true;
  
  const count = (hasVision ? 1 : 0) + (hasImageGen ? 1 : 0) + (hasMemory ? 1 : 0) + (hasLearning ? 1 : 0);
  
  if (count === 0) return null;
  
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            variant="outline"
            className={cn(
              "gap-1 bg-gradient-to-r from-blue-500/10 to-purple-500/10 text-primary border-primary/20",
              className
            )}
          >
            <Sparkles className="w-3 h-3" />
            <span className="text-xs">{count} modalité{count > 1 ? "s" : ""}</span>
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="top">
          <div className="space-y-1">
            <p className="font-medium">Capacités avancées</p>
            {hasMemory && (
              <p className="text-xs flex items-center gap-1">
                <Database className="w-3 h-3 text-emerald-500" /> Mémoire persistante
              </p>
            )}
            {hasLearning && (
              <p className="text-xs flex items-center gap-1">
                <GraduationCap className="w-3 h-3 text-amber-500" /> Apprentissage actif
              </p>
            )}
            {hasVision && (
              <p className="text-xs flex items-center gap-1">
                <Eye className="w-3 h-3 text-blue-500" /> Vision activée
              </p>
            )}
            {hasImageGen && (
              <p className="text-xs flex items-center gap-1">
                <Palette className="w-3 h-3 text-purple-500" /> Génération d'images
              </p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
