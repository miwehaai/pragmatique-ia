import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Plug, Link, Search } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";

type Integration = Tables<"integrations">;
type ActivationIntegration = Tables<"activations_integration">;

export default function AdminIntegrations() {
  const [isIntegrationDialogOpen, setIsIntegrationDialogOpen] = useState(false);
  const [isActivationDialogOpen, setIsActivationDialogOpen] = useState(false);
  const [editingIntegration, setEditingIntegration] = useState<Integration | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const queryClient = useQueryClient();

  const { data: integrations, isLoading: loadingIntegrations } = useQuery({
    queryKey: ["admin-integrations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("integrations")
        .select("*")
        .order("nom");
      if (error) throw error;
      return data;
    },
  });

  const { data: activations, isLoading: loadingActivations } = useQuery({
    queryKey: ["admin-activations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activations_integration")
        .select("*, integrations(nom), clients(nom_entreprise), projets(nom_projet)")
        .order("date_activation", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: clients } = useQuery({
    queryKey: ["clients-for-integrations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("id, nom_entreprise").order("nom_entreprise");
      if (error) throw error;
      return data;
    },
  });

  const saveIntegrationMutation = useMutation({
    mutationFn: async (integration: Partial<Integration>) => {
      if (editingIntegration) {
        const { error } = await supabase.from("integrations").update(integration).eq("id", editingIntegration.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("integrations").insert([integration as any]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-integrations"] });
      toast.success(editingIntegration ? "Intégration mise à jour" : "Intégration créée");
      setIsIntegrationDialogOpen(false);
      setEditingIntegration(null);
    },
    onError: () => toast.error("Erreur lors de la sauvegarde"),
  });

  const deleteIntegrationMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("integrations").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-integrations"] });
      toast.success("Intégration supprimée");
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  const createActivationMutation = useMutation({
    mutationFn: async (data: Partial<ActivationIntegration>) => {
      const { error } = await supabase.from("activations_integration").insert([data as any]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-activations"] });
      toast.success("Activation créée");
      setIsActivationDialogOpen(false);
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const toggleActivation = useMutation({
    mutationFn: async ({ id, actif }: { id: string; actif: boolean }) => {
      const { error } = await supabase.from("activations_integration").update({ actif }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-activations"] });
      toast.success("Statut mis à jour");
    },
  });

  const handleIntegrationSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    saveIntegrationMutation.mutate({
      nom: formData.get("nom") as string,
      code: formData.get("code") as string,
      description: formData.get("description") as string,
      niveau_complexite: formData.get("niveau_complexite") as "simple" | "intermediaire" | "avance",
    });
  };

  const handleActivationSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createActivationMutation.mutate({
      client_id: formData.get("client_id") as string,
      integration_id: formData.get("integration_id") as string,
      commentaire: formData.get("commentaire") as string,
      date_activation: new Date().toISOString(),
    });
  };

  const getComplexityBadge = (niveau: string) => {
    const variants: Record<string, "secondary" | "default" | "destructive"> = {
      simple: "secondary",
      intermediaire: "default",
      avance: "destructive",
    };
    return <Badge variant={variants[niveau] || "secondary"}>{niveau}</Badge>;
  };

  const filteredIntegrations = integrations?.filter(
    (i) =>
      i.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      i.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold">Intégrations</h1>
        <p className="text-muted-foreground">Gérez les intégrations et leurs activations</p>
      </div>

      <Tabs defaultValue="integrations">
        <TabsList>
          <TabsTrigger value="integrations">
            <Plug className="w-4 h-4 mr-2" />
            Catalogue
          </TabsTrigger>
          <TabsTrigger value="activations">
            <Link className="w-4 h-4 mr-2" />
            Activations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="integrations" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-4 flex-1">
                <div className="relative max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Rechercher..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Dialog open={isIntegrationDialogOpen} onOpenChange={setIsIntegrationDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={() => setEditingIntegration(null)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Nouvelle intégration
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {editingIntegration ? "Modifier l'intégration" : "Nouvelle intégration"}
                    </DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleIntegrationSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="nom">Nom *</Label>
                      <Input id="nom" name="nom" defaultValue={editingIntegration?.nom} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="code">Code *</Label>
                      <Input id="code" name="code" defaultValue={editingIntegration?.code} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        name="description"
                        defaultValue={editingIntegration?.description || ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="niveau_complexite">Niveau de complexité</Label>
                      <Select name="niveau_complexite" defaultValue={editingIntegration?.niveau_complexite || "simple"}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="simple">Simple</SelectItem>
                          <SelectItem value="intermediaire">Intermédiaire</SelectItem>
                          <SelectItem value="avance">Avancé</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" onClick={() => setIsIntegrationDialogOpen(false)}>
                        Annuler
                      </Button>
                      <Button type="submit" disabled={saveIntegrationMutation.isPending}>
                        Enregistrer
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {loadingIntegrations ? (
                <p className="text-center py-8 text-muted-foreground">Chargement...</p>
              ) : !filteredIntegrations?.length ? (
                <div className="text-center py-12">
                  <Plug className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">Aucune intégration</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nom</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Complexité</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredIntegrations.map((integration) => (
                      <TableRow key={integration.id}>
                        <TableCell className="font-medium">{integration.nom}</TableCell>
                        <TableCell>
                          <code className="text-xs bg-muted px-2 py-1 rounded">{integration.code}</code>
                        </TableCell>
                        <TableCell className="max-w-xs truncate">{integration.description}</TableCell>
                        <TableCell>{getComplexityBadge(integration.niveau_complexite)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setEditingIntegration(integration);
                              setIsIntegrationDialogOpen(true);
                            }}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              if (confirm("Supprimer cette intégration ?"))
                                deleteIntegrationMutation.mutate(integration.id);
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activations" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Activations</CardTitle>
                <CardDescription>Intégrations activées pour les clients</CardDescription>
              </div>
              <Dialog open={isActivationDialogOpen} onOpenChange={setIsActivationDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    Nouvelle activation
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Activer une intégration</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleActivationSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="client_id">Client *</Label>
                      <Select name="client_id" required>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner un client" />
                        </SelectTrigger>
                        <SelectContent>
                          {clients?.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.nom_entreprise}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="integration_id">Intégration *</Label>
                      <Select name="integration_id" required>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner une intégration" />
                        </SelectTrigger>
                        <SelectContent>
                          {integrations?.map((i) => (
                            <SelectItem key={i.id} value={i.id}>
                              {i.nom}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="commentaire">Commentaire</Label>
                      <Textarea id="commentaire" name="commentaire" />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" onClick={() => setIsActivationDialogOpen(false)}>
                        Annuler
                      </Button>
                      <Button type="submit" disabled={createActivationMutation.isPending}>
                        Activer
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {loadingActivations ? (
                <p className="text-center py-8 text-muted-foreground">Chargement...</p>
              ) : !activations?.length ? (
                <div className="text-center py-12">
                  <Link className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">Aucune activation</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Client</TableHead>
                      <TableHead>Intégration</TableHead>
                      <TableHead>Date d'activation</TableHead>
                      <TableHead>Active</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activations.map((activation) => (
                      <TableRow key={activation.id}>
                        <TableCell className="font-medium">{(activation as any).clients?.nom_entreprise}</TableCell>
                        <TableCell>{(activation as any).integrations?.nom}</TableCell>
                        <TableCell>
                          {format(new Date(activation.date_activation), "dd MMM yyyy", { locale: fr })}
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={activation.actif}
                            onCheckedChange={(checked) =>
                              toggleActivation.mutate({ id: activation.id, actif: checked })
                            }
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
