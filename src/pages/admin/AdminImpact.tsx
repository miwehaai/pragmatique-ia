import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, TrendingUp, Clock, Euro, Zap, Search } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Impact = Tables<"impacts_ia">;

export default function AdminImpact() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingImpact, setEditingImpact] = useState<Impact | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const queryClient = useQueryClient();

  const { data: impacts, isLoading } = useQuery({
    queryKey: ["admin-impacts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("impacts_ia")
        .select("*, projets(nom_projet, clients(nom_entreprise))")
        .order("periode", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: projets } = useQuery({
    queryKey: ["projets-for-impacts"],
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
    mutationFn: async (impact: Partial<Impact>) => {
      if (editingImpact) {
        const { error } = await supabase.from("impacts_ia").update(impact).eq("id", editingImpact.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("impacts_ia").insert([impact as any]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-impacts"] });
      toast.success(editingImpact ? "Impact mis à jour" : "Impact créé");
      setIsDialogOpen(false);
      setEditingImpact(null);
    },
    onError: () => toast.error("Erreur lors de la sauvegarde"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("impacts_ia").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-impacts"] });
      toast.success("Impact supprimé");
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    saveMutation.mutate({
      projet_id: formData.get("projet_id") as string,
      periode: formData.get("periode") as string,
      heures_economisees: parseFloat(formData.get("heures_economisees") as string) || null,
      economie_estimee_euros: parseFloat(formData.get("economie_estimee_euros") as string) || null,
      taches_automatisees: parseInt(formData.get("taches_automatisees") as string) || null,
      taux_adoption_interne: parseFloat(formData.get("taux_adoption_interne") as string) || null,
      commentaire: formData.get("commentaire") as string,
    });
  };

  const filteredImpacts = impacts?.filter(
    (i) =>
      i.periode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (i as any).projets?.nom_projet?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Calcul des stats globales
  const stats = {
    totalHeures: impacts?.reduce((acc, i) => acc + (i.heures_economisees || 0), 0) || 0,
    totalEconomies: impacts?.reduce((acc, i) => acc + (i.economie_estimee_euros || 0), 0) || 0,
    totalTaches: impacts?.reduce((acc, i) => acc + (i.taches_automatisees || 0), 0) || 0,
    avgAdoption: impacts?.length
      ? (impacts.reduce((acc, i) => acc + (i.taux_adoption_interne || 0), 0) / impacts.length).toFixed(0)
      : 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Impact IA</h1>
          <p className="text-muted-foreground">Suivez les KPIs et l'impact de l'IA sur les projets</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditingImpact(null)}>
              <Plus className="w-4 h-4 mr-2" />
              Nouvel enregistrement
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingImpact ? "Modifier l'impact" : "Nouvel enregistrement d'impact"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="projet_id">Projet *</Label>
                  <Select name="projet_id" defaultValue={editingImpact?.projet_id}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un projet" />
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
                  <Label htmlFor="periode">Période *</Label>
                  <Input
                    id="periode"
                    name="periode"
                    placeholder="ex: 2024-01"
                    defaultValue={editingImpact?.periode}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="heures_economisees">Heures économisées</Label>
                  <Input
                    id="heures_economisees"
                    name="heures_economisees"
                    type="number"
                    step="0.5"
                    defaultValue={editingImpact?.heures_economisees || ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="economie_estimee_euros">Économie (€)</Label>
                  <Input
                    id="economie_estimee_euros"
                    name="economie_estimee_euros"
                    type="number"
                    step="0.01"
                    defaultValue={editingImpact?.economie_estimee_euros || ""}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="taches_automatisees">Tâches automatisées</Label>
                  <Input
                    id="taches_automatisees"
                    name="taches_automatisees"
                    type="number"
                    defaultValue={editingImpact?.taches_automatisees || ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="taux_adoption_interne">Taux d'adoption (%)</Label>
                  <Input
                    id="taux_adoption_interne"
                    name="taux_adoption_interne"
                    type="number"
                    min="0"
                    max="100"
                    defaultValue={editingImpact?.taux_adoption_interne || ""}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="commentaire">Commentaire</Label>
                <Textarea id="commentaire" name="commentaire" defaultValue={editingImpact?.commentaire || ""} />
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

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Heures économisées
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalHeures.toLocaleString()} h</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Euro className="w-4 h-4" />
              Économies totales
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalEconomies.toLocaleString()} €</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Zap className="w-4 h-4" />
              Tâches automatisées
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalTaches.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Adoption moyenne
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgAdoption}%</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher..."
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
          ) : !filteredImpacts?.length ? (
            <div className="text-center py-12">
              <TrendingUp className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">Aucune donnée d'impact</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Période</TableHead>
                  <TableHead>Projet</TableHead>
                  <TableHead>Heures éco.</TableHead>
                  <TableHead>Économie €</TableHead>
                  <TableHead>Tâches auto.</TableHead>
                  <TableHead>Adoption</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredImpacts.map((impact) => (
                  <TableRow key={impact.id}>
                    <TableCell className="font-medium">{impact.periode}</TableCell>
                    <TableCell>
                      {(impact as any).projets?.nom_projet}
                      <br />
                      <span className="text-xs text-muted-foreground">
                        {(impact as any).projets?.clients?.nom_entreprise}
                      </span>
                    </TableCell>
                    <TableCell>{impact.heures_economisees?.toLocaleString() || "-"}</TableCell>
                    <TableCell>{impact.economie_estimee_euros?.toLocaleString() || "-"} €</TableCell>
                    <TableCell>{impact.taches_automatisees || "-"}</TableCell>
                    <TableCell>{impact.taux_adoption_interne ? `${impact.taux_adoption_interne}%` : "-"}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingImpact(impact);
                          setIsDialogOpen(true);
                        }}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (confirm("Supprimer cet enregistrement ?")) deleteMutation.mutate(impact.id);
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
