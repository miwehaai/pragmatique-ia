import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, GraduationCap, Search, Video, FileText, BookOpen, Play } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Module = Tables<"modules_formation">;

export default function AdminFormation() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<Module | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const queryClient = useQueryClient();

  const { data: modules, isLoading } = useQuery({
    queryKey: ["admin-modules-formation"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("modules_formation")
        .select("*")
        .order("code");
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (module: Partial<Module>) => {
      if (editingModule) {
        const { error } = await supabase.from("modules_formation").update(module).eq("id", editingModule.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("modules_formation").insert([module as any]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-modules-formation"] });
      toast.success(editingModule ? "Module mis à jour" : "Module créé");
      setIsDialogOpen(false);
      setEditingModule(null);
    },
    onError: () => toast.error("Erreur lors de la sauvegarde"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("modules_formation").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-modules-formation"] });
      toast.success("Module supprimé");
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  const toggleAccessibility = useMutation({
    mutationFn: async ({ id, accessible_client }: { id: string; accessible_client: boolean }) => {
      const { error } = await supabase.from("modules_formation").update({ accessible_client }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-modules-formation"] });
      toast.success("Accessibilité mise à jour");
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    saveMutation.mutate({
      titre: formData.get("titre") as string,
      code: formData.get("code") as string,
      description: formData.get("description") as string,
      type_contenu: formData.get("type_contenu") as "video" | "pdf" | "article" | "replay",
      niveau: formData.get("niveau") as "debutant" | "intermediaire" | "avance",
      url_contenu: formData.get("url_contenu") as string,
      accessible_client: formData.get("accessible_client") === "on",
    });
  };

  const filteredModules = modules?.filter(
    (m) =>
      m.titre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "video":
        return <Video className="w-4 h-4" />;
      case "pdf":
        return <FileText className="w-4 h-4" />;
      case "article":
        return <BookOpen className="w-4 h-4" />;
      case "replay":
        return <Play className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  const getNiveauBadge = (niveau: string) => {
    const variants: Record<string, "secondary" | "default" | "destructive"> = {
      debutant: "secondary",
      intermediaire: "default",
      avance: "destructive",
    };
    const labels: Record<string, string> = {
      debutant: "Débutant",
      intermediaire: "Intermédiaire",
      avance: "Avancé",
    };
    return <Badge variant={variants[niveau] || "secondary"}>{labels[niveau] || niveau}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Formation</h1>
          <p className="text-muted-foreground">Gérez les modules de formation</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditingModule(null)}>
              <Plus className="w-4 h-4 mr-2" />
              Nouveau module
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingModule ? "Modifier le module" : "Nouveau module"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="titre">Titre *</Label>
                  <Input id="titre" name="titre" defaultValue={editingModule?.titre} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="code">Code *</Label>
                  <Input id="code" name="code" defaultValue={editingModule?.code} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" name="description" defaultValue={editingModule?.description || ""} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="type_contenu">Type de contenu</Label>
                  <Select name="type_contenu" defaultValue={editingModule?.type_contenu || "video"}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="video">Vidéo</SelectItem>
                      <SelectItem value="pdf">PDF</SelectItem>
                      <SelectItem value="article">Article</SelectItem>
                      <SelectItem value="replay">Replay</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="niveau">Niveau</Label>
                  <Select name="niveau" defaultValue={editingModule?.niveau || "debutant"}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="debutant">Débutant</SelectItem>
                      <SelectItem value="intermediaire">Intermédiaire</SelectItem>
                      <SelectItem value="avance">Avancé</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="url_contenu">URL du contenu</Label>
                <Input id="url_contenu" name="url_contenu" defaultValue={editingModule?.url_contenu || ""} />
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="accessible_client"
                  name="accessible_client"
                  defaultChecked={editingModule?.accessible_client ?? true}
                />
                <Label htmlFor="accessible_client">Accessible aux clients</Label>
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
                placeholder="Rechercher un module..."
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
          ) : !filteredModules?.length ? (
            <div className="text-center py-12">
              <GraduationCap className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">Aucun module de formation</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Titre</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Accessible</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredModules.map((module) => (
                  <TableRow key={module.id}>
                    <TableCell>
                      <code className="text-xs bg-muted px-2 py-1 rounded">{module.code}</code>
                    </TableCell>
                    <TableCell className="font-medium">{module.titre}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getTypeIcon(module.type_contenu)}
                        <span className="capitalize">{module.type_contenu}</span>
                      </div>
                    </TableCell>
                    <TableCell>{getNiveauBadge(module.niveau)}</TableCell>
                    <TableCell>
                      <Switch
                        checked={module.accessible_client}
                        onCheckedChange={(checked) =>
                          toggleAccessibility.mutate({ id: module.id, accessible_client: checked })
                        }
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingModule(module);
                          setIsDialogOpen(true);
                        }}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (confirm("Supprimer ce module ?")) deleteMutation.mutate(module.id);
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
