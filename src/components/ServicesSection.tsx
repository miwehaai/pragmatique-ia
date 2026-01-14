import { Brain, Cog, GraduationCap, Shield } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useLanguage } from "@/i18n/LanguageContext";

const ServicesSection = () => {
  const { ref: headerRef, isVisible: headerVisible } = useScrollAnimation();
  const { ref: cardsRef, isVisible: cardsVisible } = useScrollAnimation({ threshold: 0.05 });
  const { t, tArray } = useLanguage();

  const services = [
    {
      icon: Brain,
      titleKey: 'services.diagnostic.title',
      descriptionKey: 'services.diagnostic.description',
      featuresKey: 'services.diagnostic.features',
    },
    {
      icon: Cog,
      titleKey: 'services.integration.title',
      descriptionKey: 'services.integration.description',
      featuresKey: 'services.integration.features',
    },
    {
      icon: GraduationCap,
      titleKey: 'services.training.title',
      descriptionKey: 'services.training.description',
      featuresKey: 'services.training.features',
    },
    {
      icon: Shield,
      titleKey: 'services.sovereign.title',
      descriptionKey: 'services.sovereign.description',
      featuresKey: 'services.sovereign.features',
    },
  ];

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
            {t('services.title')} <span className="text-gradient">{t('services.titleHighlight')}</span>
          </h2>
          <p className="text-muted-foreground text-lg">
            {t('services.subtitle')}
          </p>
        </div>

        {/* Services Grid */}
        <div 
          ref={cardsRef}
          className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto"
        >
          {services.map((service, index) => {
            const features = tArray(service.featuresKey);
            return (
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
                  <CardTitle className="font-display text-xl">{t(service.titleKey)}</CardTitle>
                  <CardDescription className="text-muted-foreground">
                    {t(service.descriptionKey)}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {features.map((feature, idx) => (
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
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default ServicesSection;
