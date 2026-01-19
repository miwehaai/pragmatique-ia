import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Building2,
  Server,
  Shield,
  Users,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Wifi,
  AlertTriangle,
  Sparkles,
  Cloud,
  Search,
  Bot,
  Copy,
  Lock,
  Database,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ClientCrewAIWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingClientId?: string;
  onComplete?: (clientId: string) => void;
}

type Step = "client" | "deployment" | "server" | "test" | "teams" | "complete";
type DeploymentMode = "central" | "client";

interface TeamTemplate {
  id: string;
  nom: string;
  description: string | null;
  objectif: string | null;
  process: string | null;
  is_verbose: boolean | null;
  use_memory: boolean | null;
  config: any;
  agents: AgentTemplate[];
}

interface AgentTemplate {
  id: string;
  nom: string;
  prenom: string | null;
  description: string | null;
  role_crewai: string | null;
  goal_crewai: string | null;
  backstory_crewai: string | null;
  instructions: string | null;
  tools_crewai: any;
  allow_delegation: boolean | null;
  max_iter: number | null;
  max_rpm: number | null;
  config_crewai: any;
  mission: string | null;
  limites: string | null;
  sources_donnees: string | null;
  ordre: number | null;
}

interface FormData {
  selected_client_id: string;
  deployment_mode: DeploymentMode;
  crewai_endpoint: string;
  ollama_model: string;
  selected_team_ids: string[];
}

const STEPS_CENTRAL: { id: Step; label: string; icon: React.ElementType }[] = [
  { id: "client", label: "Client", icon: Building2 },
  { id: "deployment", label: "Mode", icon: Cloud },
  { id: "teams", label: "Équipes", icon: Users },
  { id: "complete", label: "Terminé", icon: CheckCircle2 },
];

const STEPS_CLIENT_SERVER: { id: Step; label: string; icon: React.ElementType }[] = [
  { id: "client", label: "Client", icon: Building2 },
  { id: "deployment", label: "Mode", icon: Cloud },
  { id: "server", label: "Serveur", icon: Server },
  { id: "test", label: "Test", icon: Shield },
  { id: "teams", label: "Équipes", icon: Users },
  { id: "complete", label: "Terminé", icon: CheckCircle2 },
];

const DEFAULT_FORM: FormData = {
  selected_client_id: "",
  deployment_mode: "central",
  crewai_endpoint: "",
  ollama_model: "llama3.2",
  selected_team_ids: [],
};

