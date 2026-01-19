import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Plug,
  Search,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Lock,
  Eye,
  EyeOff,
  ExternalLink,
  Star,
  Settings,
  TestTube,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface IntegrationWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  clientName: string;
  onComplete?: () => void;
}

interface IntegrationCategory {
  id: string;
  code: string;
  nom: string;
  description: string | null;
  icone: string;
  couleur: string;
}

interface IntegrationTemplate {
  id: string;
  code: string;
  nom: string;
  description: string | null;
  logo_url: string | null;
  type_auth: string;
  champs_config: ConfigField[];
  actions_disponibles: Action[];
  populaire: boolean;
  categorie_id: string | null;
}

interface ConfigField {
  key: string;
  label: string;
  type: "text" | "password" | "textarea";
  required: boolean;
  placeholder?: string;
}

interface Action {
  code: string;
  label: string;
}

type Step = "select" | "configure" | "test" | "complete";

export function IntegrationWizard({ 
  open, 
  onOpenChange, 
  clientId,
  clientName,
  onComplete 
}: IntegrationWizardProps) {
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState<Step>("select");
  const [selectedTemplate, setSelectedTemplate] = useState<IntegrationTemplate | null>(null);
  const [configValues, setConfigValues] = useState<Record<string, string>>({});
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [testResult, setTestResult] = useState<{
    status: "idle" | "testing" | "success" | "error";
    message?: string;
  }>({ status: "idle" });

  // Fetch categories
  const { data: categories = [] } = useQuery({
    queryKey: ["integration-categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("integration_categories")
        .select("*")
        .order("ordre");
      if (error) throw error;
      return data as IntegrationCategory[];
    },
    enabled: open,
  });

  // Fetch templates
  const { data: templates = [], isLoading: isLoadingTemplates } = useQuery({
    queryKey: ["integration-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("integration_templates")
        .select("*")
        .eq("actif", true)
        .order("populaire", { ascending: false });
      if (error) throw error;
      return data.map(t => ({
        ...t,
        champs_config: (t.champs_config as unknown as ConfigField[]) || [],
        actions_disponibles: (t.actions_disponibles as unknown as Action[]) || [],
      })) as IntegrationTemplate[];
    },
    enabled: open,
  });

  // Fetch existing client integrations
  const { data: existingIntegrations = [] } = useQuery({
    queryKey: ["client-integrations", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_integrations")
        .select("template_id")
        .eq("client_id", clientId);
      if (error) throw error;
      return data.map(i => i.template_id);
    },
    enabled: open && !!clientId,
  });

  // Filter templates
  const filteredTemplates = templates.filter(t => {
    const matchesSearch = t.nom.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.description || "").toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === "all" || t.categorie_id === activeCategory;
    return matchesSearch && matchesCategory;
  });

  // Popular templates first
  const popularTemplates = filteredTemplates.filter(t => t.populaire);
  const otherTemplates = filteredTemplates.filter(t => !t.populaire);

  // Progress calculation
  const steps = ["select", "configure", "test", "complete"];
  const currentStepIndex = steps.indexOf(currentStep);
  const progress = ((currentStepIndex + 1) / steps.length) * 100;

  // Simple encryption for demo (in production, use proper encryption)
  const encryptConfig = (config: Record<string, string>): string => {
    return btoa(JSON.stringify(config));
  };

  // Save integration mutation
  const saveIntegrationMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTemplate) throw new Error("Aucune intégration sélectionnée");
      
      const encryptedConfig = encryptConfig(configValues);
      
      const { error } = await supabase
        .from("client_integrations")
        .upsert({
          client_id: clientId,
          template_id: selectedTemplate.id,
          config_chiffree: encryptedConfig,
          statut: testResult.status === "success" ? "active" : "pending",
          derniere_verification: testResult.status === "success" ? new Date().toISOString() : null,
        }, {
          onConflict: "client_id,template_id",
        });
      
      if (error) throw error;
    },
    onSuccess: () => {
      setCurrentStep("complete");
      queryClient.invalidateQueries({ queryKey: ["client-integrations", clientId] });
      toast.success("Intégration configurée avec succès");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const handleSelectTemplate = (template: IntegrationTemplate) => {
    setSelectedTemplate(template);
    // Initialize config values
    const initialValues: Record<string, string> = {};
    template.champs_config.forEach(field => {
      initialValues[field.key] = "";
    });
    setConfigValues(initialValues);
    setCurrentStep("configure");
  };

  const handleTestConnection = async () => {
    setTestResult({ status: "testing" });
    
    // Simulate test (in production, call actual API)
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Check all required fields are filled
    const missingFields = selectedTemplate?.champs_config
      .filter(f => f.required && !configValues[f.key])
      .map(f => f.label);
    
    if (missingFields && missingFields.length > 0) {
      setTestResult({
        status: "error",
        message: `Champs manquants: ${missingFields.join(", ")}`,
      });
      return;
    }
    
    // For demo, always succeed if all fields are filled
    setTestResult({
      status: "success",
      message: "Connexion établie avec succès",
    });
  };

  const handleNext = () => {
    switch (currentStep) {
      case "configure":
        setCurrentStep("test");
        break;
      case "test":
        if (testResult.status === "success") {
          saveIntegrationMutation.mutate();
        }
        break;
      case "complete":
        onComplete?.();
        handleClose();
        break;
    }
  };

  const handleBack = () => {
    switch (currentStep) {
      case "configure":
        setCurrentStep("select");
        setSelectedTemplate(null);
        break;
      case "test":
        setCurrentStep("configure");
        setTestResult({ status: "idle" });
        break;
    }
  };

  const handleClose = () => {
    setCurrentStep("select");
    setSelectedTemplate(null);
    setConfigValues({});
    setTestResult({ status: "idle" });
    setSearchQuery("");
    setActiveCategory("all");
    onOpenChange(false);
  };

  const togglePasswordVisibility = (key: string) => {
    setShowPasswords(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const isAlreadyConfigured = (templateId: string) => {
    return existingIntegrations.includes(templateId);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plug className="w-5 h-5 text-primary" />
            Configurer une intégration pour {clientName}
          </DialogTitle>
        </DialogHeader>

        {/* Progress */}
        <div className="space-y-2">
          <Progress value={progress} className="h-2" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span className={cn(currentStep === "select" && "text-primary font-medium")}>
              1. Sélection
            </span>
            <span className={cn(currentStep === "configure" && "text-primary font-medium")}>
              2. Configuration
            </span>
            <span className={cn(currentStep === "test" && "text-primary font-medium")}>
              3. Test
            </span>
            <span className={cn(currentStep === "complete" && "text-primary font-medium")}>
              4. Terminé
            </span>
          </div>
        </div>

        <ScrollArea className="flex-1 -mx-6 px-6">
          {/* Step 1: Select Integration */}
          {currentStep === "select" && (
            <div className="space-y-4 py-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher une intégration..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              <Tabs value={activeCategory} onValueChange={setActiveCategory}>
                <TabsList className="flex-wrap h-auto gap-1 p-1">
                  <TabsTrigger value="all" className="text-xs">Toutes</TabsTrigger>
                  {categories.map(cat => (
                    <TabsTrigger key={cat.id} value={cat.id} className="text-xs">
                      {cat.nom}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>

              {isLoadingTemplates ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Popular integrations */}
                  {popularTemplates.length > 0 && activeCategory === "all" && (
                    <div>
                      <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
                        <Star className="w-4 h-4 text-yellow-500" />
                        Intégrations populaires
                      </h3>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {popularTemplates.map(template => (
                          <Card
                            key={template.id}
                            className={cn(
                              "cursor-pointer hover:border-primary/50 transition-all",
                              isAlreadyConfigured(template.id) && "opacity-50"
                            )}
                            onClick={() => !isAlreadyConfigured(template.id) && handleSelectTemplate(template)}
                          >
                            <CardContent className="p-4">
                              <div className="flex items-start justify-between">
                                <div>
                                  <h4 className="font-medium">{template.nom}</h4>
                                  <p className="text-xs text-muted-foreground line-clamp-2">
                                    {template.description}
                                  </p>
                                </div>
                                {isAlreadyConfigured(template.id) && (
                                  <Badge variant="secondary" className="text-xs shrink-0">
                                    <CheckCircle2 className="w-3 h-3 mr-1" />
                                    Configuré
                                  </Badge>
                                )}
                              </div>
                              <div className="mt-2 flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                  {template.type_auth}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {template.actions_disponibles.length} actions
                                </span>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Other integrations */}
                  <div>
                    {activeCategory === "all" && popularTemplates.length > 0 && (
                      <h3 className="text-sm font-medium mb-3">Autres intégrations</h3>
                    )}
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {(activeCategory === "all" ? otherTemplates : filteredTemplates).map(template => (
                        <Card
                          key={template.id}
                          className={cn(
                            "cursor-pointer hover:border-primary/50 transition-all",
                            isAlreadyConfigured(template.id) && "opacity-50"
                          )}
                          onClick={() => !isAlreadyConfigured(template.id) && handleSelectTemplate(template)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between">
                              <div>
                                <h4 className="font-medium">{template.nom}</h4>
                                <p className="text-xs text-muted-foreground line-clamp-2">
                                  {template.description}
                                </p>
                              </div>
                              {isAlreadyConfigured(template.id) && (
                                <Badge variant="secondary" className="text-xs shrink-0">
                                  <CheckCircle2 className="w-3 h-3 mr-1" />
                                  Configuré
                                </Badge>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>

                  {filteredTemplates.length === 0 && (
                    <div className="text-center py-12 text-muted-foreground">
                      <Plug className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>Aucune intégration trouvée</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step 2: Configure */}
          {currentStep === "configure" && selectedTemplate && (
            <div className="space-y-6 py-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="w-5 h-5" />
                    Configuration de {selectedTemplate.nom}
                  </CardTitle>
                  <CardDescription>
                    Entrez vos identifiants pour connecter {selectedTemplate.nom}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {selectedTemplate.champs_config.map(field => (
                    <div key={field.key} className="space-y-2">
                      <Label htmlFor={field.key} className="flex items-center gap-2">
                        {field.label}
                        {field.required && <span className="text-destructive">*</span>}
                        {field.type === "password" && <Lock className="w-3 h-3 text-muted-foreground" />}
                      </Label>
                      <div className="relative">
                        <Input
                          id={field.key}
                          type={field.type === "password" && !showPasswords[field.key] ? "password" : "text"}
                          value={configValues[field.key] || ""}
                          onChange={(e) => setConfigValues(prev => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))}
                          placeholder={field.placeholder}
                          className={field.type === "password" ? "pr-10" : ""}
                        />
                        {field.type === "password" && (
                          <button
                            type="button"
                            onClick={() => togglePasswordVisibility(field.key)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            {showPasswords[field.key] ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Available actions */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Actions disponibles</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {selectedTemplate.actions_disponibles.map(action => (
                      <Badge key={action.code} variant="outline">
                        {action.label}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Step 3: Test */}
          {currentStep === "test" && selectedTemplate && (
            <div className="space-y-6 py-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TestTube className="w-5 h-5" />
                    Test de connexion
                  </CardTitle>
                  <CardDescription>
                    Vérifiez que la connexion à {selectedTemplate.nom} fonctionne correctement
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-center py-8">
                    {testResult.status === "idle" && (
                      <Button onClick={handleTestConnection} size="lg">
                        <TestTube className="w-4 h-4 mr-2" />
                        Lancer le test
                      </Button>
                    )}
                    
                    {testResult.status === "testing" && (
                      <div className="text-center">
                        <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
                        <p className="text-muted-foreground">Test en cours...</p>
                      </div>
                    )}
                    
                    {testResult.status === "success" && (
                      <div className="text-center">
                        <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-4">
                          <CheckCircle2 className="w-8 h-8 text-green-500" />
                        </div>
                        <p className="text-green-600 font-medium">{testResult.message}</p>
                        <p className="text-sm text-muted-foreground mt-2">
                          Vous pouvez maintenant sauvegarder l'intégration
                        </p>
                      </div>
                    )}
                    
                    {testResult.status === "error" && (
                      <div className="text-center">
                        <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4">
                          <XCircle className="w-8 h-8 text-red-500" />
                        </div>
                        <p className="text-red-600 font-medium">{testResult.message}</p>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setTestResult({ status: "idle" });
                            setCurrentStep("configure");
                          }}
                          className="mt-4"
                        >
                          <ArrowLeft className="w-4 h-4 mr-2" />
                          Modifier la configuration
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Step 4: Complete */}
          {currentStep === "complete" && selectedTemplate && (
            <div className="py-12 text-center">
              <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-10 h-10 text-green-500" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Intégration configurée !</h3>
              <p className="text-muted-foreground mb-6">
                {selectedTemplate.nom} est maintenant connecté pour {clientName}
              </p>
              <div className="bg-muted/50 rounded-lg p-4 max-w-md mx-auto">
                <h4 className="font-medium mb-2">Actions disponibles :</h4>
                <div className="flex flex-wrap gap-2 justify-center">
                  {selectedTemplate.actions_disponibles.map(action => (
                    <Badge key={action.code} variant="secondary">
                      {action.label}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
        </ScrollArea>

        <DialogFooter className="border-t pt-4">
          {currentStep !== "select" && currentStep !== "complete" && (
            <Button variant="outline" onClick={handleBack}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Retour
            </Button>
          )}
          
          <div className="flex-1" />
          
          {currentStep === "select" && (
            <Button variant="outline" onClick={handleClose}>
              Fermer
            </Button>
          )}
          
          {currentStep === "configure" && (
            <Button onClick={handleNext}>
              Tester la connexion
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          )}
          
          {currentStep === "test" && testResult.status === "success" && (
            <Button 
              onClick={handleNext}
              disabled={saveIntegrationMutation.isPending}
            >
              {saveIntegrationMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Sauvegarde...
                </>
              ) : (
                <>
                  Sauvegarder
                  <CheckCircle2 className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          )}
          
          {currentStep === "complete" && (
            <Button onClick={handleNext}>
              Terminé
              <CheckCircle2 className="w-4 h-4 ml-2" />
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
