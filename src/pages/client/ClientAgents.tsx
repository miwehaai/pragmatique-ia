import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Bot,
  ExternalLink,
  Activity,
  Clock,
  MessageSquare,
  BarChart3,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";
import { ClientAgentMonitoringPanel } from "@/components/client/AgentMonitoringPanel";

interface Agent {
  id: string;
  nom_agent: string;
  mission: string | null;
  actif: boolean;
  version: string | null;
  lien_interface: string | null;
  date_mise_en_production: string | null;
}

export default function ClientAgents() {
  const { clientUser } = useClientAuth();

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ["client-agents", clientUser?.client_id],
    queryFn: async () => {
      // D'abord récupérer les projets du client
      const { data: projets } = await supabase
        .from("projets")
        .select("id")
        .eq("client_id", clientUser?.client_id);

      if (!projets || projets.length === 0) return [];

      const projetIds = projets.map(p => p.id);

      // Puis récupérer les agents liés à ces projets
      const { data, error } = await supabase
        .from("agents_ia")
        .select("id, nom_agent, mission, actif, version, lien_interface, date_mise_en_production")
        .in("projet_id", projetIds)
        .order("nom_agent", { ascending: true });

      if (error) throw error;
      return data as Agent[];
    },
    enabled: !!clientUser?.client_id,
  });

  const activeAgents = agents.filter((a) => a.actif);

  return (
    <div className="space-y-6">
      <SectionTitleWithHelp
        title="Agents IA"
        description="Vos assistants intelligents déployés"
        tooltip="Les agents IA sont des assistants personnalisés qui automatisent vos tâches répétitives et améliorent votre productivité. Cliquez sur un agent actif pour y accéder."
      />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total agents</p>
                <p className="text-2xl font-bold">{agents.length}</p>
              </div>
              <Bot className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Actifs</p>
                <p className="text-2xl font-bold text-green-500">{activeAgents.length}</p>
              </div>
              <Activity className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">En développement</p>
                <p className="text-2xl font-bold text-yellow-500">
                  {agents.length - activeAgents.length}
                </p>
              </div>
              <Clock className="w-8 h-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Monitoring</p>
                <p className="text-2xl font-bold text-primary">Live</p>
              </div>
              <BarChart3 className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs for Agents and Monitoring */}
      <Tabs defaultValue="agents" className="space-y-4">
        <TabsList>
          <TabsTrigger value="agents" className="gap-2">
            <Bot className="w-4 h-4" />
            Mes Agents
          </TabsTrigger>
          <TabsTrigger value="monitoring" className="gap-2">
            <Activity className="w-4 h-4" />
            Monitoring
          </TabsTrigger>
        </TabsList>

        <TabsContent value="agents">
          {/* Agents Grid */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Clock className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : agents.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <Bot className="w-12 h-12 text-muted-foreground mb-4" />
                <CardTitle className="text-xl mb-2">Aucun agent IA</CardTitle>
                <p className="text-muted-foreground max-w-md">
                  Vos agents IA seront affichés ici une fois déployés.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {agents.map((agent) => (
                <Card key={agent.id} className={agent.actif ? "border-green-500/30" : ""}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          agent.actif ? "bg-primary/10" : "bg-muted"
                        }`}>
                          <Bot className={`w-5 h-5 ${agent.actif ? "text-primary" : "text-muted-foreground"}`} />
                        </div>
                        <div>
                          <CardTitle className="text-lg">{agent.nom_agent}</CardTitle>
                          {agent.version && (
                            <p className="text-xs text-muted-foreground">v{agent.version}</p>
                          )}
                        </div>
                      </div>
                      <Badge className={agent.actif ? "bg-green-500/20 text-green-500" : "bg-muted text-muted-foreground"}>
                        {agent.actif ? "Actif" : "Inactif"}
                      </Badge>
                    </div>
                    {agent.mission && (
                      <CardDescription className="mt-2">{agent.mission}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {agent.date_mise_en_production && (
                        <p className="text-sm text-muted-foreground">
                          En production depuis le{" "}
                          {format(new Date(agent.date_mise_en_production), "dd MMMM yyyy", { locale: fr })}
                        </p>
                      )}

                      {agent.lien_interface && (
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={() => window.open(agent.lien_interface!, "_blank")}
                        >
                          <MessageSquare className="w-4 h-4 mr-2" />
                          Accéder à l'agent
                          <ExternalLink className="w-4 h-4 ml-2" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="monitoring">
          <ClientAgentMonitoringPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
