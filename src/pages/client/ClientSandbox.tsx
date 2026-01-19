import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { 
  Bot, Send, Loader2, Clock, MessageSquare, Sparkles, History, 
  AlertCircle, Server, Cloud, CheckCircle2, XCircle, Wifi, WifiOff,
  Timer, Zap, Users
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";

type DeploymentStatus = "pending" | "deployed" | "failed" | "outdated";

export default function ClientSandbox() {
  const { clientUser } = useClientAuth();
  const queryClient = useQueryClient();
  const [sandboxMode, setSandboxMode] = useState<"agent" | "crew">("agent");
  const [selectedAgent, setSelectedAgent] = useState<string>("");
  const [selectedCrew, setSelectedCrew] = useState<string>("");
  const [prompt, setPrompt] = useState("");
  const [response, setResponse] = useState<string | null>(null);
  const [responseTime, setResponseTime] = useState<number | null>(null);
  const [useDeployedAgent, setUseDeployedAgent] = useState(true);
  const [executionSource, setExecutionSource] = useState<"server" | "lovable" | null>(null);

  // Fetch agents with deployment status
  const { data: agents, isLoading: agentsLoading } = useQuery({
    queryKey: ["sandbox-agents", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      
      const { data: projets } = await supabase
        .from("projets")
        .select("id")
        .eq("client_id", clientUser.client_id);
      
      if (!projets || projets.length === 0) return [];
      
      const projetIds = projets.map(p => p.id);
      
      // Fetch agents
      const { data: agentsData, error } = await supabase
        .from("agents_ia")
        .select("*")
        .in("projet_id", projetIds)
        .eq("actif", true);
      
      if (error) throw error;
      
      // Fetch deployments separately for this client
      const { data: deploymentsData } = await supabase
        .from("agent_deployments")
        .select("source_agent_id, status, deployed_at")
        .eq("client_id", clientUser.client_id)
        .eq("actif", true);
      
      // Map deployments to agents by matching internal_agent_id
      return (agentsData || []).map(agent => {
        const deployment = deploymentsData?.find(d => 
          // Check if agent has an internal_agent_id that was deployed
          agent.internal_agent_id && d.source_agent_id === agent.internal_agent_id
        );
        return {
          ...agent,
          deployment_status: deployment?.status || null,
          deployment_deployed_at: deployment?.deployed_at || null
        };
      });
    },
    enabled: !!clientUser?.client_id,
  });

  // Fetch crews for client
  const { data: crews, isLoading: crewsLoading } = useQuery({
    queryKey: ["sandbox-crews", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      
      const { data, error } = await supabase
        .from("crew_deployments")
        .select("id, nom, description, process, is_verbose, use_memory, config, actif")
        .eq("client_id", clientUser.client_id)
        .eq("actif", true);
      
      if (error) throw error;
      // Map to expected format with crew_agents placeholder
      return (data || []).map(c => ({ ...c, nom_crew: c.nom, crew_agents: [] }));
    },
  });

  // Fetch client config to check if CrewAI server is configured
  const { data: clientConfig } = useQuery({
    queryKey: ["client-config", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;
      
      const { data, error } = await supabase
        .from("clients")
        .select("crewai_endpoint, ollama_model")
        .eq("id", clientUser.client_id)
        .single();
      
      if (error) throw error;
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  // Fetch test history
  const { data: testHistory, isLoading: historyLoading } = useQuery({
    queryKey: ["sandbox-history", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      
      const { data: projets } = await supabase
        .from("projets")
        .select("id")
        .eq("client_id", clientUser.client_id);
      
      if (!projets || projets.length === 0) return [];
      
      const projetIds = projets.map(p => p.id);
      
      const { data, error } = await supabase
        .from("tests_sandbox")
        .select(`
          *,
          agents_ia (nom_agent)
        `)
        .in("projet_id", projetIds)
        .order("date_test", { ascending: false })
        .limit(20);
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!clientUser?.client_id,
  });

  // Test mutation with deployed agent support
  const testAgentMutation = useMutation({
    mutationFn: async ({ agentId, promptText }: { agentId: string; promptText: string }) => {
      const agent = agents?.find(a => a.id === agentId);
      if (!agent) throw new Error("Agent non trouvé");

      const projetId = agent.projet_id;
      const startTime = Date.now();
      
      // Check if agent is deployed and user wants to use deployed version
      const isDeployed = agent.deployment_status === "deployed";
      const hasServer = !!clientConfig?.crewai_endpoint;
      const shouldUseServer = useDeployedAgent && isDeployed && hasServer;

      let reply: string;

      if (shouldUseServer) {
        // Use crewai-sandbox edge function to call client's Flask server
        setExecutionSource("server");
        
        const response = await supabase.functions.invoke("crewai-sandbox", {
          body: {
            agentId,
            prompt: promptText,
            clientId: clientUser?.client_id,
          },
        });

        if (response.error) {
          throw new Error(response.error.message || "Erreur serveur CrewAI");
        }

        reply = response.data.reply;
        
        // Check if fallback was used
        if (response.data.source === "lovable_ai") {
          setExecutionSource("lovable");
        }
      } else {
        // Fallback to Lovable AI (sandbox-test)
        setExecutionSource("lovable");
        
        const systemPrompt = `Tu es ${agent.nom_agent}, un agent IA.
${agent.mission ? `Mission: ${agent.mission}` : ""}
${agent.instructions ? `Instructions: ${agent.instructions}` : ""}
${agent.limites ? `Limites: ${agent.limites}` : ""}

Réponds de manière professionnelle et utile.`;

        const aiResponse = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sandbox-test`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            prompt: promptText,
            systemPrompt,
            agentName: agent.nom_agent,
          }),
        });

        if (!aiResponse.ok) {
          const errorData = await aiResponse.json().catch(() => ({}));
          throw new Error(errorData.error || "Erreur lors de l'appel IA");
        }

        const data = await aiResponse.json();
        reply = data.reply;
      }

      const endTime = Date.now();
      setResponseTime(endTime - startTime);

      // Save to tests_sandbox
      const { error: insertError } = await supabase
        .from("tests_sandbox")
        .insert({
          projet_id: projetId,
          agent_id: agentId,
          prompt_test: promptText,
          reponse_obtenue: reply,
        });

      if (insertError) {
        console.error("Error saving test:", insertError);
      }

      return reply;
    },
    onSuccess: (reply) => {
      setResponse(reply);
      queryClient.invalidateQueries({ queryKey: ["sandbox-history"] });
      toast.success("Test exécuté avec succès");
    },
    onError: (error) => {
      setExecutionSource(null);
      toast.error(error instanceof Error ? error.message : "Erreur lors du test");
    },
  });

  // Test crew mutation
  const testCrewMutation = useMutation({
    mutationFn: async ({ crewId, promptText }: { crewId: string; promptText: string }) => {
      const crew = crews?.find(c => c.id === crewId);
      if (!crew) throw new Error("Équipe non trouvée");

      const startTime = Date.now();
      setExecutionSource("lovable");

      // Build system prompt with crew info
      const crewAgents = crew.crew_agents || [];
      const membersList = crewAgents.map((ca: any) => 
        `- ${ca.agents_ia?.nom_agent || "Agent"}: ${ca.agents_ia?.role_crewai || "Rôle non défini"}`
      ).join("\n") || "Aucun membre";

      const systemPrompt = `Tu simules l'équipe "${crew.nom_crew}" composée de plusieurs agents IA travaillant ensemble.

Objectif: ${crew.description || "Non défini"}
Mode de fonctionnement: ${crew.process === "sequential" ? "Séquentiel (les agents travaillent l'un après l'autre)" : "Hiérarchique (un manager coordonne les agents)"}
${crew.use_memory ? "L'équipe utilise une mémoire partagée." : ""}

Membres de l'équipe:
${membersList}

Simule comment cette équipe travaillerait ensemble pour répondre à la demande.
Montre les interactions entre les agents si pertinent.
Réponds de manière professionnelle et structurée.`;

      const aiResponse = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sandbox-test`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          prompt: promptText,
          systemPrompt,
          agentName: crew.nom_crew,
        }),
      });

      if (!aiResponse.ok) {
        const errorData = await aiResponse.json().catch(() => ({}));
        throw new Error(errorData.error || "Erreur lors de l'appel IA");
      }

      const data = await aiResponse.json();
      const reply = data.reply;

      const endTime = Date.now();
      setResponseTime(endTime - startTime);

      return reply;
    },
    onSuccess: (reply) => {
      setResponse(reply);
      toast.success("Test exécuté avec succès");
    },
    onError: (error) => {
      setExecutionSource(null);
      toast.error(error instanceof Error ? error.message : "Erreur lors du test");
    },
  });

  const handleSubmit = () => {
    if (sandboxMode === "agent") {
      if (!selectedAgent) {
        toast.error("Veuillez sélectionner un agent");
        return;
      }
      if (!prompt.trim()) {
        toast.error("Veuillez saisir un prompt");
        return;
      }
      
      setResponse(null);
      setResponseTime(null);
      setExecutionSource(null);
      testAgentMutation.mutate({ agentId: selectedAgent, promptText: prompt });
    } else {
      if (!selectedCrew) {
        toast.error("Veuillez sélectionner une équipe");
        return;
      }
      if (!prompt.trim()) {
        toast.error("Veuillez saisir un prompt");
        return;
      }
      
      setResponse(null);
      setResponseTime(null);
      setExecutionSource(null);
      testCrewMutation.mutate({ crewId: selectedCrew, promptText: prompt });
    }
  };

  const loadFromHistory = (test: typeof testHistory extends (infer T)[] ? T : never) => {
    if (test.agent_id) {
      setSelectedAgent(test.agent_id);
      setSandboxMode("agent");
    }
    setPrompt(test.prompt_test);
    setResponse(test.reponse_obtenue);
    setResponseTime(null);
    setExecutionSource(null);
  };

  const selectedAgentData = agents?.find(a => a.id === selectedAgent);
  const selectedCrewData = crews?.find(c => c.id === selectedCrew);
  const isAgentDeployed = selectedAgentData?.deployment_status === "deployed";
  const hasServer = !!clientConfig?.crewai_endpoint;
  const isPending = testAgentMutation.isPending || testCrewMutation.isPending;

  const getDeploymentStatusBadge = (status: DeploymentStatus | undefined) => {
    switch (status) {
      case "deployed":
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/30"><CheckCircle2 className="w-3 h-3 mr-1" />Déployé</Badge>;
      case "pending":
        return <Badge variant="outline" className="text-amber-600"><Loader2 className="w-3 h-3 mr-1 animate-spin" />En cours</Badge>;
      case "failed":
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />Échec</Badge>;
      case "outdated":
        return <Badge variant="outline" className="text-orange-600"><AlertCircle className="w-3 h-3 mr-1" />Obsolète</Badge>;
      default:
        return <Badge variant="secondary"><Cloud className="w-3 h-3 mr-1" />Local</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <SectionTitleWithHelp
        title="Sandbox de test"
        tooltip="Testez vos agents et équipes IA en envoyant des prompts. Les agents déployés s'exécutent sur votre serveur, sinon via Lovable AI."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main testing area */}
        <div className="lg:col-span-2 space-y-6">
          {/* Mode Toggle */}
          <div className="flex items-center gap-2 p-1 bg-muted rounded-lg w-fit">
            <Button
              variant={sandboxMode === "agent" ? "default" : "ghost"}
              size="sm"
              onClick={() => setSandboxMode("agent")}
              className="gap-2"
            >
              <Bot className="w-4 h-4" />
              Agent
            </Button>
            <Button
              variant={sandboxMode === "crew" ? "default" : "ghost"}
              size="sm"
              onClick={() => setSandboxMode("crew")}
              className="gap-2"
            >
              <Users className="w-4 h-4" />
              Équipe
            </Button>
          </div>

          {/* Server Status Card */}
          <Card className={hasServer ? "bg-green-500/5 border-green-500/20" : "bg-muted/50"}>
            <CardContent className="flex items-center justify-between py-4">
              <div className="flex items-center gap-3">
                {hasServer ? (
                  <Wifi className="w-5 h-5 text-green-500" />
                ) : (
                  <WifiOff className="w-5 h-5 text-muted-foreground" />
                )}
                <div>
                  <p className="font-medium text-sm">
                    {hasServer ? "Serveur CrewAI connecté" : "Serveur non configuré"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {hasServer 
                      ? clientConfig?.crewai_endpoint 
                      : "Les tests utiliseront Lovable AI"}
                  </p>
                </div>
              </div>
              {hasServer && sandboxMode === "agent" && (
                <div className="flex items-center gap-2">
                  <Label htmlFor="use-deployed" className="text-sm text-muted-foreground">
                    Utiliser serveur
                  </Label>
                  <Switch
                    id="use-deployed"
                    checked={useDeployedAgent}
                    onCheckedChange={setUseDeployedAgent}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Selection Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                {sandboxMode === "agent" ? (
                  <Bot className="w-5 h-5 text-primary" />
                ) : (
                  <Users className="w-5 h-5 text-primary" />
                )}
                Sélectionner {sandboxMode === "agent" ? "un agent" : "une équipe"}
              </CardTitle>
              <CardDescription>
                {sandboxMode === "agent" 
                  ? "Choisissez l'agent IA que vous souhaitez tester"
                  : "Choisissez l'équipe IA que vous souhaitez tester"
                }
              </CardDescription>
            </CardHeader>
            <CardContent>
              {sandboxMode === "agent" ? (
                agentsLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  </div>
                ) : agents && agents.length > 0 ? (
                  <div className="space-y-4">
                    <Select value={selectedAgent} onValueChange={setSelectedAgent}>
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionner un agent..." />
                      </SelectTrigger>
                      <SelectContent>
                        {agents.map((agent) => (
                          <SelectItem key={agent.id} value={agent.id}>
                            <div className="flex items-center gap-2">
                              <Bot className="w-4 h-4" />
                              {agent.nom_agent}
                              {agent.version && (
                                <Badge variant="secondary" className="text-xs">
                                  v{agent.version}
                                </Badge>
                              )}
                              {agent.deployment_status === "deployed" && (
                                <Server className="w-3 h-3 text-green-500" />
                              )}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {selectedAgentData && (
                      <div className="p-3 rounded-lg bg-muted/50 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Statut de déploiement</span>
                          {getDeploymentStatusBadge(selectedAgentData.deployment_status as DeploymentStatus)}
                        </div>
                        
                        {selectedAgentData.deployment_deployed_at && (
                          <div className="text-xs text-muted-foreground">
                            Déployé le {format(new Date(selectedAgentData.deployment_deployed_at), "dd MMM yyyy à HH:mm", { locale: fr })}
                          </div>
                        )}
                        
                        <div className="text-sm">
                          <span className="font-medium">Mission :</span>{" "}
                          <span className="text-muted-foreground">
                            {selectedAgentData.mission || "Non définie"}
                          </span>
                        </div>
                        {selectedAgentData.limites && (
                          <div className="text-sm">
                            <span className="font-medium">Limites :</span>{" "}
                            <span className="text-muted-foreground">
                              {selectedAgentData.limites}
                            </span>
                          </div>
                        )}
                        
                        {/* Execution mode indicator */}
                        <div className="flex items-center gap-2 pt-2 border-t text-xs">
                          {useDeployedAgent && isAgentDeployed && hasServer ? (
                            <>
                              <Server className="w-3 h-3 text-green-500" />
                              <span className="text-green-600">Exécution sur votre serveur</span>
                            </>
                          ) : (
                            <>
                              <Cloud className="w-3 h-3 text-blue-500" />
                              <span className="text-blue-600">Exécution via Lovable AI</span>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground">
                    <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>Aucun agent actif disponible</p>
                    <p className="text-sm mt-1">
                      Les agents seront disponibles une fois créés par l'équipe ia-partners
                    </p>
                  </div>
                )
              ) : (
                crewsLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  </div>
                ) : crews && crews.length > 0 ? (
                  <div className="space-y-4">
                    <Select value={selectedCrew} onValueChange={setSelectedCrew}>
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionner une équipe..." />
                      </SelectTrigger>
                      <SelectContent>
                        {crews.map((crew) => (
                          <SelectItem key={crew.id} value={crew.id}>
                            <div className="flex items-center gap-2">
                              <Users className="w-4 h-4" />
                              {crew.nom_crew}
                              <Badge variant="outline" className="text-xs">
                                {crew.process === "sequential" ? "Séquentiel" : "Hiérarchique"}
                              </Badge>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {selectedCrewData && (
                      <div className="p-3 rounded-lg bg-muted/50 space-y-3">
                        <div className="text-sm">
                          <span className="font-medium">Description :</span>{" "}
                          <span className="text-muted-foreground">
                            {selectedCrewData.description || "Non définie"}
                          </span>
                        </div>
                        <div className="text-sm">
                          <span className="font-medium">Process :</span>{" "}
                          <span className="text-muted-foreground">
                            {selectedCrewData.process === "sequential" ? "Séquentiel" : "Hiérarchique"}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          {selectedCrewData.use_memory && <Badge variant="secondary">Mémoire</Badge>}
                          {selectedCrewData.is_verbose && <Badge variant="secondary">Verbose</Badge>}
                        </div>
                        {selectedCrewData.crew_agents && (selectedCrewData.crew_agents as any[]).length > 0 && (
                          <div className="text-sm">
                            <span className="font-medium">Membres :</span>{" "}
                            <span className="text-muted-foreground">
                              {(selectedCrewData.crew_agents as any[]).map((ca: any) => ca.agents_ia?.nom_agent).filter(Boolean).join(", ") || "Aucun"}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center gap-2 pt-2 border-t text-xs">
                          <Cloud className="w-3 h-3 text-blue-500" />
                          <span className="text-blue-600">Exécution via Lovable AI</span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground">
                    <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>Aucune équipe disponible</p>
                    <p className="text-sm mt-1">
                      Les équipes seront disponibles une fois créées
                    </p>
                  </div>
                )
              )}
            </CardContent>
          </Card>

          {/* Prompt Input */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-primary" />
                Votre prompt
              </CardTitle>
              <CardDescription>
                Saisissez le message à envoyer {sandboxMode === "agent" ? "à l'agent" : "à l'équipe"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Entrez votre message de test ici..."
                rows={4}
                className="resize-none"
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {prompt.length}/2000 caractères
                </span>
                <Button
                  onClick={handleSubmit}
                  disabled={(sandboxMode === "agent" ? !selectedAgent : !selectedCrew) || !prompt.trim() || isPending}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Test en cours...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Envoyer le test
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Response Display */}
          {(response || isPending) && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary" />
                    Réponse {sandboxMode === "agent" ? "de l'agent" : "de l'équipe"}
                  </CardTitle>
                  {responseTime && executionSource && (
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Timer className="w-3 h-3" />
                        {(responseTime / 1000).toFixed(2)}s
                      </div>
                      <div className="flex items-center gap-1">
                        {executionSource === "server" ? (
                          <>
                            <Server className="w-3 h-3 text-green-500" />
                            <span className="text-green-600">Serveur</span>
                          </>
                        ) : (
                          <>
                            <Cloud className="w-3 h-3 text-blue-500" />
                            <span className="text-blue-600">Lovable AI</span>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {isPending ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="text-center space-y-3">
                      <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
                      <p className="text-muted-foreground">Génération de la réponse...</p>
                      <p className="text-xs text-muted-foreground">
                        {sandboxMode === "agent" && useDeployedAgent && isAgentDeployed && hasServer 
                          ? "Exécution sur votre serveur CrewAI..." 
                          : "Exécution via Lovable AI..."}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-lg bg-muted/50 whitespace-pre-wrap">
                    {response}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* History Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <History className="w-5 h-5 text-primary" />
                Historique des tests
              </CardTitle>
              <CardDescription>
                Vos 20 derniers tests
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {historyLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : testHistory && testHistory.length > 0 ? (
                <ScrollArea className="h-[500px]">
                  <div className="divide-y">
                    {testHistory.map((test) => (
                      <button
                        key={test.id}
                        onClick={() => loadFromHistory(test)}
                        className="w-full text-left p-4 hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Bot className="w-4 h-4 text-primary" />
                          <span className="font-medium text-sm truncate">
                            {test.agents_ia?.nom_agent || "Agent"}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                          {test.prompt_test}
                        </p>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          {format(new Date(test.date_test), "dd MMM à HH:mm", { locale: fr })}
                        </div>
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <History className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Aucun test effectué</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick tips */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" />
                Conseils
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <div className="flex items-start gap-2">
                <Server className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                <p>Les agents déployés s'exécutent sur votre serveur CrewAI pour plus de contrôle.</p>
              </div>
              <div className="flex items-start gap-2">
                <Cloud className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                <p>Les agents non déployés utilisent Lovable AI comme fallback.</p>
              </div>
              <div className="flex items-start gap-2">
                <History className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <p>Cliquez sur un test historique pour le recharger rapidement.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
