import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight } from "lucide-react";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useLanguage } from "@/i18n/LanguageContext";
import { useEffect, useRef, useState } from "react";

type HeroPitch = {
  prefix: string;
  highlight: string;
  suffix?: string;
  subtitle: string;
};

const PITCHES: HeroPitch[] = [
  {
    prefix: "L'IA qui agit ",
    highlight: "aux côtés de chaque collaborateur",
    subtitle:
      "Une équipe IA sur mesure, dédiée à votre société et au service de chaque collaborateur. Elle ne se contente pas d'informer ou de suggérer — elle exécute, livre et rend compte. Vos équipes se concentrent sur ce qui compte : créer, décider, échanger.",
  },
  {
    prefix: "Votre équipe IA souveraine, ",
    highlight: "pensée pour votre métier",
    subtitle:
      "Des agents conçus avec vous, formés à vos process et hébergés en France. Ils s'intègrent à vos outils, respectent vos règles et travaillent comme un véritable membre de l'équipe — sans jamais exposer vos données.",
  },
  {
    prefix: "Plus d'idées en l'air, ",
    highlight: "des livrables qui tombent",
    subtitle:
      "Là où les chatbots discutent, nos agents agissent. Ils prennent en charge l'opérationnel répétitif, produisent des livrables concrets et vous rendent compte chaque jour. Vos collaborateurs récupèrent du temps pour créer et décider.",
  },
  {
    prefix: "De l'audit au déploiement, ",
    highlight: "un impact mesurable en quelques semaines",
    subtitle:
      "Cabinet de conseil IA pour PME et ETI, partenaire France Num et BPI France, nous diagnostiquons vos cas d'usage, déployons vos agents et formons vos équipes. Pas de promesses floues : des KPI suivis et un retour sur investissement démontré.",
  },
  {
    prefix: "L'intelligence artificielle ",
    highlight: "au service des humains, pas l'inverse",
    subtitle:
      "Nous croyons à une IA qui libère du temps plutôt qu'elle ne remplace. Vos agents prennent en charge les tâches invisibles, les rapports, les relances et les recherches — pour que vos équipes redeviennent disponibles pour ce qui a vraiment de la valeur.",
  },
];

// Typewriter timings (ms)
const TYPE_SPEED_MS = 28;
const SUBTITLE_SPEED_MS = 12;
const HOLD_AFTER_TYPED_MS = 4500;
const ERASE_SPEED_MS = 14;
const PAUSE_BEFORE_NEXT_MS = 350;

type Phase = "typing-title" | "typing-subtitle" | "holding" | "erasing";

