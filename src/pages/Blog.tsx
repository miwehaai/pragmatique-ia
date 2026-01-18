import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ChatBot from "@/components/ChatBot";
import SEO from "@/components/SEO";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, Clock, Search, Tag, User } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface BlogPost {
  id: string;
  titre: string;
  slug: string;
  extrait: string | null;
  image_url: string | null;
  auteur: string | null;
  categorie: string | null;
  tags: string[] | null;
  date_publication: string | null;
  temps_lecture_minutes: number | null;
}

export default function Blog() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const { data: posts, isLoading } = useQuery({
    queryKey: ["blog-posts-public"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("id, titre, slug, extrait, image_url, auteur, categorie, tags, date_publication, temps_lecture_minutes")
        .eq("publie", true)
        .order("date_publication", { ascending: false });
      
      if (error) throw error;
      return data as BlogPost[];
    },
  });

  const categories = posts
    ? [...new Set(posts.map(p => p.categorie).filter(Boolean))]
    : [];

  const filteredPosts = posts?.filter(post => {
    const matchesSearch = !searchQuery || 
      post.titre.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.extrait?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || post.categorie === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <>
      <SEO 
        title="Blog IA & Innovation | I-A Partners"
        description="Découvrez nos articles sur l'intelligence artificielle, l'automatisation et l'innovation pour les PME. Conseils pratiques et retours d'expérience."
      />
      <Header />
      
      <main className="min-h-screen bg-background pt-24">
        {/* Hero Section */}
        <section className="py-16 bg-gradient-to-br from-primary/5 via-background to-accent/5">
          <div className="container mx-auto px-4 text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              Notre <span className="text-primary">Blog</span>
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
              Actualités, conseils et retours d'expérience sur l'intelligence artificielle 
              et l'automatisation pour les PME.
            </p>
            
            {/* Search Bar */}
            <div className="max-w-md mx-auto relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="Rechercher un article..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </section>

        {/* Categories */}
        {categories.length > 0 && (
          <section className="py-6 border-b">
            <div className="container mx-auto px-4">
              <div className="flex flex-wrap gap-2 justify-center">
                <Badge
                  variant={selectedCategory === null ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => setSelectedCategory(null)}
                >
                  Tous
                </Badge>
                {categories.map((cat) => (
                  <Badge
                    key={cat}
                    variant={selectedCategory === cat ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => setSelectedCategory(cat as string)}
                  >
                    {cat}
                  </Badge>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Blog Posts Grid */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            {isLoading ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Card key={i} className="overflow-hidden">
                    <Skeleton className="h-48 w-full" />
                    <CardHeader>
                      <Skeleton className="h-6 w-3/4" />
                    </CardHeader>
                    <CardContent>
                      <Skeleton className="h-20 w-full" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : filteredPosts && filteredPosts.length > 0 ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filteredPosts.map((post) => (
                  <Link key={post.id} to={`/blog/${post.slug}`}>
                    <Card className="overflow-hidden h-full hover:shadow-lg transition-shadow group">
                      {post.image_url ? (
                        <div className="h-48 overflow-hidden">
                          <img
                            src={post.image_url}
                            alt={post.titre}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                      ) : (
                        <div className="h-48 bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                          <span className="text-4xl">📝</span>
                        </div>
                      )}
                      <CardHeader>
                        {post.categorie && (
                          <Badge variant="secondary" className="w-fit mb-2">
                            {post.categorie}
                          </Badge>
                        )}
                        <h2 className="text-xl font-semibold line-clamp-2 group-hover:text-primary transition-colors">
                          {post.titre}
                        </h2>
                      </CardHeader>
                      <CardContent>
                        {post.extrait && (
                          <p className="text-muted-foreground line-clamp-3">
                            {post.extrait}
                          </p>
                        )}
                      </CardContent>
                      <CardFooter className="text-sm text-muted-foreground flex items-center gap-4">
                        {post.date_publication && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            {format(new Date(post.date_publication), "d MMM yyyy", { locale: fr })}
                          </span>
                        )}
                        {post.temps_lecture_minutes && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {post.temps_lecture_minutes} min
                          </span>
                        )}
                      </CardFooter>
                    </Card>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-16">
                <p className="text-muted-foreground text-lg">
                  {searchQuery || selectedCategory
                    ? "Aucun article ne correspond à votre recherche."
                    : "Aucun article publié pour le moment. Revenez bientôt !"}
                </p>
              </div>
            )}
          </div>
        </section>
      </main>
      
      <Footer />
      <ChatBot />
    </>
  );
}
