import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, AlertCircle, Crown, Wrench, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TeamCompositionResult } from "@/hooks/useTeamComposition";

interface TeamCompositionValidatorProps {
  composition: TeamCompositionResult;
  showDetails?: boolean;
  className?: string;
}

export function TeamCompositionValidator({ 
  composition, 
  showDetails = true,
  className 
}: TeamCompositionValidatorProps) {
  const { isValid, orchestratorCount, specialistCount, errors, warnings } = composition;
  
  // Calcul du score de complétion
  const completionScore = Math.min(100, (
    (orchestratorCount >= 1 ? 50 : 0) + 
    (specialistCount >= 1 ? 50 : 0)
  ));

  return (
    <div className={cn("space-y-3", className)}>
      {/* Barre de progression */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Composition de l'équipe</span>
          <span className={cn(
            "font-medium",
            isValid ? "text-green-600" : "text-amber-600"
          )}>
            {isValid ? "Valide" : "Incomplète"}
          </span>
        </div>
        <Progress 
          value={completionScore} 
          className={cn(
            "h-2",
            isValid ? "[&>div]:bg-green-500" : "[&>div]:bg-amber-500"
          )} 
        />
      </div>

      {/* Compteurs */}
      <div className="flex gap-4">
        <div className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg border",
          orchestratorCount === 1 
            ? "bg-purple-50 border-purple-200 dark:bg-purple-950/20 dark:border-purple-800" 
            : "bg-muted/50 border-dashed"
        )}>
          <Crown className={cn(
            "w-4 h-4",
            orchestratorCount === 1 ? "text-purple-600" : "text-muted-foreground"
          )} />
          <div className="text-sm">
            <span className="font-medium">{orchestratorCount}</span>
            <span className="text-muted-foreground">/1 Orchestrateur</span>
          </div>
          {orchestratorCount === 1 && (
            <CheckCircle2 className="w-4 h-4 text-green-500" />
          )}
        </div>

        <div className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg border",
          specialistCount >= 1 
            ? "bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-800" 
            : "bg-muted/50 border-dashed"
        )}>
          <Wrench className={cn(
            "w-4 h-4",
            specialistCount >= 1 ? "text-blue-600" : "text-muted-foreground"
          )} />
          <div className="text-sm">
            <span className="font-medium">{specialistCount}</span>
            <span className="text-muted-foreground">/1+ Spécialiste{specialistCount !== 1 && "s"}</span>
          </div>
          {specialistCount >= 1 && (
            <CheckCircle2 className="w-4 h-4 text-green-500" />
          )}
        </div>
      </div>

      {/* Erreurs */}
      {showDetails && errors.length > 0 && (
        <Alert variant="destructive" className="py-2">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle className="text-sm">Configuration requise</AlertTitle>
          <AlertDescription className="text-xs">
            <ul className="list-disc pl-4 mt-1 space-y-1">
              {errors.map((error, i) => (
                <li key={i}>{error}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Warnings */}
      {showDetails && warnings.length > 0 && (
        <Alert className="py-2 border-amber-200 bg-amber-50 dark:bg-amber-950/20">
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-xs text-amber-700 dark:text-amber-300">
            {warnings.join(". ")}
          </AlertDescription>
        </Alert>
      )}

      {/* Succès */}
      {showDetails && isValid && errors.length === 0 && (
        <Alert className="py-2 border-green-200 bg-green-50 dark:bg-green-950/20">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-xs text-green-700 dark:text-green-300">
            L'équipe est correctement configurée avec 1 orchestrateur et {specialistCount} spécialiste{specialistCount > 1 ? "s" : ""}.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

/**
 * Version compacte pour affichage inline
 */
export function TeamCompositionBadge({ composition }: { composition: TeamCompositionResult }) {
  const { isValid, orchestratorCount, specialistCount } = composition;
  
  return (
    <Badge 
      variant={isValid ? "default" : "secondary"}
      className={cn(
        "gap-1",
        isValid 
          ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" 
          : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
      )}
    >
      <Users className="w-3 h-3" />
      {orchestratorCount}O + {specialistCount}S
      {isValid && <CheckCircle2 className="w-3 h-3" />}
    </Badge>
  );
}
