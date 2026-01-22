import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Crown, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

export type AgentType = "orchestrator" | "specialist";

interface AgentTypeSelectorProps {
  value: AgentType;
  onChange: (type: AgentType) => void;
  disabled?: boolean;
  showDescriptions?: boolean;
}

export function AgentTypeSelector({ 
  value, 
  onChange, 
  disabled = false,
  showDescriptions = true 
}: AgentTypeSelectorProps) {
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant={value === "orchestrator" ? "default" : "outline"}
                size="sm"
                onClick={() => onChange("orchestrator")}
                disabled={disabled}
                className={cn(
                  "flex items-center gap-2",
                  value === "orchestrator" && "bg-purple-600 hover:bg-purple-700"
                )}
              >
                <Crown className="w-4 h-4" />
                Orchestrateur
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-xs">
              <p className="font-medium">Agent Orchestrateur</p>
              <p className="text-xs text-muted-foreground">
                Coordonne l'équipe, analyse les demandes, choisit les spécialistes à appeler et agrège les réponses.
              </p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant={value === "specialist" ? "default" : "outline"}
                size="sm"
                onClick={() => onChange("specialist")}
                disabled={disabled}
                className={cn(
                  "flex items-center gap-2",
                  value === "specialist" && "bg-blue-600 hover:bg-blue-700"
                )}
              >
                <Wrench className="w-4 h-4" />
                Spécialiste
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-xs">
              <p className="font-medium">Agent Spécialiste</p>
              <p className="text-xs text-muted-foreground">
                Exécute des tâches métier précises (finance, marketing, support...). Appelé par l'orchestrateur.
              </p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      {showDescriptions && (
        <p className="text-xs text-muted-foreground">
          {value === "orchestrator" 
            ? "Cet agent coordonnera l'équipe et décidera quels spécialistes appeler."
            : "Cet agent exécutera des tâches métier spécifiques sous la direction de l'orchestrateur."
          }
        </p>
      )}
    </div>
  );
}

export function AgentTypeBadge({ 
  type, 
  size = "default" 
}: { 
  type: AgentType; 
  size?: "default" | "sm"; 
}) {
  const isOrchestrator = type === "orchestrator";
  
  return (
    <Badge 
      variant="secondary"
      className={cn(
        size === "sm" ? "text-[10px] px-1.5 py-0" : "text-xs",
        isOrchestrator 
          ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300" 
          : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
      )}
    >
      {isOrchestrator ? (
        <><Crown className={cn(size === "sm" ? "w-2.5 h-2.5" : "w-3 h-3", "mr-1")} />Orchestrateur</>
      ) : (
        <><Wrench className={cn(size === "sm" ? "w-2.5 h-2.5" : "w-3 h-3", "mr-1")} />Spécialiste</>
      )}
    </Badge>
  );
}
