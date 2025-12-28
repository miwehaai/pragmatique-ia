import { Brain, Cog, GraduationCap, Shield } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";

const services = [
  {
    icon: Brain,
    title: "Diagnostic Data & IA",
    description: "Analyse complète en 10 jours : audit de vos données, identification des cas d'usage les plus rentables et roadmap personnalisée.",
    features: ["Audit data", "Cas d'usage IA", "Roadmap stratégique"],
  },
  {
    icon: Cog,
    title: "Intégration IA sur mesure",
    description: "Déploiement d'agents intelligents, automatisation des processus, extraction de données et workflows optimisés.",
    features: ["Agents IA", "Automatisation", "Workflows"],
  },
  {
    icon: GraduationCap,
    title: "Formation & Accompagnement",
    description: "Formation des dirigeants et équipes à l'IA. Montée en compétences progressive et accompagnement terrain.",
    features: ["Formation dirigeants", "Ateliers pratiques", "Support continu"],
  },
  {
    icon: Shield,
    title: "Socle IA Souverain",
    description: "Mise en place d'infrastructures IA locales ou cloud France. Modèles locaux, données sécurisées et conformité RGPD.",
    features: ["Modèles locaux", "Cloud France", "Données sécurisées"],
  },
];

const ServicesSection = () => {
  const { ref: headerRef, isVisible: headerVisible } = useScrollAnimation();
  const { ref: cardsRef, isVisible: cardsVisible } = useScrollAnimation({ threshold: 0.05 });

  return (
    <section id="services" className="py-24 relative">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-secondary/20 to-background" />
      
      <div className="container mx-auto px-4 relative z-10">
        {/* Section Header */}
        <div 
          ref={headerRef}
          className={`text-center max-w-2xl mx-auto mb-16 transition-all duration-700 ${
            headerVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <h2 className="text-3xl md:text-5xl font-display font-bold mb-4">
            Nos <span className="text-gradient">Services</span>
          </h2>
          <p className="text-muted-foreground text-lg">
            Une approche pragmatique, orientée résultats et adaptée au terrain 
            pour transformer votre organisation.
          </p>
        </div>

        {/* Services Grid */}
        <div 
          ref={cardsRef}
          className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto"
        >
          {services.map((service, index) => (
            <Card 
              key={index} 
              className={`bg-card/50 border-border/50 hover:border-primary/30 transition-all duration-500 group hover:glow-sm ${
                cardsVisible 
                  ? "opacity-100 translate-y-0" 
                  : "opacity-0 translate-y-8"
              }`}
              style={{ transitionDelay: cardsVisible ? `${index * 100}ms` : "0ms" }}
            >
              <CardHeader>
                <div className="w-12 h-12 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                  <service.icon className="w-6 h-6 text-primary" />
                </div>
                <CardTitle className="font-display text-xl">{service.title}</CardTitle>
                <CardDescription className="text-muted-foreground">
                  {service.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {service.features.map((feature, idx) => (
                    <span 
                      key={idx}
                      className="px-3 py-1 text-sm bg-secondary/50 text-secondary-foreground rounded-full border border-border/50"
                    >
                      {feature}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ServicesSection;
