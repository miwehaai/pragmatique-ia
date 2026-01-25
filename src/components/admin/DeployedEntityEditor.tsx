import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, Bot, Users, Wrench } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface DeployedEntityEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entityType: "agent" | "crew";
  entityId: string;
  entityName: string;
  onSuccess: () => void;
}

export function DeployedEntityEditor({
  open,
  onOpenChange,
  entityType,
  entityId,
  entityName,
  onSuccess,
}: DeployedEntityEditorProps) {
  const [prompt, setPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!prompt.trim()) return;

    setIsLoading(true);
    setResult(null);

    try {
      // Fetch current entity data
      if (entityType === "agent") {
        const { data: deployment, error } = await supabase
          .from("agent_deployments")
          .select("*")
          .eq("id", entityId)
          .single();

        if (error) throw error;

        // Call AI to modify
        const response = await supabase.functions.invoke("ai-agent-designer", {
          body: {
            prompt: `Modifie cet agent déployé selon la demande: "${prompt}"\n\nConfiguration actuelle:\n- Nom: ${deployment.nom}\n- Mission: ${deployment.mission || ""}\n- Instructions: ${deployment.instructions || ""}\n- Role CrewAI: ${deployment.role_crewai || ""}\n- Goal: ${deployment.goal_crewai || ""}\n- Backstory: ${deployment.backstory_crewai || ""}`,
            mode: "edit",
            existingAgent: deployment,
          },
        });

        if (response.error) throw response.error;

        const agentData = response.data;

        // Update the deployment
        const { error: updateError } = await supabase
          .from("agent_deployments")
          .update({
            mission: agentData.mission || deployment.mission,
            instructions: agentData.instructions || deployment.instructions,
            role_crewai: agentData.role_crewai || deployment.role_crewai,
            goal_crewai: agentData.goal_crewai || deployment.goal_crewai,
            backstory_crewai: agentData.backstory_crewai || deployment.backstory_crewai,
            updated_at: new Date().toISOString(),
          })
          .eq("id", entityId);

        if (updateError) throw updateError;

        setResult("✅ Agent déployé modifié avec succès");
        toast.success("Agent déployé modifié");
        onSuccess();
      } else {
        // Crew deployment modification
        const { data: crewDeployment, error } = await supabase
          .from("crew_deployments")
          .select("*")
          .eq("id", entityId)
          .single();

        if (error) throw error;

        const response = await supabase.functions.invoke("ai-team-designer", {
          body: {
            prompt: `Modifie cette équipe déployée selon la demande: "${prompt}"\n\nConfiguration actuelle:\n- Nom: ${crewDeployment.nom}\n- Objectif: ${crewDeployment.objectif || ""}\n- Description: ${crewDeployment.description || ""}`,
            mode: "edit",
          },
        });

        if (response.error) throw response.error;

        const teamData = response.data;

        const { error: updateError } = await supabase
          .from("crew_deployments")
          .update({
            objectif: teamData.objectif || crewDeployment.objectif,
            description: teamData.description || crewDeployment.description,
            updated_at: new Date().toISOString(),
          })
          .eq("id", entityId);

        if (updateError) throw updateError;

        setResult("✅ Équipe déployée modifiée avec succès");
        toast.success("Équipe déployée modifiée");
        onSuccess();
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("Erreur lors de la modification");
      setResult("❌ Erreur lors de la modification");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            Modifier avec l'IA
          </DialogTitle>
          <DialogDescription>
            Modifiez uniquement ce déploiement sans affecter le template source
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
            {entityType === "agent" ? (
              <Bot className="w-5 h-5 text-primary" />
            ) : (
              <Users className="w-5 h-5 text-primary" />
            )}
            <div>
              <p className="font-medium">{entityName}</p>
              <Badge variant="outline" className="text-xs">
                Déploiement {entityType === "agent" ? "agent" : "équipe"}
              </Badge>
            </div>
          </div>

          <div>
            <Textarea
              placeholder="Décrivez les modifications souhaitées... Ex: 'Rends le ton plus formel', 'Ajoute une expertise en SEO', 'Change l'objectif pour se concentrer sur la prospection'"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              className="resize-none"
            />
          </div>

          {result && (
            <div className="p-3 rounded-lg bg-muted text-sm">
              {result}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button onClick={handleSubmit} disabled={isLoading || !prompt.trim()}>
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Modification en cours...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Appliquer les modifications
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
