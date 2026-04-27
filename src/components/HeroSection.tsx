import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight } from "lucide-react";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useLanguage } from "@/i18n/LanguageContext";
import { useEffect, useState } from "react";

const HERO_TAGLINES = [
  "Votre équipe IA sur mesure, souveraine et orientée résultat",
  "L'IA qui exécute, livre et rend compte — pas qui suggère",
  "Des agents IA dédiés à chaque collaborateur de votre société",
  "Souveraineté, sécurité et impact mesurable dès la première semaine",
  "Cabinet de conseil IA pour PME & ETI — France Num & BPI",
  "Automatisez l'opérationnel, libérez la création et la décision",
];

const HeroSection = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 });
  const { t } = useLanguage();
  const [taglineIndex, setTaglineIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTaglineIndex((i) => (i + 1) % HERO_TAGLINES.length);
    }, 4000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section className="min-h-screen flex items-center justify-center pt-20 pb-16 relative overflow-hidden">
      {/* The Jarvis 3D scene now lives in the global PublicBackground (fixed, persists on scroll). */}
      {/* Local readability vignette only — no extra 3D layer here. */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_30%,_hsl(var(--background)/0.6)_85%)]" />
      </div>

      <div ref={ref} className="container mx-auto px-4 relative z-10 pointer-events-none">
        <div className="max-w-4xl mx-auto text-center">
          {/* Badge — carrousel d'accroches */}
          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/30 backdrop-blur-md mb-8 transition-all duration-reveal pointer-events-auto overflow-hidden max-w-[92vw] ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
            }`}
            aria-live="polite"
          >
            <Sparkles className="w-4 h-4 text-primary animate-pulse shrink-0" />
            <div className="relative h-5 flex-1 min-w-0">
              {HERO_TAGLINES.map((line, i) => (
                <span
                  key={i}
                  className={`absolute inset-0 flex items-center justify-center whitespace-nowrap text-sm font-medium text-primary transition-all duration-700 ease-out ${
                    i === taglineIndex
                      ? "opacity-100 translate-y-0"
                      : "opacity-0 translate-y-3 pointer-events-none"
                  }`}
                >
                  {line}
                </span>
              ))}
            </div>
          </div>

          {/* Main Heading */}
          <h1
            className={`text-4xl md:text-6xl lg:text-7xl font-display font-bold leading-tight mb-6 transition-all duration-reveal delay-100 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
            style={{ textShadow: "0 0 40px hsl(var(--primary) / 0.3)" }}
          >
            {t('hero.title')}{" "}
            <span className="text-gradient inline-block">
              {t('hero.titleHighlight')}
            </span>
          </h1>

          {/* Subtitle */}
          <p
            className={`text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed transition-all duration-reveal delay-200 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
          >
            {t('hero.subtitle')}
          </p>

          {/* CTA Buttons */}
          <div
            className={`flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 transition-all duration-reveal delay-300 pointer-events-auto ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
          >
            <a href="#contact" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto glow-sm text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 hover:scale-105 transition-transform">
                {t('hero.cta')}
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </a>
            <a href="#services" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 border-primary/30 backdrop-blur-md bg-background/30 hover:bg-primary/10 hover:scale-105 transition-all">
                {t('hero.ctaSecondary')}
              </Button>
            </a>
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 animate-bounce pointer-events-none">
        <div className="w-6 h-10 rounded-full border-2 border-primary/40 flex justify-center pt-2">
          <div className="w-1 h-2 rounded-full bg-primary" />
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
