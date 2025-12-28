import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { Home } from "lucide-react";
import SEO from "@/components/SEO";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <SEO
        title="Page non trouvée - Erreur 404"
        description="La page que vous recherchez n'existe pas ou a été déplacée. Retournez à l'accueil d'ia-partners pour découvrir nos services de conseil en IA."
        noindex={true}
      />
      <div className="text-center px-4">
        <h1 className="mb-4 text-6xl font-display font-bold text-primary">404</h1>
        <p className="mb-2 text-2xl font-semibold text-foreground">Page non trouvée</p>
        <p className="mb-8 text-muted-foreground max-w-md mx-auto">
          La page que vous recherchez n'existe pas ou a été déplacée.
        </p>
        <Link 
          to="/" 
          className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-lg font-medium hover:bg-primary/90 transition-colors"
        >
          <Home className="w-4 h-4" aria-hidden="true" />
          Retour à l'accueil
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
