import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Key, Award, Trash2, Eye, EyeOff, Copy } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";

type CleApi = Tables<"cles_api">;
type Licence = Tables<"licences">;

export default function AdminApiLicences() {
  const [isApiDialogOpen, setIsApiDialogOpen] = useState(false);
  const [isLicenceDialogOpen, setIsLicenceDialogOpen] = useState(false);
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const queryClient = useQueryClient();

  const { data: clesApi, isLoading: loadingApi } = useQuery({
    queryKey: ["admin-cles-api"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cles_api")
        .select("*, clients(nom_entreprise), projets(nom_projet)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: licences, isLoading: loadingLicences } = useQuery({
    queryKey: ["admin-licences"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("licences")
        .select("*, clients(nom_entreprise), projets(nom_projet)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: clients } = useQuery({
    queryKey: ["clients-for-api"],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("id, nom_entreprise").order("nom_entreprise");
      if (error) throw error;
      return data;
    },
  });

  const { data: projets } = useQuery({
    queryKey: ["projets-for-api"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("id, nom_projet, client_id")
        .order("nom_projet");
      if (error) throw error;
      return data;
    },
  });

  const generateApiKey = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let result = "aip_";
    for (let i = 0; i < 32; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const createApiMutation = useMutation({
    mutationFn: async (data: Partial<CleApi>) => {
      const { error } = await supabase.from("cles_api").insert([{
        ...data,
        cle: generateApiKey(),
        date_generation: new Date().toISOString(),
      } as any]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-cles-api"] });
      toast.success("Clé API créée");
      setIsApiDialogOpen(false);
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const createLicenceMutation = useMutation({
    mutationFn: async (data: Partial<Licence>) => {
      const { error } = await supabase.from("licences").insert([data as any]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-licences"] });
      toast.success("Licence créée");
      setIsLicenceDialogOpen(false);
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const toggleApiKey = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from("cles_api").update({ active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-cles-api"] });
      toast.success("Statut mis à jour");
    },
  });

  const toggleLicence = useMutation({
    mutationFn: async ({ id, actif }: { id: string; actif: boolean }) => {
      const { error } = await supabase.from("licences").update({ actif }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-licences"] });
      toast.success("Statut mis à jour");
    },
  });

  const deleteApiMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cles_api").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-cles-api"] });
      toast.success("Clé supprimée");
    },
  });

  const handleApiSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createApiMutation.mutate({
      client_id: formData.get("client_id") as string,
      projet_id: (formData.get("projet_id") as string) || null,
      date_expiration: formData.get("date_expiration") as string,
      commentaire: formData.get("commentaire") as string,
    });
  };

  const handleLicenceSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createLicenceMutation.mutate({
      client_id: formData.get("client_id") as string,
      projet_id: (formData.get("projet_id") as string) || null,
      plan: formData.get("plan") as "essentiel" | "pro" | "entreprise" | "sur_mesure",
      date_debut: formData.get("date_debut") as string,
      date_fin: (formData.get("date_fin") as string) || null,
      nb_utilisateurs_autorises: parseInt(formData.get("nb_utilisateurs_autorises") as string) || 5,
      nb_agents_autorises: parseInt(formData.get("nb_agents_autorises") as string) || 1,
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Clé copiée");
  };

  const getPlanBadge = (plan: string) => {
    const variants: Record<string, "secondary" | "default" | "destructive" | "outline"> = {
      essentiel: "secondary",
      pro: "default",
      entreprise: "destructive",
      sur_mesure: "outline",
    };
    return <Badge variant={variants[plan] || "secondary"}>{plan}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold">Clés API & Licences</h1>
        <p className="text-muted-foreground">Gérez les accès API et les licences clients</p>
      </div>

      <Tabs defaultValue="api">
        <TabsList>
          <TabsTrigger value="api">
            <Key className="w-4 h-4 mr-2" />
            Clés API
          </TabsTrigger>
          <TabsTrigger value="licences">
            <Award className="w-4 h-4 mr-2" />
            Licences
          </TabsTrigger>
        </TabsList>

        <TabsContent value="api" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Clés API</CardTitle>
                <CardDescription>Gérez les clés d'accès à l'API</CardDescription>
              </div>
              <Dialog open={isApiDialogOpen} onOpenChange={setIsApiDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    Nouvelle clé
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Nouvelle clé API</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleApiSubmit} className="space-y-4">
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
                      <Label htmlFor="projet_id">Projet (optionnel)</Label>
                      <Select name="projet_id">
                        <SelectTrigger>
                          <SelectValue placeholder="Tous les projets" />
                        </SelectTrigger>
                        <SelectContent>
                          {projets?.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.nom_projet}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="date_expiration">Date d'expiration *</Label>
                      <Input id="date_expiration" name="date_expiration" type="date" required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="commentaire">Commentaire</Label>
                      <Input id="commentaire" name="commentaire" />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" onClick={() => setIsApiDialogOpen(false)}>
                        Annuler
                      </Button>
                      <Button type="submit" disabled={createApiMutation.isPending}>
                        Générer la clé
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {loadingApi ? (
                <p className="text-center py-8 text-muted-foreground">Chargement...</p>
              ) : !clesApi?.length ? (
                <div className="text-center py-12">
                  <Key className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">Aucune clé API</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Client</TableHead>
                      <TableHead>Clé</TableHead>
                      <TableHead>Expiration</TableHead>
                      <TableHead>Active</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clesApi.map((cle) => (
                      <TableRow key={cle.id}>
                        <TableCell className="font-medium">{(cle as any).clients?.nom_entreprise}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <code className="text-xs bg-muted px-2 py-1 rounded">
                              {showKeys[cle.id] ? cle.cle : "••••••••••••••••"}
                            </code>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setShowKeys((prev) => ({ ...prev, [cle.id]: !prev[cle.id] }))}
                            >
                              {showKeys[cle.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => copyToClipboard(cle.cle)}>
                              <Copy className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>
                          {format(new Date(cle.date_expiration), "dd MMM yyyy", { locale: fr })}
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={cle.active}
                            onCheckedChange={(checked) => toggleApiKey.mutate({ id: cle.id, active: checked })}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              if (confirm("Supprimer cette clé ?")) deleteApiMutation.mutate(cle.id);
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

        <TabsContent value="licences" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Licences</CardTitle>
                <CardDescription>Gérez les licences et abonnements</CardDescription>
              </div>
              <Dialog open={isLicenceDialogOpen} onOpenChange={setIsLicenceDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    Nouvelle licence
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Nouvelle licence</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleLicenceSubmit} className="space-y-4">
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
                      <Label htmlFor="plan">Plan *</Label>
                      <Select name="plan" defaultValue="essentiel">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="essentiel">Essentiel</SelectItem>
                          <SelectItem value="pro">Pro</SelectItem>
                          <SelectItem value="entreprise">Entreprise</SelectItem>
                          <SelectItem value="sur_mesure">Sur mesure</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="date_debut">Date de début *</Label>
                        <Input id="date_debut" name="date_debut" type="date" required />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="date_fin">Date de fin</Label>
                        <Input id="date_fin" name="date_fin" type="date" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="nb_utilisateurs_autorises">Utilisateurs max</Label>
                        <Input
                          id="nb_utilisateurs_autorises"
                          name="nb_utilisateurs_autorises"
                          type="number"
                          defaultValue="5"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="nb_agents_autorises">Agents max</Label>
                        <Input id="nb_agents_autorises" name="nb_agents_autorises" type="number" defaultValue="1" />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" onClick={() => setIsLicenceDialogOpen(false)}>
                        Annuler
                      </Button>
                      <Button type="submit" disabled={createLicenceMutation.isPending}>
                        Créer la licence
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {loadingLicences ? (
                <p className="text-center py-8 text-muted-foreground">Chargement...</p>
              ) : !licences?.length ? (
                <div className="text-center py-12">
                  <Award className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">Aucune licence</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Client</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Période</TableHead>
                      <TableHead>Utilisateurs</TableHead>
                      <TableHead>Agents</TableHead>
                      <TableHead>Active</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {licences.map((licence) => (
                      <TableRow key={licence.id}>
                        <TableCell className="font-medium">{(licence as any).clients?.nom_entreprise}</TableCell>
                        <TableCell>{getPlanBadge(licence.plan)}</TableCell>
                        <TableCell>
                          {format(new Date(licence.date_debut), "dd/MM/yyyy", { locale: fr })}
                          {licence.date_fin && (
                            <>
                              {" → "}
                              {format(new Date(licence.date_fin), "dd/MM/yyyy", { locale: fr })}
                            </>
                          )}
                        </TableCell>
                        <TableCell>{licence.nb_utilisateurs_autorises}</TableCell>
                        <TableCell>{licence.nb_agents_autorises}</TableCell>
                        <TableCell>
                          <Switch
                            checked={licence.actif}
                            onCheckedChange={(checked) => toggleLicence.mutate({ id: licence.id, actif: checked })}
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
