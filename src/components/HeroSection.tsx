import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight } from "lucide-react";

const HeroSection = () => {
  return (
    <section className="min-h-screen flex items-center justify-center pt-20 pb-16 relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-accent/10 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] border border-primary/5 rounded-full" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] border border-primary/5 rounded-full" />
      </div>

      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-4xl mx-auto text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-8">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">
              IA Souveraine pour les entreprises
            </span>
          </div>

          {/* Main Heading */}
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-display font-bold leading-tight mb-6">
            Transformez votre entreprise avec{" "}
            <span className="text-gradient">l'Intelligence Artificielle</span>
          </h1>

          {/* Subtitle */}
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            Nous accompagnons les PME, ETI et cabinets professionnels dans 
            l'intégration d'IA souveraine. Des résultats mesurables dès les 
            premières semaines.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a href="#contact">
              <Button size="lg" className="glow-sm text-lg px-8 py-6">
                Transformez votre entreprise
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </a>
            <a href="#services">
              <Button variant="outline" size="lg" className="text-lg px-8 py-6 border-border hover:bg-secondary">
                Découvrir nos services
              </Button>
            </a>
          </div>

          {/* Trust Indicators */}
          <div className="mt-16 pt-8 border-t border-border/50">
            <p className="text-sm text-muted-foreground mb-6">
              Ils nous font confiance
            </p>
            <div className="flex flex-wrap items-center justify-center gap-8 opacity-60">
              <span className="font-display font-medium text-lg">PME France</span>
              <span className="font-display font-medium text-lg">Cabinet XYZ</span>
              <span className="font-display font-medium text-lg">Groupe ETI</span>
              <span className="font-display font-medium text-lg">Studio Pro</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
