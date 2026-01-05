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
import { Plus, Pencil, Trash2, FolderOpen, Search, Download, FileCode, FileText, Workflow } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Ressource = Tables<"ressources_exclusives">;

export default function AdminRessources() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRessource, setEditingRessource] = useState<Ressource | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const queryClient = useQueryClient();

  const { data: ressources, isLoading } = useQuery({
    queryKey: ["admin-ressources"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ressources_exclusives")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (ressource: Partial<Ressource>) => {
      if (editingRessource) {
        const { error } = await supabase
          .from("ressources_exclusives")
          .update(ressource)
          .eq("id", editingRessource.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("ressources_exclusives").insert([ressource as any]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-ressources"] });
      toast.success(editingRessource ? "Ressource mise à jour" : "Ressource créée");
      setIsDialogOpen(false);
      setEditingRessource(null);
    },
    onError: () => toast.error("Erreur lors de la sauvegarde"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ressources_exclusives").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-ressources"] });
      toast.success("Ressource supprimée");
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    saveMutation.mutate({
      titre: formData.get("titre") as string,
      description: formData.get("description") as string,
      categorie: formData.get("categorie") as "prompts" | "modeles" | "scripts" | "workflows",
      niveau_acces: formData.get("niveau_acces") as "essentiel" | "pro" | "entreprise" | "sur_mesure",
      url_telechargement: formData.get("url_telechargement") as string,
    });
  };

  const filteredRessources = ressources?.filter(
    (r) =>
      r.titre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.categorie.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getCategoryIcon = (categorie: string) => {
    switch (categorie) {
      case "prompts":
        return <FileText className="w-4 h-4" />;
      case "modeles":
        return <FileCode className="w-4 h-4" />;
      case "scripts":
        return <FileCode className="w-4 h-4" />;
      case "workflows":
        return <Workflow className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  const getCategoryBadge = (categorie: string) => {
    const labels: Record<string, string> = {
      prompts: "Prompts",
      modeles: "Modèles",
      scripts: "Scripts",
      workflows: "Workflows",
    };
    return (
      <Badge variant="outline" className="flex items-center gap-1 w-fit">
        {getCategoryIcon(categorie)}
        {labels[categorie] || categorie}
      </Badge>
    );
  };

  const getAccessBadge = (niveau: string) => {
    const variants: Record<string, "secondary" | "default" | "destructive" | "outline"> = {
      essentiel: "secondary",
      pro: "default",
      entreprise: "destructive",
      sur_mesure: "outline",
    };
    return <Badge variant={variants[niveau] || "secondary"}>{niveau}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Ressources exclusives</h1>
          <p className="text-muted-foreground">Gérez les ressources partagées avec les clients</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditingRessource(null)}>
              <Plus className="w-4 h-4 mr-2" />
              Nouvelle ressource
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingRessource ? "Modifier la ressource" : "Nouvelle ressource"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="titre">Titre *</Label>
                <Input id="titre" name="titre" defaultValue={editingRessource?.titre} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  name="description"
                  defaultValue={editingRessource?.description || ""}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="categorie">Catégorie *</Label>
                  <Select name="categorie" defaultValue={editingRessource?.categorie || "prompts"}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="prompts">Prompts</SelectItem>
                      <SelectItem value="modeles">Modèles</SelectItem>
                      <SelectItem value="scripts">Scripts</SelectItem>
                      <SelectItem value="workflows">Workflows</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="niveau_acces">Niveau d'accès</Label>
                  <Select name="niveau_acces" defaultValue={editingRessource?.niveau_acces || "essentiel"}>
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
              </div>
              <div className="space-y-2">
                <Label htmlFor="url_telechargement">URL de téléchargement</Label>
                <Input
                  id="url_telechargement"
                  name="url_telechargement"
                  defaultValue={editingRessource?.url_telechargement || ""}
                />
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
                placeholder="Rechercher une ressource..."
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
          ) : !filteredRessources?.length ? (
            <div className="text-center py-12">
              <FolderOpen className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">Aucune ressource</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Titre</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Niveau d'accès</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRessources.map((ressource) => (
                  <TableRow key={ressource.id}>
                    <TableCell className="font-medium">{ressource.titre}</TableCell>
                    <TableCell>{getCategoryBadge(ressource.categorie)}</TableCell>
                    <TableCell className="max-w-xs truncate">{ressource.description}</TableCell>
                    <TableCell>{getAccessBadge(ressource.niveau_acces)}</TableCell>
                    <TableCell className="text-right">
                      {ressource.url_telechargement && (
                        <Button variant="ghost" size="icon" asChild>
                          <a href={ressource.url_telechargement} target="_blank" rel="noopener noreferrer">
                            <Download className="w-4 h-4" />
                          </a>
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingRessource(ressource);
                          setIsDialogOpen(true);
                        }}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (confirm("Supprimer cette ressource ?")) deleteMutation.mutate(ressource.id);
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