export function ClientCrewAIWizard({ 
  open, 
  onOpenChange, 
  existingClientId,
  onComplete 
}: ClientCrewAIWizardProps) {
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState<Step>("client");
  const [formData, setFormData] = useState<FormData>({
    ...DEFAULT_FORM,
    selected_client_id: existingClientId || "",
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [teamSearchQuery, setTeamSearchQuery] = useState("");
  const [connectionTest, setConnectionTest] = useState<{
    status: "idle" | "testing" | "success" | "error";
    message?: string;
    latency?: number;
  }>({ status: "idle" });
  const [deploymentProgress, setDeploymentProgress] = useState<{
    current: number;
    total: number;
    currentTeam: string;
  } | null>(null);

  // Fetch all clients
  const { data: clients = [], isLoading: isLoadingClients } = useQuery({
    queryKey: ["all-clients-wizard"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, nom_entreprise, email_contact, crewai_endpoint")
        .order("nom_entreprise");
      if (error) throw error;
      return data;
    },
    enabled: open,
  });

  // Fetch template teams (crews with usage_type = 'template' or no client_id)
  const { data: teamTemplates = [], isLoading: isLoadingTeams } = useQuery({
    queryKey: ["team-templates-wizard"],
    queryFn: async () => {
      // Get template crews
      const { data: crews, error: crewsError } = await supabase
        .from("crews")
        .select("*")
        .or("usage_type.eq.template,client_id.is.null")
        .order("nom");
      
      if (crewsError) throw crewsError;
      if (!crews || crews.length === 0) return [];

      // Get crew members with agent details for each crew
      const teamsWithAgents: TeamTemplate[] = await Promise.all(
        crews.map(async (crew) => {
          const { data: members, error: membersError } = await supabase
            .from("crew_members")
            .select(`
              ordre,
              agents:agent_id (
                id,
                nom,
                prenom,
                description,
                role_crewai,
                goal_crewai,
                backstory_crewai,
                instructions,
                tools_crewai,
                allow_delegation,
                max_iter,
                max_rpm,
                config_crewai,
                mission,
                limites,
                sources_donnees
              )
            `)
            .eq("crew_id", crew.id)
            .order("ordre");

          const agents: AgentTemplate[] = members?.map((m: any) => ({
            ...m.agents,
            ordre: m.ordre,
          })).filter((a: any) => a.id) || [];

          return {
            id: crew.id,
            nom: crew.nom,
            description: crew.description,
            objectif: crew.objectif,
            process: crew.process,
            is_verbose: crew.is_verbose,
            use_memory: crew.use_memory,
            config: crew.config,
            agents,
          };
        })
      );

      return teamsWithAgents;
    },
    enabled: open && currentStep === "teams",
  });

  // Filtered clients based on search
  const filteredClients = clients.filter(client =>
    client.nom_entreprise.toLowerCase().includes(searchQuery.toLowerCase()) ||
    client.email_contact.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Filtered teams based on search
  const filteredTeams = teamTemplates.filter(team =>
    team.nom.toLowerCase().includes(teamSearchQuery.toLowerCase()) ||
    (team.description || "").toLowerCase().includes(teamSearchQuery.toLowerCase())
  );

  // Get selected client info
  const selectedClient = clients.find(c => c.id === formData.selected_client_id);

  // Dynamic steps based on deployment mode
  const STEPS = formData.deployment_mode === "central" ? STEPS_CENTRAL : STEPS_CLIENT_SERVER;
  const currentStepIndex = STEPS.findIndex(s => s.id === currentStep);
  const progress = ((currentStepIndex + 1) / STEPS.length) * 100;

  // Update client with server config
  const updateServerConfigMutation = useMutation({
    mutationFn: async () => {
      if (!formData.selected_client_id) throw new Error("Client non sélectionné");
      
      const { error } = await supabase
        .from("clients")
        .update({
          crewai_endpoint: formData.crewai_endpoint,
          ollama_model: formData.ollama_model,
        })
        .eq("id", formData.selected_client_id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      setCurrentStep("test");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  // Test connection
  const testConnection = async () => {
    if (!formData.crewai_endpoint) {
      toast.error("Veuillez entrer l'endpoint");
      return;
    }

    setConnectionTest({ status: "testing" });
    const startTime = Date.now();

    try {
      const { data, error } = await supabase.functions.invoke("crewai-test-connection", {
        body: { endpoint: formData.crewai_endpoint },
      });

      const latency = Date.now() - startTime;

      if (error || data?.error) {
        setConnectionTest({
          status: "error",
          message: error?.message || data?.error || "Connexion échouée",
        });
      } else {
        setConnectionTest({
          status: "success",
          message: "Connexion réussie",
          latency,
        });
      }
    } catch (err) {
      setConnectionTest({
        status: "error",
        message: err instanceof Error ? err.message : "Erreur inconnue",
      });
    }
  };

  // Deploy teams mutation - creates deployments without duplicating templates
  // Templates stay in agents/crews tables, instances go to agent_deployments only
  const deployTeamsMutation = useMutation({
    mutationFn: async () => {
      if (!formData.selected_client_id) throw new Error("Client non sélectionné");
      if (formData.selected_team_ids.length === 0) throw new Error("Aucune équipe sélectionnée");

      const selectedTeams = teamTemplates.filter(t => formData.selected_team_ids.includes(t.id));
      const totalAgents = selectedTeams.reduce((sum, team) => sum + team.agents.length, 0);
      let deployedCount = 0;

      for (const team of selectedTeams) {
        setDeploymentProgress({
          current: deployedCount,
          total: totalAgents,
          currentTeam: team.nom,
        });

        // 1. Create crew deployment for client
        const { data: crewDeployment, error: crewError } = await supabase
          .from("crew_deployments")
          .insert({
            nom: team.nom,
            description: team.description,
            process: team.process,
            is_verbose: team.is_verbose,
            use_memory: team.use_memory,
            config: team.config,
            client_id: formData.selected_client_id,
            source_crew_id: team.id,
            status: "deployed",
            deployed_at: new Date().toISOString(),
            actif: true,
          })
          .select()
          .single();

        if (crewError) throw crewError;

        // 2. Deploy each agent (NO duplication in agents table - only agent_deployments)
        for (const agent of team.agents) {
          // Create agent deployment record - this IS the client's isolated instance
          const { error: deploymentError } = await supabase
            .from("agent_deployments")
            .insert({
              source_agent_id: agent.id, // Reference to template
              client_id: formData.selected_client_id,
              nom: agent.nom,
              prenom: agent.prenom,
              description: agent.description,
              mission: agent.mission,
              instructions: agent.instructions,
              role_crewai: agent.role_crewai,
              goal_crewai: agent.goal_crewai,
              backstory_crewai: agent.backstory_crewai,
              tools_crewai: agent.tools_crewai,
              config_crewai: agent.config_crewai,
              allow_delegation: agent.allow_delegation,
              max_iter: agent.max_iter,
              max_rpm: agent.max_rpm,
              limites: agent.limites,
              sources_donnees: agent.sources_donnees,
              status: "deployed",
              deployed_at: new Date().toISOString(),
              actif: true,
              notes: JSON.stringify({
                source_crew_id: team.id,
                deployed_crew_id: crewDeployment.id,
                ordre: agent.ordre,
              }),
            });

          if (deploymentError) throw deploymentError;

          deployedCount++;
          setDeploymentProgress({
            current: deployedCount,
            total: totalAgents,
            currentTeam: team.nom,
          });
        }
      }

      return { teamsDeployed: selectedTeams.length, agentsDeployed: deployedCount };
    },
    onSuccess: (data) => {
      setDeploymentProgress(null);
      setCurrentStep("complete");
      toast.success(`${data.teamsDeployed} équipe(s) et ${data.agentsDeployed} agent(s) déployés`);
      queryClient.invalidateQueries({ queryKey: ["crewai-clients-monitoring"] });
      queryClient.invalidateQueries({ queryKey: ["all-clients"] });
      queryClient.invalidateQueries({ queryKey: ["crews"] });
      queryClient.invalidateQueries({ queryKey: ["agent-deployments"] });
    },
    onError: (error: Error) => {
      setDeploymentProgress(null);
      toast.error(error.message);
    },
  });

  const handleNext = () => {
    switch (currentStep) {
      case "client":
        setCurrentStep("deployment");
        break;
      case "deployment":
        if (formData.deployment_mode === "central") {
          // Mode serveur central - déploiement automatique sans configuration
          setCurrentStep("teams");
        } else {
          setCurrentStep("server");
        }
        break;
      case "server":
        updateServerConfigMutation.mutate();
        break;
      case "test":
        setCurrentStep("teams");
        break;
      case "teams":
        if (formData.selected_team_ids.length > 0) {
          deployTeamsMutation.mutate();
        } else {
          setCurrentStep("complete");
        }
        break;
      case "complete":
        onComplete?.(formData.selected_client_id);
        onOpenChange(false);
        resetWizard();
        break;
    }
  };

  // Auto-deploy when selecting central mode with teams
  const handleDeployNow = () => {
    if (formData.selected_team_ids.length > 0) {
      deployTeamsMutation.mutate();
    } else {
      toast.error("Veuillez sélectionner au moins une équipe");
    }
  };

  const handleBack = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStep(STEPS[prevIndex].id);
    }
  };

  const resetWizard = () => {
    setCurrentStep("client");
    setFormData({
      ...DEFAULT_FORM,
      selected_client_id: existingClientId || "",
    });
    setSearchQuery("");
    setTeamSearchQuery("");
    setConnectionTest({ status: "idle" });
    setDeploymentProgress(null);
  };

  const toggleTeamSelection = (teamId: string) => {
    setFormData(prev => ({
      ...prev,
      selected_team_ids: prev.selected_team_ids.includes(teamId)
        ? prev.selected_team_ids.filter(id => id !== teamId)
        : [...prev.selected_team_ids, teamId],
    }));
  };

  const canProceed = () => {
    switch (currentStep) {
      case "client":
        return !!formData.selected_client_id;
      case "deployment":
        return true;
      case "server":
        return formData.crewai_endpoint;
      case "test":
        return connectionTest.status === "success";
      case "teams":
        return true; // Can proceed without selecting teams (optional)
      case "complete":
        return true;
    }
  };

  const isLoading = updateServerConfigMutation.isPending || deployTeamsMutation.isPending;

  const selectedTeamsCount = formData.selected_team_ids.length;
  const selectedAgentsCount = teamTemplates
    .filter(t => formData.selected_team_ids.includes(t.id))
    .reduce((sum, t) => sum + t.agents.length, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Assistant de configuration CrewAI
          </DialogTitle>
        </DialogHeader>

        {/* Progress */}
        <div className="space-y-4">
          <Progress value={progress} className="h-2" />
          
          <div className="flex justify-between">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              const isActive = step.id === currentStep;
              const isCompleted = index < currentStepIndex;
              
              return (
                <div
                  key={step.id}
                  className={cn(
                    "flex flex-col items-center gap-1",
                    isActive && "text-primary",
                    isCompleted && "text-green-600",
                    !isActive && !isCompleted && "text-muted-foreground"
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center border-2",
                    isActive && "border-primary bg-primary/10",
                    isCompleted && "border-green-500 bg-green-100",
                    !isActive && !isCompleted && "border-muted"
                  )}>
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Icon className="w-4 h-4" />
                    )}
                  </div>
                  <span className="text-xs font-medium">{step.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto py-4 min-h-[350px]">
          {currentStep === "client" && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <Building2 className="w-12 h-12 mx-auto text-primary mb-2" />
                <h3 className="text-lg font-semibold">Sélectionner un client</h3>
                <p className="text-sm text-muted-foreground">
                  Choisissez le client à configurer
                </p>
              </div>
              
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher un client..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              <div className="border rounded-lg max-h-[200px] overflow-y-auto">
                {isLoadingClients ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredClients.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    Aucun client trouvé
                  </div>
                ) : (
                  filteredClients.map((client) => (
                    <div
                      key={client.id}
                      onClick={() => setFormData({ ...formData, selected_client_id: client.id })}
                      className={cn(
                        "flex items-center justify-between p-3 cursor-pointer hover:bg-muted/50 border-b last:border-b-0",
                        formData.selected_client_id === client.id && "bg-primary/10 border-l-4 border-l-primary"
                      )}
                    >
                      <div>
                        <p className="font-medium">{client.nom_entreprise}</p>
                        <p className="text-sm text-muted-foreground">{client.email_contact}</p>
                      </div>
                      {client.crewai_endpoint ? (
                        <Badge variant="outline" className="text-green-600 border-green-600">
                          <Server className="w-3 h-3 mr-1" />
                          Configuré
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          <Cloud className="w-3 h-3 mr-1" />
                          Central
                        </Badge>
                      )}
                    </div>
                  ))
                )}
              </div>

              {selectedClient && (
                <div className="bg-muted/50 rounded-lg p-3 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                  <div>
                    <p className="font-medium">{selectedClient.nom_entreprise}</p>
                    <p className="text-xs text-muted-foreground">
                      {selectedClient.crewai_endpoint || "Serveur central"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {currentStep === "deployment" && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <Cloud className="w-12 h-12 mx-auto text-primary mb-2" />
                <h3 className="text-lg font-semibold">Mode de déploiement</h3>
                <p className="text-sm text-muted-foreground">
                  Choisissez où les agents IA seront exécutés
                </p>
              </div>
              
              <RadioGroup
                value={formData.deployment_mode}
                onValueChange={(value) => setFormData({ ...formData, deployment_mode: value as DeploymentMode })}
                className="grid grid-cols-2 gap-4"
              >
                <div className="relative">
                  <RadioGroupItem value="central" id="wizard-mode-central" className="peer sr-only" />
                  <Label
                    htmlFor="wizard-mode-central"
                    className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-6 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary cursor-pointer"
                  >
                    <Cloud className="mb-3 h-8 w-8" />
                    <span className="font-semibold">Serveur Central</span>
                    <span className="text-xs text-muted-foreground text-center mt-2">
                      Exécution sur notre infrastructure. Aucune configuration requise.
                    </span>
                  </Label>
                </div>
                <div className="relative">
                  <RadioGroupItem value="client" id="wizard-mode-client" className="peer sr-only" />
                  <Label
                    htmlFor="wizard-mode-client"
                    className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-6 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary cursor-pointer"
                  >
                    <Building2 className="mb-3 h-8 w-8" />
                    <span className="font-semibold">Serveur Client</span>
                    <span className="text-xs text-muted-foreground text-center mt-2">
                      Exécution sur l'infrastructure du client avec mTLS.
                    </span>
                  </Label>
                </div>
              </RadioGroup>
            </div>
          )}

          {currentStep === "server" && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <Server className="w-12 h-12 mx-auto text-primary mb-2" />
                <h3 className="text-lg font-semibold">Configuration du serveur CrewAI</h3>
                <p className="text-sm text-muted-foreground">
                  Configurez l'endpoint et le modèle IA pour ce client
                </p>
              </div>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="crewai_endpoint">Endpoint CrewAI *</Label>
                  <Input
                    id="crewai_endpoint"
                    value={formData.crewai_endpoint}
                    onChange={(e) => setFormData({ ...formData, crewai_endpoint: e.target.value })}
                    placeholder="https://crewai.client.com:8000"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    URL du serveur Flask CrewAI du client
                  </p>
                </div>
                
                <div>
                  <Label htmlFor="ollama_model">Modèle Ollama</Label>
                  <Input
                    id="ollama_model"
                    value={formData.ollama_model}
                    onChange={(e) => setFormData({ ...formData, ollama_model: e.target.value })}
                    placeholder="llama3.2"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Modèle par défaut utilisé par ce client
                  </p>
                </div>
              </div>
            </div>
          )}

          {currentStep === "test" && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <Shield className="w-12 h-12 mx-auto text-primary mb-2" />
                <h3 className="text-lg font-semibold">Test de connexion</h3>
                <p className="text-sm text-muted-foreground">
                  Vérifiez que le serveur CrewAI est accessible
                </p>
              </div>
              
              <div className="space-y-4">
                <div className="p-4 bg-muted rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Endpoint</span>
                    <code className="text-xs bg-background px-2 py-1 rounded">
                      {formData.crewai_endpoint}
                    </code>
                  </div>
                </div>
                
                <div className="flex justify-center">
                  <Button 
                    onClick={testConnection}
                    disabled={connectionTest.status === "testing"}
                    size="lg"
                    className="gap-2"
                  >
                    {connectionTest.status === "testing" ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Test en cours...
                      </>
                    ) : (
                      <>
                        <Wifi className="w-4 h-4" />
                        Tester la connexion
                      </>
                    )}
                  </Button>
                </div>
                
                {connectionTest.status !== "idle" && connectionTest.status !== "testing" && (
                  <div className={cn(
                    "p-4 rounded-lg flex items-center gap-3",
                    connectionTest.status === "success" && "bg-green-50 border border-green-200",
                    connectionTest.status === "error" && "bg-red-50 border border-red-200"
                  )}>
                    {connectionTest.status === "success" ? (
                      <>
                        <CheckCircle2 className="w-6 h-6 text-green-600" />
                        <div>
                          <p className="font-medium text-green-800">Connexion réussie !</p>
                          <p className="text-sm text-green-600">
                            Latence : {connectionTest.latency}ms
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-6 h-6 text-red-600" />
                        <div>
                          <p className="font-medium text-red-800">Échec de la connexion</p>
                          <p className="text-sm text-red-600">{connectionTest.message}</p>
                        </div>
                      </>
                    )}
                  </div>
                )}
                
                {connectionTest.status === "error" && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-sm text-amber-800">
                      <p className="font-medium">Vérifiez les points suivants :</p>
                      <ul className="list-disc list-inside mt-1 space-y-1">
                        <li>Le serveur CrewAI est démarré</li>
                        <li>L'URL est correcte et accessible</li>
                        <li>Les certificats sont valides</li>
                        <li>Le pare-feu autorise les connexions</li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {currentStep === "teams" && (
            <div className="space-y-4">
              <div className="text-center mb-4">
                <Users className="w-12 h-12 mx-auto text-primary mb-2" />
                <h3 className="text-lg font-semibold">Attribuer des équipes IA</h3>
                <p className="text-sm text-muted-foreground">
                  Sélectionnez les équipes templates à déployer pour ce client
                </p>
              </div>

              {/* Info banner - different for central vs client server */}
              {formData.deployment_mode === "central" ? (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-start gap-2">
                  <Cloud className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                  <div className="text-sm text-green-800">
                    <p className="font-medium">Déploiement automatique sur nos serveurs</p>
                    <p className="text-xs mt-1">
                      Aucune configuration requise. Les équipes seront déployées automatiquement 
                      avec isolation complète des données client.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-start gap-2">
                  <Lock className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <div className="text-sm text-blue-800">
                    <p className="font-medium">Isolation multi-tenant stricte</p>
                    <p className="text-xs mt-1">
                      Chaque équipe sélectionnée sera dupliquée en instance indépendante avec sa propre mémoire, 
                      données et logs. Aucun partage entre clients.
                    </p>
                  </div>
                </div>
              )}
              
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher une équipe..."
                  value={teamSearchQuery}
                  onChange={(e) => setTeamSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              {/* Selection summary with deploy button for central mode */}
              {selectedTeamsCount > 0 && (
                <div className="bg-primary/10 rounded-lg p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Copy className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">
                      {selectedTeamsCount} équipe(s) • {selectedAgentsCount} agent(s)
                    </span>
                  </div>
                  {formData.deployment_mode === "central" ? (
                    <Button 
                      size="sm" 
                      onClick={handleDeployNow}
                      disabled={deployTeamsMutation.isPending}
                      className="gap-1"
                    >
                      {deployTeamsMutation.isPending ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      Déployer maintenant
                    </Button>
                  ) : (
                    <Badge variant="secondary">
                      <Database className="w-3 h-3 mr-1" />
                      Instances isolées
                    </Badge>
                  )}
                </div>
              )}

              <ScrollArea className="h-[220px] border rounded-lg">
                {isLoadingTeams ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredTeams.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>Aucune équipe template disponible</p>
                    <p className="text-xs mt-1">Créez d'abord des équipes dans AI Studio</p>
                  </div>
                ) : (
                  <div className="p-2 space-y-2">
                    {filteredTeams.map((team) => {
                      const isSelected = formData.selected_team_ids.includes(team.id);
                      return (
                        <div
                          key={team.id}
                          onClick={() => toggleTeamSelection(team.id)}
                          className={cn(
                            "p-4 rounded-lg border cursor-pointer transition-all",
                            isSelected 
                              ? "bg-primary/10 border-primary" 
                              : "hover:bg-muted/50 border-border"
                          )}
                        >
                          <div className="flex items-start gap-3">
                            <Checkbox
                              checked={isSelected}
                              className="mt-1"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <h4 className="font-medium">{team.nom}</h4>
                                <Badge variant="outline" className="text-xs">
                                  {team.agents.length} agent(s)
                                </Badge>
                              </div>
                              {team.description && (
                                <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                                  {team.description}
                                </p>
                              )}
                              {/* Agent preview */}
                              <div className="flex flex-wrap gap-1">
                                {team.agents.slice(0, 4).map((agent) => (
                                  <Badge key={agent.id} variant="secondary" className="text-xs">
                                    <Bot className="w-3 h-3 mr-1" />
                                    {agent.prenom || agent.nom}
                                  </Badge>
                                ))}
                                {team.agents.length > 4 && (
                                  <Badge variant="secondary" className="text-xs">
                                    +{team.agents.length - 4}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>

              {/* Deployment progress */}
              {deploymentProgress && (
                <div className="bg-muted rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">Déploiement automatique en cours...</span>
                    <span>{deploymentProgress.current}/{deploymentProgress.total}</span>
                  </div>
                  <Progress 
                    value={(deploymentProgress.current / deploymentProgress.total) * 100} 
                    className="h-2" 
                  />
                  <p className="text-xs text-muted-foreground">
                    Équipe : {deploymentProgress.currentTeam}
                  </p>
                </div>
              )}

              <p className="text-xs text-muted-foreground text-center">
                {formData.deployment_mode === "central" 
                  ? "Sélectionnez des équipes et cliquez sur Déployer maintenant"
                  : "Vous pouvez ignorer cette étape et attribuer des équipes plus tard"
                }
              </p>
            </div>
          )}

          {currentStep === "complete" && (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Configuration terminée !</h3>
              <p className="text-muted-foreground mb-6">
                Le client est maintenant configuré avec ses équipes IA isolées.
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                <Badge variant="secondary" className="gap-1">
                  <Building2 className="w-3 h-3" />
                  {selectedClient?.nom_entreprise || "Client"}
                </Badge>
                {formData.deployment_mode === "client" && (
                  <Badge variant="secondary" className="gap-1">
                    <Server className="w-3 h-3" />
                    Serveur dédié
                  </Badge>
                )}
                {formData.deployment_mode === "central" && (
                  <Badge variant="secondary" className="gap-1">
                    <Cloud className="w-3 h-3" />
                    Serveur central
                  </Badge>
                )}
                {selectedTeamsCount > 0 && (
                  <Badge variant="secondary" className="gap-1">
                    <Users className="w-3 h-3" />
                    {selectedTeamsCount} équipe(s)
                  </Badge>
                )}
                {selectedAgentsCount > 0 && (
                  <Badge variant="secondary" className="gap-1">
                    <Bot className="w-3 h-3" />
                    {selectedAgentsCount} agent(s)
                  </Badge>
                )}
              </div>
              
              {selectedTeamsCount > 0 && (
                <div className="mt-6 p-3 bg-green-50 border border-green-200 rounded-lg inline-flex items-center gap-2">
                  <Lock className="w-4 h-4 text-green-600" />
                  <span className="text-sm text-green-800">
                    Instances totalement isolées créées
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex justify-between">
          <Button
            variant="outline"
            onClick={handleBack}
            disabled={currentStepIndex === 0 || isLoading}
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            Retour
          </Button>
          
          <Button
            onClick={handleNext}
            disabled={!canProceed() || isLoading}
          >
            {isLoading && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
            {currentStep === "complete" ? (
              "Terminer"
            ) : currentStep === "teams" ? (
              selectedTeamsCount > 0 ? `Déployer ${selectedTeamsCount} équipe(s)` : "Ignorer"
            ) : (
              <>
                Suivant
                <ArrowRight className="w-4 h-4 ml-1" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
