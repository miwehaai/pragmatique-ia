import { Check, Clock, Target, TrendingUp } from "lucide-react";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";

const promises = [
  {
    icon: Clock,
    title: "Résultats rapides",
    description: "Des gains mesurables dès les premières semaines de déploiement.",
  },
  {
    icon: Target,
    title: "Solutions concrètes",
    description: "IA utile et adaptée aux besoins réels de votre entreprise.",
  },
  {
    icon: TrendingUp,
    title: "Productivité accrue",
    description: "Réduction des tâches manuelles et gain de temps significatif.",
  },
];

const PromiseSection = () => {
  const { ref: leftRef, isVisible: leftVisible } = useScrollAnimation();
  const { ref: rightRef, isVisible: rightVisible } = useScrollAnimation();

  return (
    <section id="promesse" className="py-24 relative">
      <div className="container mx-auto px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left Content */}
            <div
              ref={leftRef}
              className={`transition-all duration-700 ${
                leftVisible ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-8"
              }`}
            >
              <h2 className="text-3xl md:text-5xl font-display font-bold mb-6">
                Notre <span className="text-gradient">Promesse</span>
              </h2>
              <p className="text-lg text-muted-foreground mb-8 leading-relaxed">
                Une IA utile, concrète et adaptée aux besoins réels des entreprises. 
                Nous combinons expertise métier, IA souveraine et stratégies 
                opérationnelles pour transformer les organisations.
              </p>

              {/* Checklist */}
              <div className="space-y-4">
              {[
                  "Approche pragmatique et orientée terrain",
                  "IA déployée en local pour la sécurité et la confidentialité des données",
                  "Une IA sur mesure adaptée à votre organisation",
                  "Accompagnement personnalisé à chaque étape",
                  "ROI mesurable et transparent",
                ].map((item, index) => (
                  <div 
                    key={index} 
                    className={`flex items-center gap-3 transition-all duration-500 ${
                      leftVisible ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4"
                    }`}
                    style={{ transitionDelay: leftVisible ? `${300 + index * 100}ms` : "0ms" }}
                  >
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                      <Check className="w-4 h-4 text-primary" />
                    </div>
                    <span className="text-foreground">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Cards */}
            <div 
              ref={rightRef}
              className="space-y-6"
            >
              {promises.map((promise, index) => (
                <div
                  key={index}
                  className={`flex items-start gap-4 p-6 rounded-xl bg-card/50 border border-border/50 hover:border-primary/30 transition-all duration-500 group ${
                    rightVisible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-8"
                  }`}
                  style={{ transitionDelay: rightVisible ? `${index * 150}ms` : "0ms" }}
                >
                  <div className="w-12 h-12 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/20 transition-colors">
                    <promise.icon className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-lg mb-1">
                      {promise.title}
                    </h3>
                    <p className="text-muted-foreground">
                      {promise.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PromiseSection;
