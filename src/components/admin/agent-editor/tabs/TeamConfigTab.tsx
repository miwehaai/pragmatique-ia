import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { Users, Crown, Bot, Plus, ArrowRight, Info } from "lucide-react";
import type { AgentFormData } from "../AgentUnifiedEditor";

interface TeamConfigTabProps {
  formData: AgentFormData;
  agentId?: string | null;
}

export function TeamConfigTab({ formData, agentId }: TeamConfigTabProps) {
  // Fetch crews this agent is part of
  const { data: agentCrews = [] } = useQuery({
    queryKey: ["agent-crews", agentId],
    queryFn: async () => {
      if (!agentId) return [];
      const { data } = await supabase
        .from("crew_members")
        .select(`
          id,
          role_dans_equipe,
          est_coordinateur,
          crews (
            id,
            nom,
            description,
            process,
            actif
          )
        `)
        .eq("agent_id", agentId);
      return data || [];
    },
    enabled: !!agentId,
  });

  // Fetch child agents (if this agent has sub-agents)
  const { data: childAgents = [] } = useQuery({
    queryKey: ["child-agents", agentId],
    queryFn: async () => {
      if (!agentId) return [];
      const { data } = await supabase
        .from("agents")
        .select("id, nom, prenom, agent_type, actif, domaine_fonctionnel")
        .eq("parent_agent_id", agentId)
        .order("ordre_dans_parent");
      return data || [];
    },
    enabled: !!agentId,
  });

  // Fetch parent agent info
  const { data: parentAgent } = useQuery({
    queryKey: ["parent-agent", formData.parent_agent_id],
    queryFn: async () => {
      if (!formData.parent_agent_id) return null;
      const { data } = await supabase
        .from("agents")
        .select("id, nom, prenom, agent_type")
        .eq("id", formData.parent_agent_id)
        .single();
      return data;
    },
    enabled: !!formData.parent_agent_id,
  });

  if (!agentId) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center text-muted-foreground">
          <Info className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p className="font-medium">Sauvegardez l'agent d'abord</p>
          <p className="text-sm">
            La configuration d'équipe sera disponible après la création
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Agent Hierarchy */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Hiérarchie de l'agent
          </CardTitle>
          <CardDescription>
            Position dans l'organisation des agents
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Parent */}
          {parentAgent && (
            <div className="p-4 bg-muted/50 rounded-lg">
              <div className="text-xs text-muted-foreground mb-2">Agent parent</div>
              <div className="flex items-center gap-3">
                {parentAgent.agent_type === "orchestrator" ? (
                  <Crown className="w-5 h-5 text-amber-500" />
                ) : (
                  <Bot className="w-5 h-5 text-primary" />
                )}
                <div>
                  <div className="font-medium">
                    {parentAgent.prenom} {parentAgent.nom}
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {parentAgent.agent_type}
                  </Badge>
                </div>
              </div>
            </div>
          )}

          {/* Current agent */}
          <div className="flex items-center justify-center">
            {parentAgent && <ArrowRight className="w-4 h-4 text-muted-foreground rotate-90 mb-2" />}
            <div className="p-4 bg-primary/10 border-2 border-primary rounded-lg">
              <div className="flex items-center gap-3">
                {formData.agent_type === "orchestrator" ? (
                  <Crown className="w-6 h-6 text-amber-500" />
                ) : (
                  <Bot className="w-6 h-6 text-primary" />
                )}
                <div>
                  <div className="font-semibold">
                    {formData.prenom} {formData.nom}
                  </div>
                  <div className="flex gap-2 mt-1">
                    <Badge>{formData.agent_type}</Badge>
                    {formData.domaine_fonctionnel && (
                      <Badge variant="outline">{formData.domaine_fonctionnel}</Badge>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Child agents */}
          {childAgents.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-center">
                <ArrowRight className="w-4 h-4 text-muted-foreground rotate-90" />
              </div>
              <div className="text-xs text-muted-foreground text-center mb-2">
                Sous-agents ({childAgents.length})
              </div>
              <div className="grid grid-cols-2 gap-2">
                {childAgents.map((child: any) => (
                  <div
                    key={child.id}
                    className="p-3 bg-muted/50 rounded-lg flex items-center gap-2"
                  >
                    <Bot className="w-4 h-4 text-muted-foreground" />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm truncate">
                        {child.prenom} {child.nom}
                      </div>
                      {child.domaine_fonctionnel && (
                        <Badge variant="secondary" className="text-xs">
                          {child.domaine_fonctionnel}
                        </Badge>
                      )}
                    </div>
                    <Badge
                      variant={child.actif ? "default" : "secondary"}
                      className="text-xs"
                    >
                      {child.actif ? "Actif" : "Inactif"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Crews membership */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Équipes (Crews)
          </CardTitle>
          <CardDescription>
            Équipes dont cet agent fait partie
          </CardDescription>
        </CardHeader>
        <CardContent>
          {agentCrews.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p className="font-medium">Aucune équipe</p>
              <p className="text-sm">
                Cet agent n'appartient à aucune équipe pour le moment
              </p>
              <Button variant="outline" className="mt-4">
                <Plus className="w-4 h-4 mr-2" />
                Ajouter à une équipe
              </Button>
            </div>
          ) : (
            <ScrollArea className="h-64">
              <div className="space-y-3">
                {agentCrews.map((membership: any) => (
                  <div
                    key={membership.id}
                    className="p-4 bg-muted/50 rounded-lg"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Users className="w-5 h-5 text-primary" />
                        <div>
                          <div className="font-medium">{membership.crews?.nom}</div>
                          <p className="text-xs text-muted-foreground">
                            {membership.crews?.description?.substring(0, 50)}...
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {membership.est_coordinateur && (
                          <Badge className="bg-amber-500">
                            <Crown className="w-3 h-3 mr-1" />
                            Coordinateur
                          </Badge>
                        )}
                        {membership.role_dans_equipe && (
                          <Badge variant="outline">{membership.role_dans_equipe}</Badge>
                        )}
                        <Badge variant={membership.crews?.actif ? "default" : "secondary"}>
                          {membership.crews?.actif ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Team rules reminder */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="w-5 h-5 text-blue-500" />
            Règles d'équipe
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <Crown className="w-4 h-4 text-amber-500 mt-0.5" />
              <span>Chaque équipe doit avoir <strong>1 orchestrateur</strong> minimum</span>
            </li>
            <li className="flex items-start gap-2">
              <Bot className="w-4 h-4 text-primary mt-0.5" />
              <span>Au moins <strong>1 spécialiste</strong> est requis</span>
            </li>
            <li className="flex items-start gap-2">
              <Users className="w-4 h-4 text-green-500 mt-0.5" />
              <span>Un agent peut appartenir à <strong>plusieurs équipes</strong></span>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
