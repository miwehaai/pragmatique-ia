import { Suspense, lazy } from "react";
import { Brain, Cog, GraduationCap, Shield } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useLanguage } from "@/i18n/LanguageContext";
import { Card3D } from "@/components/three/Card3D";
import { use3DPerf } from "@/hooks/use3DPerf";

const AmbientScene = lazy(() => import("@/components/three/AmbientScene").then(m => ({ default: m.AmbientScene })));

const ServicesSection = () => {
  const { ref: headerRef, isVisible: headerVisible } = useScrollAnimation();
  const { ref: cardsRef, isVisible: cardsVisible } = useScrollAnimation({ threshold: 0.05 });
  const { t, tArray } = useLanguage();
  const { skip3D } = use3DPerf();

  const services = [
    { icon: Brain, titleKey: 'services.diagnostic.title', descriptionKey: 'services.diagnostic.description', featuresKey: 'services.diagnostic.features' },
    { icon: Cog, titleKey: 'services.integration.title', descriptionKey: 'services.integration.description', featuresKey: 'services.integration.features' },
    { icon: GraduationCap, titleKey: 'services.training.title', descriptionKey: 'services.training.description', featuresKey: 'services.training.features' },
    { icon: Shield, titleKey: 'services.sovereign.title', descriptionKey: 'services.sovereign.description', featuresKey: 'services.sovereign.features' },
  ];

  return (
    <section id="services" className="py-24 relative overflow-hidden">
      {/* Subtle tint overlay — keeps the global 3D background visible behind content */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-secondary/10 to-transparent pointer-events-none" />

      {/* 3D Ambient layer — skipped on mobile/reduced-motion */}
      {!skip3D && (
        <div className="absolute inset-0 opacity-30 pointer-events-none">
          <Suspense fallback={null}>
            <AmbientScene variant="octahedron" />
          </Suspense>
        </div>
      )}

      <div className="container mx-auto px-4 relative z-10">
        <div
          ref={headerRef}
          className={`text-center max-w-2xl mx-auto mb-16 transition-all duration-reveal ${
            headerVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-12"
          }`}
        >
          <h2 className="text-3xl md:text-5xl font-display font-bold mb-4">
            {t('services.title')} <span className="text-gradient">{t('services.titleHighlight')}</span>
          </h2>
          <p className="text-muted-foreground text-lg">{t('services.subtitle')}</p>
        </div>

        <div ref={cardsRef} className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto" style={{ perspective: "1500px" }}>
          {services.map((service, index) => {
            const features = tArray(service.featuresKey);
            return (
              <div
                key={index}
                className={`transition-all duration-reveal ${
                  cardsVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-16"
                }`}
                style={{ transitionDelay: cardsVisible ? `${index * 120}ms` : "0ms" }}
              >
                <Card3D>
                  <Card className="bg-card/60 backdrop-blur-md border-border/50 hover:border-primary/50 transition-all duration-reveal group hover:glow h-full overflow-hidden relative">
                    {/* Gradient hover overlay */}
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/0 to-primary/10 opacity-0 group-hover:opacity-100 transition-opacity duration-reveal pointer-events-none" />
                    <CardHeader className="relative">
                      <div
                        className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary/20 to-accent/10 border border-primary/30 flex items-center justify-center mb-4 group-hover:scale-110 group-hover:rotate-6 transition-all duration-reveal"
                        style={{ transformStyle: "preserve-3d", transform: "translateZ(40px)" }}
                      >
                        <service.icon className="w-7 h-7 text-primary" />
                      </div>
                      <CardTitle className="font-display text-xl" style={{ transform: "translateZ(30px)" }}>
                        {t(service.titleKey)}
                      </CardTitle>
                      <CardDescription className="text-muted-foreground" style={{ transform: "translateZ(20px)" }}>
                        {t(service.descriptionKey)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-2" style={{ transform: "translateZ(15px)" }}>
                        {features.map((feature, idx) => (
                          <span
                            key={idx}
                            className="px-3 py-1 text-sm bg-secondary/60 text-secondary-foreground rounded-full border border-border/50 group-hover:border-primary/30 transition-colors"
                          >
                            {feature}
                          </span>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </Card3D>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default ServicesSection;
