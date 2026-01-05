import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, GitBranch, Search } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Workflow = Tables<"workflows_ia">;

export default function AdminWorkflows() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingWorkflow, setEditingWorkflow] = useState<Workflow | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const queryClient = useQueryClient();

  const { data: workflows, isLoading } = useQuery({
    queryKey: ["admin-workflows"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workflows_ia")
        .select("*, projets(nom_projet, clients(nom_entreprise))")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: projets } = useQuery({
    queryKey: ["projets-for-workflows"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("id, nom_projet, clients(nom_entreprise)")
        .order("nom_projet");
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (workflow: Partial<Workflow>) => {
      if (editingWorkflow) {
        const { error } = await supabase
          .from("workflows_ia")
          .update(workflow)
          .eq("id", editingWorkflow.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("workflows_ia").insert([workflow as any]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-workflows"] });
      toast.success(editingWorkflow ? "Workflow mis à jour" : "Workflow créé");
      setIsDialogOpen(false);
      setEditingWorkflow(null);
    },
    onError: () => toast.error("Erreur lors de la sauvegarde"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("workflows_ia").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-workflows"] });
      toast.success("Workflow supprimé");
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    saveMutation.mutate({
      nom_workflow: formData.get("nom_workflow") as string,
      projet_id: formData.get("projet_id") as string,
      objectif: formData.get("objectif") as string,
      declencheur: formData.get("declencheur") as string,
      entrees: formData.get("entrees") as string,
      actions: formData.get("actions") as string,
      sorties: formData.get("sorties") as string,
      acteurs: formData.get("acteurs") as string,
      outils_impliques: formData.get("outils_impliques") as string,
      processus_concerne: formData.get("processus_concerne") as string,
      statut: formData.get("statut") as "brouillon" | "en_test" | "production",
    });
  };

  const filteredWorkflows = workflows?.filter(
    (w) =>
      w.nom_workflow.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.objectif?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusBadge = (statut: string) => {
    const variants: Record<string, "secondary" | "default" | "destructive"> = {
      brouillon: "secondary",
      en_test: "default",
      production: "destructive",
    };
    const labels: Record<string, string> = {
      brouillon: "Brouillon",
      en_test: "En test",
      production: "Production",
    };
    return <Badge variant={variants[statut] || "secondary"}>{labels[statut] || statut}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Workflows IA</h1>
          <p className="text-muted-foreground">Gérez les workflows d'automatisation IA</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditingWorkflow(null)}>
              <Plus className="w-4 h-4 mr-2" />
              Nouveau workflow
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingWorkflow ? "Modifier le workflow" : "Nouveau workflow"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nom_workflow">Nom du workflow *</Label>
                  <Input
                    id="nom_workflow"
                    name="nom_workflow"
                    defaultValue={editingWorkflow?.nom_workflow}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="projet_id">Projet *</Label>
                  <Select name="projet_id" defaultValue={editingWorkflow?.projet_id}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un projet" />
                    </SelectTrigger>
                    <SelectContent>
                      {projets?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.nom_projet} - {(p.clients as any)?.nom_entreprise}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="objectif">Objectif</Label>
                <Textarea id="objectif" name="objectif" defaultValue={editingWorkflow?.objectif || ""} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="declencheur">Déclencheur</Label>
                  <Input id="declencheur" name="declencheur" defaultValue={editingWorkflow?.declencheur || ""} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="processus_concerne">Processus concerné</Label>
                  <Input
                    id="processus_concerne"
                    name="processus_concerne"
                    defaultValue={editingWorkflow?.processus_concerne || ""}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="entrees">Entrées</Label>
                <Textarea id="entrees" name="entrees" defaultValue={editingWorkflow?.entrees || ""} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="actions">Actions</Label>
                <Textarea id="actions" name="actions" defaultValue={editingWorkflow?.actions || ""} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sorties">Sorties</Label>
                <Textarea id="sorties" name="sorties" defaultValue={editingWorkflow?.sorties || ""} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="acteurs">Acteurs</Label>
                  <Input id="acteurs" name="acteurs" defaultValue={editingWorkflow?.acteurs || ""} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="outils_impliques">Outils impliqués</Label>
                  <Input
                    id="outils_impliques"
                    name="outils_impliques"
                    defaultValue={editingWorkflow?.outils_impliques || ""}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="statut">Statut</Label>
                <Select name="statut" defaultValue={editingWorkflow?.statut || "brouillon"}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="brouillon">Brouillon</SelectItem>
                    <SelectItem value="en_test">En test</SelectItem>
                    <SelectItem value="production">Production</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? "Enregistrement..." : "Enregistrer"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un workflow..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center py-8 text-muted-foreground">Chargement...</p>
          ) : !filteredWorkflows?.length ? (
            <div className="text-center py-12">
              <GitBranch className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">Aucun workflow trouvé</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Projet</TableHead>
                  <TableHead>Objectif</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWorkflows.map((workflow) => (
                  <TableRow key={workflow.id}>
                    <TableCell className="font-medium">{workflow.nom_workflow}</TableCell>
                    <TableCell>
                      {(workflow as any).projets?.nom_projet}
                      <br />
                      <span className="text-xs text-muted-foreground">
                        {(workflow as any).projets?.clients?.nom_entreprise}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-xs truncate">{workflow.objectif}</TableCell>
                    <TableCell>{getStatusBadge(workflow.statut)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingWorkflow(workflow);
                          setIsDialogOpen(true);
                        }}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (confirm("Supprimer ce workflow ?")) deleteMutation.mutate(workflow.id);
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
    </div>
  );
}
