import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight } from "lucide-react";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useLanguage } from "@/i18n/LanguageContext";
import { useEffect, useState } from "react";

type HeroPitch = {
  title: React.ReactNode;
  subtitle: string;
};

const HeroSection = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 });
  const { t } = useLanguage();
  const [pitchIndex, setPitchIndex] = useState(0);

  const PITCHES: HeroPitch[] = [
    {
      title: (
        <>
          L'IA qui agit{" "}
          <span className="text-gradient inline-block">aux côtés de chaque collaborateur</span>
        </>
      ),
      subtitle:
        "Une équipe IA sur mesure, dédiée à votre société et au service de chaque collaborateur. Elle ne se contente pas d'informer ou de suggérer — elle exécute, livre et rend compte. Vos équipes se concentrent sur ce qui compte : créer, décider, échanger.",
    },
    {
      title: (
        <>
          Votre équipe IA souveraine,{" "}
          <span className="text-gradient inline-block">pensée pour votre métier</span>
        </>
      ),
      subtitle:
        "Des agents conçus avec vous, formés à vos process et hébergés en France. Ils s'intègrent à vos outils, respectent vos règles et travaillent comme un véritable membre de l'équipe — sans jamais exposer vos données.",
    },
    {
      title: (
        <>
          Plus d'idées en l'air,{" "}
          <span className="text-gradient inline-block">des livrables qui tombent</span>
        </>
      ),
      subtitle:
        "Là où les chatbots discutent, nos agents agissent. Ils prennent en charge l'opérationnel répétitif, produisent des livrables concrets et vous rendent compte chaque jour. Vos collaborateurs récupèrent du temps pour créer et décider.",
    },
    {
      title: (
        <>
          De l'audit au déploiement,{" "}
          <span className="text-gradient inline-block">un impact mesurable en quelques semaines</span>
        </>
      ),
      subtitle:
        "Cabinet de conseil IA pour PME et ETI, partenaire France Num et BPI France, nous diagnostiquons vos cas d'usage, déployons vos agents et formons vos équipes. Pas de promesses floues : des KPI suivis et un retour sur investissement démontré.",
    },
    {
      title: (
        <>
          L'intelligence artificielle{" "}
          <span className="text-gradient inline-block">au service des humains, pas l'inverse</span>
        </>
      ),
      subtitle:
        "Nous croyons à une IA qui libère du temps plutôt qu'elle ne remplace. Vos agents prennent en charge les tâches invisibles, les rapports, les relances et les recherches — pour que vos équipes redeviennent disponibles pour ce qui a vraiment de la valeur.",
    },
  ];


  useEffect(() => {
    const id = window.setInterval(() => {
      setPitchIndex((i) => (i + 1) % PITCHES.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [PITCHES.length]);

  return (
    <section className="min-h-screen flex items-center justify-center pt-20 pb-16 relative overflow-hidden">
      {/* The Jarvis 3D scene now lives in the global PublicBackground (fixed, persists on scroll). */}
      {/* Local readability vignette only — no extra 3D layer here. */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_45%,_hsl(var(--background)/0.35)_90%)] dark:bg-[radial-gradient(ellipse_at_center,_transparent_30%,_hsl(var(--background)/0.6)_85%)]" />
      </div>

      <div ref={ref} className="container mx-auto px-4 relative z-10 pointer-events-none">
        <div className="max-w-4xl mx-auto text-center">
          {/* Badge */}
          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 dark:bg-primary/10 border border-primary/25 dark:border-primary/30 backdrop-blur-md mb-8 shadow-sm dark:shadow-none transition-all duration-reveal pointer-events-auto ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
            }`}
          >
            <Sparkles className="w-4 h-4 text-primary animate-pulse" />
            <span className="text-sm font-semibold text-primary">{t('hero.badge')}</span>
          </div>

          {/* Carrousel d'accroches : titre + sous-titre */}
          <div
            key={pitchIndex}
            className={`transition-all duration-reveal delay-100 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
            aria-live="polite"
          >
            <h1
              className="text-[2.5rem] sm:text-5xl md:text-6xl lg:text-7xl font-display font-bold tracking-tight leading-[1.05] mb-8 animate-fade-in [text-wrap:balance] text-foreground"
              style={{ letterSpacing: "-0.02em" }}
            >
              {PITCHES[pitchIndex].title}
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-foreground/75 dark:text-muted-foreground/90 max-w-2xl mx-auto mb-10 leading-[1.7] tracking-[0.005em] animate-fade-in [text-wrap:pretty]">
              {PITCHES[pitchIndex].subtitle}
            </p>
          </div>

          {/* Indicateurs du carrousel */}
          <div className="flex items-center justify-center gap-2 mb-8 pointer-events-auto">
            {PITCHES.map((_, i) => (
              <button
                key={i}
                onClick={() => setPitchIndex(i)}
                aria-label={`Accroche ${i + 1}`}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === pitchIndex
                    ? "w-8 bg-primary shadow-[0_0_8px_hsl(var(--primary))]"
                    : "w-1.5 bg-primary/30 hover:bg-primary/60"
                }`}
              />
            ))}
          </div>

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
              <Button variant="outline" size="lg" className="w-full sm:w-auto text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 border-primary/40 dark:border-primary/30 backdrop-blur-md bg-card/80 dark:bg-background/30 hover:bg-primary/5 dark:hover:bg-primary/10 hover:border-primary/60 hover:scale-105 transition-all">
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