const HeroSection = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 });
  const { t } = useLanguage();
  const [pitchIndex, setPitchIndex] = useState(0);
  const [titleTyped, setTitleTyped] = useState("");
  const [subtitleTyped, setSubtitleTyped] = useState("");
  const [phase, setPhase] = useState<Phase>("typing-title");
  const timerRef = useRef<number | undefined>(undefined);

  const currentPitch = PITCHES[pitchIndex];
  const fullTitle = currentPitch.prefix + currentPitch.highlight + (currentPitch.suffix ?? "");
  const fullSubtitle = currentPitch.subtitle;

  useEffect(() => {
    window.clearTimeout(timerRef.current);

    if (phase === "typing-title") {
      if (titleTyped.length < fullTitle.length) {
        timerRef.current = window.setTimeout(() => {
          setTitleTyped(fullTitle.slice(0, titleTyped.length + 1));
        }, TYPE_SPEED_MS);
      } else {
        setPhase("typing-subtitle");
      }
    } else if (phase === "typing-subtitle") {
      if (subtitleTyped.length < fullSubtitle.length) {
        timerRef.current = window.setTimeout(() => {
          setSubtitleTyped(fullSubtitle.slice(0, subtitleTyped.length + 1));
        }, SUBTITLE_SPEED_MS);
      } else {
        setPhase("holding");
      }
    } else if (phase === "holding") {
      timerRef.current = window.setTimeout(() => setPhase("erasing"), HOLD_AFTER_TYPED_MS);
    } else if (phase === "erasing") {
      if (subtitleTyped.length > 0) {
        timerRef.current = window.setTimeout(() => {
          setSubtitleTyped(subtitleTyped.slice(0, Math.max(0, subtitleTyped.length - 3)));
        }, ERASE_SPEED_MS);
      } else if (titleTyped.length > 0) {
        timerRef.current = window.setTimeout(() => {
          setTitleTyped(titleTyped.slice(0, Math.max(0, titleTyped.length - 2)));
        }, ERASE_SPEED_MS);
      } else {
        timerRef.current = window.setTimeout(() => {
          setPitchIndex((i) => (i + 1) % PITCHES.length);
          setPhase("typing-title");
        }, PAUSE_BEFORE_NEXT_MS);
      }
    }

    return () => window.clearTimeout(timerRef.current);
  }, [phase, titleTyped, subtitleTyped, fullTitle, fullSubtitle]);

  const jumpToPitch = (i: number) => {
    if (i === pitchIndex) return;
    window.clearTimeout(timerRef.current);
    setPitchIndex(i);
    setTitleTyped("");
    setSubtitleTyped("");
    setPhase("typing-title");
  };

  const renderTypedTitle = () => {
    const prefixLen = currentPitch.prefix.length;
    const highlightLen = currentPitch.highlight.length;
    const typed = titleTyped;
    const typedPrefix = typed.slice(0, Math.min(prefixLen, typed.length));
    const typedHighlight =
      typed.length > prefixLen
        ? typed.slice(prefixLen, Math.min(prefixLen + highlightLen, typed.length))
        : "";
    const typedSuffix = typed.length > prefixLen + highlightLen ? typed.slice(prefixLen + highlightLen) : "";
    return (
      <>
        {typedPrefix}
        {typedHighlight && <span className="text-gradient inline-block">{typedHighlight}</span>}
        {typedSuffix}
      </>
    );
  };

  const showTitleCaret = phase === "typing-title" || (phase === "erasing" && subtitleTyped.length === 0);
  const showSubtitleCaret = phase === "typing-subtitle" || (phase === "erasing" && subtitleTyped.length > 0);

  return (
    <section className="min-h-screen flex items-center justify-center pt-20 pb-16 relative overflow-hidden">
      {/* Dual-layer readability mask — preserves Jarvis visibility while lifting text contrast. */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Layer 1 — Outer vignette: darkens edges only, leaves Jarvis core untouched */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_70%_at_center,_transparent_60%,_hsl(var(--background)/0.45)_100%)] dark:bg-[radial-gradient(ellipse_70%_65%_at_center,_transparent_45%,_hsl(var(--background)/0.7)_100%)]" />
        {/* Layer 2 — Text-band halo: soft horizontal glow behind copy, transparent above/below */}
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[55%] bg-[radial-gradient(ellipse_55%_100%_at_center,_hsl(var(--background)/0.32)_0%,_hsl(var(--background)/0.12)_55%,_transparent_85%)] dark:bg-[radial-gradient(ellipse_55%_100%_at_center,_hsl(var(--background)/0.45)_0%,_hsl(var(--background)/0.2)_55%,_transparent_85%)]" />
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
            <span className="text-sm font-semibold text-primary">{t("hero.badge")}</span>
          </div>

          {/* Carrousel — effet machine à écrire */}
          <div
            className={`transition-all duration-reveal delay-100 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
            aria-live="polite"
          >
            <h1
              className="text-[2.5rem] sm:text-5xl md:text-6xl lg:text-7xl font-display font-bold tracking-tight leading-[1.05] mb-8 [text-wrap:balance] text-foreground min-h-[3.6em]"
              style={{ letterSpacing: "-0.02em" }}
            >
              {renderTypedTitle()}
              {showTitleCaret && (
                <span className="inline-block w-[0.08em] h-[0.95em] align-[-0.1em] ml-1 bg-primary animate-blink-caret rounded-sm" />
              )}
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-foreground/75 dark:text-muted-foreground/90 max-w-2xl mx-auto mb-10 leading-[1.7] tracking-[0.005em] [text-wrap:pretty] min-h-[5em]">
              {subtitleTyped}
              {showSubtitleCaret && (
                <span className="inline-block w-[0.08em] h-[1em] align-[-0.15em] ml-0.5 bg-primary/70 animate-blink-caret rounded-sm" />
              )}
            </p>
          </div>

          {/* Indicateurs du carrousel */}
          <div className="flex items-center justify-center gap-2 mb-8 pointer-events-auto">
            {PITCHES.map((_, i) => (
              <button
                key={i}
                onClick={() => jumpToPitch(i)}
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
                {t("hero.cta")}
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </a>
            <a href="#services" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 border-primary/40 dark:border-primary/30 backdrop-blur-md bg-card/80 dark:bg-background/30 hover:bg-primary/5 dark:hover:bg-primary/10 hover:border-primary/60 hover:scale-105 transition-all">
                {t("hero.ctaSecondary")}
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
