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
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { Bot, Send, Loader2, Clock, MessageSquare, Sparkles, History, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";

export default function ClientSandbox() {
  const { clientUser } = useClientAuth();
  const queryClient = useQueryClient();
  const [selectedAgent, setSelectedAgent] = useState<string>("");
  const [prompt, setPrompt] = useState("");
  const [response, setResponse] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  // Fetch agents for the client's projects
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
      
      const { data, error } = await supabase
        .from("agents_ia")
        .select("*")
        .in("projet_id", projetIds)
        .eq("actif", true);
      
      if (error) throw error;
      return data || [];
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

  // Test mutation
  const testMutation = useMutation({
    mutationFn: async ({ agentId, promptText }: { agentId: string; promptText: string }) => {
      const agent = agents?.find(a => a.id === agentId);
      if (!agent) throw new Error("Agent non trouvé");

      // Get projet_id for the agent
      const projetId = agent.projet_id;

      // Build system prompt from agent config
      const systemPrompt = `Tu es ${agent.nom_agent}, un agent IA.
${agent.mission ? `Mission: ${agent.mission}` : ""}
${agent.instructions ? `Instructions: ${agent.instructions}` : ""}
${agent.limites ? `Limites: ${agent.limites}` : ""}

Réponds de manière professionnelle et utile.`;

      // Call AI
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

      const { reply } = await aiResponse.json();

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
      toast.error(error instanceof Error ? error.message : "Erreur lors du test");
    },
  });

  const handleSubmit = () => {
    if (!selectedAgent) {
      toast.error("Veuillez sélectionner un agent");
      return;
    }
    if (!prompt.trim()) {
      toast.error("Veuillez saisir un prompt");
      return;
    }
    
    setResponse(null);
    testMutation.mutate({ agentId: selectedAgent, promptText: prompt });
  };

  const loadFromHistory = (test: typeof testHistory extends (infer T)[] ? T : never) => {
    if (test.agent_id) setSelectedAgent(test.agent_id);
    setPrompt(test.prompt_test);
    setResponse(test.reponse_obtenue);
  };

  const selectedAgentData = agents?.find(a => a.id === selectedAgent);

  return (
    <div className="space-y-6">
      <SectionTitleWithHelp
        title="Sandbox de test"
        tooltip="Testez vos agents IA en envoyant des prompts et visualisez leurs réponses en temps réel."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main testing area */}
        <div className="lg:col-span-2 space-y-6">
          {/* Agent Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Bot className="w-5 h-5 text-primary" />
                Sélectionner un agent
              </CardTitle>
              <CardDescription>
                Choisissez l'agent IA que vous souhaitez tester
              </CardDescription>
            </CardHeader>
            <CardContent>
              {agentsLoading ? (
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
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {selectedAgentData && (
                    <div className="p-3 rounded-lg bg-muted/50 space-y-2">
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
                Saisissez le message à envoyer à l'agent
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
                  disabled={!selectedAgent || !prompt.trim() || testMutation.isPending}
                >
                  {testMutation.isPending ? (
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
          {(response || testMutation.isPending) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-primary" />
                  Réponse de l'agent
                </CardTitle>
              </CardHeader>
              <CardContent>
                {testMutation.isPending ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="text-center space-y-3">
                      <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
                      <p className="text-muted-foreground">Génération de la réponse...</p>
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
        </div>
      </div>
    </div>
  );
}
