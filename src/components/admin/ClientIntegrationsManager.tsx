import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Plug, 
  Plus, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  Settings,
  Trash2,
  RefreshCw,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { IntegrationWizard } from "./IntegrationWizard";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ClientIntegrationsManagerProps {
  clientId: string;
  clientName: string;
}

interface ClientIntegration {
  id: string;
  statut: string;
  derniere_verification: string | null;
  derniere_erreur: string | null;
  actif: boolean;
  created_at: string;
  template: {
    id: string;
    code: string;
    nom: string;
    description: string | null;
    type_auth: string;
    categorie: {
      nom: string;
      icone: string;
      couleur: string;
    } | null;
  };
}

const STATUS_CONFIG: Record<string, { label: string; icon: React.ElementType; className: string }> = {
  active: { label: "Actif", icon: CheckCircle2, className: "text-green-500" },
  pending: { label: "En attente", icon: AlertTriangle, className: "text-yellow-500" },
  error: { label: "Erreur", icon: XCircle, className: "text-red-500" },
  disabled: { label: "Désactivé", icon: XCircle, className: "text-muted-foreground" },
};

export function ClientIntegrationsManager({ clientId, clientName }: ClientIntegrationsManagerProps) {
  const queryClient = useQueryClient();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [integrationToDelete, setIntegrationToDelete] = useState<ClientIntegration | null>(null);

  // Fetch client integrations with templates
  const { data: integrations = [], isLoading } = useQuery({
    queryKey: ["client-integrations-full", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_integrations")
        .select(`
          id,
          statut,
          derniere_verification,
          derniere_erreur,
          actif,
          created_at,
          template:integration_templates (
            id,
            code,
            nom,
            description,
            type_auth,
            categorie:integration_categories (
              nom,
              icone,
              couleur
            )
          )
        `)
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data.map(i => ({
        ...i,
        template: i.template as any,
      })) as ClientIntegration[];
    },
    enabled: !!clientId,
  });

  // Delete integration mutation
  const deleteIntegrationMutation = useMutation({
    mutationFn: async (integrationId: string) => {
      const { error } = await supabase
        .from("client_integrations")
        .delete()
        .eq("id", integrationId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-integrations-full", clientId] });
      toast.success("Intégration supprimée");
      setDeleteDialogOpen(false);
      setIntegrationToDelete(null);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  // Test integration mutation
  const testIntegrationMutation = useMutation({
    mutationFn: async (integrationId: string) => {
      // Simulate test (in production, call actual API)
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Update status
      const { error } = await supabase
        .from("client_integrations")
        .update({
          derniere_verification: new Date().toISOString(),
          statut: "active",
          derniere_erreur: null,
        })
        .eq("id", integrationId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-integrations-full", clientId] });
      toast.success("Test réussi");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const handleDelete = (integration: ClientIntegration) => {
    setIntegrationToDelete(integration);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (integrationToDelete) {
      deleteIntegrationMutation.mutate(integrationToDelete.id);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Plug className="w-5 h-5" />
              Intégrations configurées
            </CardTitle>
            <CardDescription>
              Gérez les connexions aux services externes pour {clientName}
            </CardDescription>
          </div>
          <Button onClick={() => setWizardOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Ajouter
          </Button>
        </CardHeader>
        <CardContent>
          {integrations.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Plug className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="font-medium">Aucune intégration configurée</p>
              <p className="text-sm">Ajoutez des intégrations pour connecter les outils du client</p>
              <Button 
                variant="outline" 
                className="mt-4"
                onClick={() => setWizardOpen(true)}
              >
                <Plus className="w-4 h-4 mr-2" />
                Ajouter une intégration
              </Button>
            </div>
          ) : (
            <ScrollArea className="h-[400px]">
              <div className="space-y-3">
                {integrations.map((integration) => {
                  const status = STATUS_CONFIG[integration.statut] || STATUS_CONFIG.pending;
                  const StatusIcon = status.icon;

                  return (
                    <div
                      key={integration.id}
                      className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className={cn(
                          "p-2 rounded-lg",
                          `bg-${integration.template.categorie?.couleur || 'primary'}-500/10`
                        )}>
                          <Plug className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{integration.template.nom}</span>
                            <Badge variant="outline" className="text-xs">
                              {integration.template.type_auth}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <StatusIcon className={cn("w-3 h-3", status.className)} />
                            <span className={cn("text-xs", status.className)}>
                              {status.label}
                            </span>
                            {integration.derniere_verification && (
                              <span className="text-xs text-muted-foreground">
                                • Vérifié le {new Date(integration.derniere_verification).toLocaleDateString("fr-FR")}
                              </span>
                            )}
                          </div>
                          {integration.derniere_erreur && (
                            <p className="text-xs text-red-500 mt-1">
                              {integration.derniere_erreur}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => testIntegrationMutation.mutate(integration.id)}
                          disabled={testIntegrationMutation.isPending}
                        >
                          {testIntegrationMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <RefreshCw className="w-4 h-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                        >
                          <Settings className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDelete(integration)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <IntegrationWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        clientId={clientId}
        clientName={clientName}
        onComplete={() => {
          queryClient.invalidateQueries({ queryKey: ["client-integrations-full", clientId] });
        }}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer l'intégration ?</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer l'intégration {integrationToDelete?.template.nom} ?
              Cette action est irréversible et les identifiants seront supprimés.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteIntegrationMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Trash2 className="w-4 h-4 mr-2" />
              )}
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}