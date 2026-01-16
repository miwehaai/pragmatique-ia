import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eye, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface VariablePreviewProps {
  content: string;
  className?: string;
}

// Sample values for preview - realistic French business data
const PREVIEW_VALUES: Record<string, string> = {
  // Client
  client_name: "Société Innovatech SARL",
  client_contact: "Marie Dupont",
  client_email: "contact@innovatech.fr",
  client_phone: "01 23 45 67 89",
  client_address: "45 Avenue des Champs-Élysées, 75008 Paris",
  client_siret: "123 456 789 00012",
  
  // Document
  document_number: "DEV-2025-0042",
  document_title: "Devis - Accompagnement IA",
  project_name: "Transformation Digitale 2025",
  
  // Montants
  montant_ht: "15 000,00 €",
  montant_tva: "3 000,00 €",
  montant_ttc: "18 000,00 €",
  taux_tva: "20%",
  montant_acompte: "5 400,00 €",
  pourcentage_acompte: "30%",
  
  // Dates
  date: new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
  date_emission: new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
  date_echeance: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
  date_validite: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
  duree_validite: "30 jours",
  
  // Entreprise
  entreprise_name: "IA Partners SAS",
  entreprise_siret: "987 654 321 00098",
  entreprise_address: "12 Rue de l'Innovation, 69001 Lyon",
  entreprise_email: "contact@ia-partners.fr",
  entreprise_phone: "04 56 78 90 12",
  entreprise_iban: "FR76 1234 5678 9012 3456 7890 123",
};

// Parse content and replace variables with preview values
function replaceVariablesWithPreview(content: string): { 
  result: string; 
  variables: { name: string; found: boolean; value: string }[] 
} {
  const variablePattern = /\{([a-z_]+)\}/gi;
  const variables: { name: string; found: boolean; value: string }[] = [];
  
  const result = content.replace(variablePattern, (match, varName) => {
    const normalizedName = varName.toLowerCase();
    const value = PREVIEW_VALUES[normalizedName];
    const found = value !== undefined;
    
    // Track unique variables
    if (!variables.find(v => v.name === normalizedName)) {
      variables.push({ 
        name: normalizedName, 
        found, 
        value: found ? value : match 
      });
    }
    
    return found ? value : match;
  });
  
  return { result, variables };
}

export default function VariablePreview({ content, className }: VariablePreviewProps) {
  const { result, variables } = useMemo(() => {
    if (!content) {
      return { result: "", variables: [] };
    }
    return replaceVariablesWithPreview(content);
  }, [content]);

  const unknownVars = variables.filter(v => !v.found);
  const knownVars = variables.filter(v => v.found);

  if (!content) {
    return (
      <Card className={cn("border-dashed", className)}>
        <CardContent className="py-8 text-center text-muted-foreground">
          <Eye className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">Aucun contenu à prévisualiser</p>
          <p className="text-xs mt-1">Ajoutez du texte avec des variables pour voir le rendu</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Eye className="h-4 w-4" />
          Prévisualisation en temps réel
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Rendered preview */}
        <div className="bg-muted/50 rounded-md p-4 border">
          <p className="text-sm whitespace-pre-wrap leading-relaxed">
            {result}
          </p>
        </div>

        {/* Variables summary */}
        {variables.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Variables détectées ({variables.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {knownVars.map((v) => (
                <Badge 
                  key={v.name}
                  variant="secondary" 
                  className="text-[10px] font-mono bg-green-500/10 text-green-600 border-green-500/20"
                >
                  {`{${v.name}}`}
                </Badge>
              ))}
              {unknownVars.map((v) => (
                <Badge 
                  key={v.name}
                  variant="secondary" 
                  className="text-[10px] font-mono bg-amber-500/10 text-amber-600 border-amber-500/20"
                >
                  <AlertCircle className="h-2.5 w-2.5 mr-1" />
                  {`{${v.name}}`}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Unknown variables warning */}
        {unknownVars.length > 0 && (
          <div className="flex items-start gap-2 text-amber-600 bg-amber-500/10 rounded-md p-3">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <div className="text-xs">
              <p className="font-medium">Variables non reconnues</p>
              <p className="text-amber-600/80 mt-0.5">
                {unknownVars.map(v => `{${v.name}}`).join(", ")} ne seront pas remplacées dans le document final.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Export preview values for use in other components
export { PREVIEW_VALUES, replaceVariablesWithPreview };
