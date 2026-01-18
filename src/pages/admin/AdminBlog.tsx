import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { 
  Plus, Edit, Trash2, Eye, EyeOff, Calendar, Clock, 
  FileText, Image, Tag, Search, ExternalLink, Loader2
} from "lucide-react";

interface BlogPost {
  id: string;
  titre: string;
  slug: string;
  extrait: string | null;
  contenu: string;
  image_url: string | null;
  auteur: string | null;
  categorie: string | null;
  tags: string[] | null;
  publie: boolean;
  date_publication: string | null;
  meta_title: string | null;
  meta_description: string | null;
  temps_lecture_minutes: number | null;
  vues: number;
  created_at: string;
  updated_at: string;
}

const emptyPost: Partial<BlogPost> = {
  titre: "",
  slug: "",
  extrait: "",
  contenu: "",
  image_url: "",
  auteur: "Grégory Music",
  categorie: "",
  tags: [],
  publie: false,
  meta_title: "",
  meta_description: "",
  temps_lecture_minutes: 5,
};

export default function AdminBlog() {
  const queryClient = useQueryClient();
  const [editingPost, setEditingPost] = useState<Partial<BlogPost> | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [tagsInput, setTagsInput] = useState("");

  const { data: posts, isLoading } = useQuery({
    queryKey: ["admin-blog-posts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("*")
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data as BlogPost[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (post: Partial<BlogPost>) => {
      const slug = post.slug || post.titre?.toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

      const postData = {
        titre: post.titre!,
        contenu: post.contenu!,
        slug,
        extrait: post.extrait,
        image_url: post.image_url,
        auteur: post.auteur,
        categorie: post.categorie,
        tags: post.tags,
        publie: post.publie,
        meta_title: post.meta_title,
        meta_description: post.meta_description,
        temps_lecture_minutes: post.temps_lecture_minutes,
        date_publication: post.publie && !post.date_publication 
          ? new Date().toISOString() 
          : post.date_publication,
      };

      if (post.id) {
        const { error } = await supabase
          .from("blog_posts")
          .update(postData)
          .eq("id", post.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("blog_posts")
          .insert([postData]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-blog-posts"] });
      setIsDialogOpen(false);
      setEditingPost(null);
      toast.success("Article enregistré");
    },
    onError: (error) => {
      toast.error("Erreur: " + (error instanceof Error ? error.message : "Erreur inconnue"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("blog_posts")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-blog-posts"] });
      toast.success("Article supprimé");
    },
    onError: () => {
      toast.error("Erreur lors de la suppression");
    },
  });

  const togglePublishMutation = useMutation({
    mutationFn: async ({ id, publie }: { id: string; publie: boolean }) => {
      const { error } = await supabase
        .from("blog_posts")
        .update({ 
          publie,
          date_publication: publie ? new Date().toISOString() : null,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-blog-posts"] });
      toast.success("Statut mis à jour");
    },
  });

  const filteredPosts = posts?.filter(post =>
    post.titre.toLowerCase().includes(searchQuery.toLowerCase()) ||
    post.categorie?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleEdit = (post: BlogPost) => {
    setEditingPost(post);
    setTagsInput(post.tags?.join(", ") || "");
    setIsDialogOpen(true);
  };

  const handleNew = () => {
    setEditingPost({ ...emptyPost });
    setTagsInput("");
    setIsDialogOpen(true);
  };

  const handleSave = () => {
    if (!editingPost?.titre || !editingPost?.contenu) {
      toast.error("Le titre et le contenu sont requis");
      return;
    }
    
    const tags = tagsInput.split(",").map(t => t.trim()).filter(Boolean);
    saveMutation.mutate({ ...editingPost, tags });
  };

  const generateSlug = () => {
    if (editingPost?.titre) {
      const slug = editingPost.titre
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      setEditingPost({ ...editingPost, slug });
    }
  };

  return (
    <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Blog</h1>
            <p className="text-muted-foreground">Gérez les articles du blog</p>
          </div>
          <Button onClick={handleNew}>
            <Plus className="w-4 h-4 mr-2" />
            Nouvel article
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Total articles</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{posts?.length || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Publiés</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-green-600">
                {posts?.filter(p => p.publie).length || 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Brouillons</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-orange-600">
                {posts?.filter(p => !p.publie).length || 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Vues totales</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {posts?.reduce((acc, p) => acc + (p.vues || 0), 0) || 0}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher un article..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Posts Table */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Titre</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Vues</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                    </TableCell>
                  </TableRow>
                ) : filteredPosts && filteredPosts.length > 0 ? (
                  filteredPosts.map((post) => (
                    <TableRow key={post.id}>
                      <TableCell className="font-medium max-w-xs truncate">
                        {post.titre}
                      </TableCell>
                      <TableCell>
                        {post.categorie && (
                          <Badge variant="outline">{post.categorie}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={post.publie ? "default" : "secondary"}>
                          {post.publie ? "Publié" : "Brouillon"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {post.date_publication
                          ? format(new Date(post.date_publication), "dd/MM/yyyy", { locale: fr })
                          : "-"}
                      </TableCell>
                      <TableCell>{post.vues}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => togglePublishMutation.mutate({ 
                              id: post.id, 
                              publie: !post.publie 
                            })}
                            title={post.publie ? "Dépublier" : "Publier"}
                          >
                            {post.publie ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </Button>
                          {post.publie && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => window.open(`/blog/${post.slug}`, "_blank")}
                              title="Voir l'article"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(post)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              if (confirm("Supprimer cet article ?")) {
                                deleteMutation.mutate(post.id);
                              }
                            }}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Aucun article trouvé
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Edit Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingPost?.id ? "Modifier l'article" : "Nouvel article"}
              </DialogTitle>
            </DialogHeader>

            <Tabs defaultValue="content" className="mt-4">
              <TabsList className="grid grid-cols-3 w-full">
                <TabsTrigger value="content">
                  <FileText className="w-4 h-4 mr-2" />
                  Contenu
                </TabsTrigger>
                <TabsTrigger value="media">
                  <Image className="w-4 h-4 mr-2" />
                  Média
                </TabsTrigger>
                <TabsTrigger value="seo">
                  <Tag className="w-4 h-4 mr-2" />
                  SEO
                </TabsTrigger>
              </TabsList>

              <TabsContent value="content" className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Titre *</Label>
                    <Input
                      value={editingPost?.titre || ""}
                      onChange={(e) => setEditingPost({ ...editingPost, titre: e.target.value })}
                      placeholder="Titre de l'article"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Slug (URL)</Label>
                    <div className="flex gap-2">
                      <Input
                        value={editingPost?.slug || ""}
                        onChange={(e) => setEditingPost({ ...editingPost, slug: e.target.value })}
                        placeholder="mon-article"
                      />
                      <Button type="button" variant="outline" onClick={generateSlug}>
                        Générer
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Extrait</Label>
                  <Textarea
                    value={editingPost?.extrait || ""}
                    onChange={(e) => setEditingPost({ ...editingPost, extrait: e.target.value })}
                    placeholder="Résumé de l'article (affiché dans la liste)"
                    rows={2}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Contenu * (HTML supporté)</Label>
                  <Textarea
                    value={editingPost?.contenu || ""}
                    onChange={(e) => setEditingPost({ ...editingPost, contenu: e.target.value })}
                    placeholder="<p>Votre contenu ici...</p>"
                    rows={15}
                    className="font-mono text-sm"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Auteur</Label>
                    <Input
                      value={editingPost?.auteur || ""}
                      onChange={(e) => setEditingPost({ ...editingPost, auteur: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Catégorie</Label>
                    <Input
                      value={editingPost?.categorie || ""}
                      onChange={(e) => setEditingPost({ ...editingPost, categorie: e.target.value })}
                      placeholder="IA, Automatisation..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Temps de lecture (min)</Label>
                    <Input
                      type="number"
                      value={editingPost?.temps_lecture_minutes || 5}
                      onChange={(e) => setEditingPost({ 
                        ...editingPost, 
                        temps_lecture_minutes: parseInt(e.target.value) || 5 
                      })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Tags (séparés par des virgules)</Label>
                  <Input
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="IA, PME, Automatisation"
                  />
                </div>
              </TabsContent>

              <TabsContent value="media" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>URL de l'image principale</Label>
                  <Input
                    value={editingPost?.image_url || ""}
                    onChange={(e) => setEditingPost({ ...editingPost, image_url: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
                {editingPost?.image_url && (
                  <div className="rounded-lg overflow-hidden border">
                    <img 
                      src={editingPost.image_url} 
                      alt="Aperçu" 
                      className="w-full h-48 object-cover"
                    />
                  </div>
                )}
              </TabsContent>

              <TabsContent value="seo" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>Meta Title (max 60 caractères)</Label>
                  <Input
                    value={editingPost?.meta_title || ""}
                    onChange={(e) => setEditingPost({ ...editingPost, meta_title: e.target.value })}
                    maxLength={60}
                    placeholder={editingPost?.titre || "Titre pour les moteurs de recherche"}
                  />
                  <p className="text-xs text-muted-foreground">
                    {(editingPost?.meta_title || "").length}/60
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Meta Description (max 160 caractères)</Label>
                  <Textarea
                    value={editingPost?.meta_description || ""}
                    onChange={(e) => setEditingPost({ ...editingPost, meta_description: e.target.value })}
                    maxLength={160}
                    rows={2}
                    placeholder={editingPost?.extrait || "Description pour les moteurs de recherche"}
                  />
                  <p className="text-xs text-muted-foreground">
                    {(editingPost?.meta_description || "").length}/160
                  </p>
                </div>

                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm font-medium mb-1">Aperçu Google</p>
                  <p className="text-blue-600 text-lg">
                    {editingPost?.meta_title || editingPost?.titre || "Titre de l'article"}
                  </p>
                  <p className="text-green-700 text-sm">
                    i-a.partners/blog/{editingPost?.slug || "mon-article"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {editingPost?.meta_description || editingPost?.extrait || "Description de l'article..."}
                  </p>
                </div>
              </TabsContent>
            </Tabs>

            <div className="flex items-center justify-between pt-4 border-t mt-4">
              <div className="flex items-center gap-2">
                <Switch
                  checked={editingPost?.publie || false}
                  onCheckedChange={(checked) => setEditingPost({ ...editingPost, publie: checked })}
                />
                <Label>Publier immédiatement</Label>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Annuler
                </Button>
                <Button onClick={handleSave} disabled={saveMutation.isPending}>
                  {saveMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Enregistrer
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
  );
}
