import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight } from "lucide-react";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useLanguage } from "@/i18n/LanguageContext";
import { useEffect, useMemo, useRef, useState } from "react";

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

// Effet "machine à écrire" : caractère par caractère, gauche → droite.
const TITLE_CHAR_MS = 38;             // ~26 caractères / seconde sur le titre
const SUBTITLE_CHAR_MS = 18;          // sous-titre plus rapide pour rester lisible
const TITLE_TO_SUBTITLE_GAP_MS = 350; // courte pause entre fin du titre et début du sous-titre
const HOLD_DURATION_MS = 45000;       // temps de lecture avant de passer au pitch suivant (~45s)
const EXIT_DURATION_MS = 700;         // durée du fade-out global

type Phase = "entering" | "holding" | "exiting";

const HeroSection = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 });
  const { t } = useLanguage();
  const [pitchIndex, setPitchIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("entering");
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);
  const tabsRef = useRef<Array<HTMLButtonElement | null>>([]);

  const currentPitch = PITCHES[pitchIndex];

  // Texte plein du titre, avec marqueur de début / fin de la portion "highlight"
  // pour pouvoir l'afficher en gradient pendant la frappe.
  const titleFull = currentPitch.prefix + currentPitch.highlight + (currentPitch.suffix ?? "");
  const highlightStart = currentPitch.prefix.length;
  const highlightEnd = highlightStart + currentPitch.highlight.length;
  const subtitleFull = currentPitch.subtitle;

  // Durées totales de la frappe (caractère par caractère)
  const titleRevealDuration = titleFull.length * TITLE_CHAR_MS;
  const subtitleRevealDuration = subtitleFull.length * SUBTITLE_CHAR_MS;
  const fullRevealDuration =
    titleRevealDuration + TITLE_TO_SUBTITLE_GAP_MS + subtitleRevealDuration;

  // Index courant des caractères tapés (titre / sous-titre)
  const [titleChars, setTitleChars] = useState(0);
  const [subtitleChars, setSubtitleChars] = useState(0);
  const typingRef = useRef<number | undefined>(undefined);

  // Cible explicite pour les sauts manuels (clic sur un point).
  // Quand renseignée, la fin du "exiting" saute à cet index au lieu d'incrémenter.
  const targetIndexRef = useRef<number | null>(null);

  // Effet machine à écrire — tape le titre puis le sous-titre, lettre par lettre.
  useEffect(() => {
    if (phase !== "entering") return;

    setTitleChars(0);
    setSubtitleChars(0);

    let cancelled = false;
    let typedTitle = 0;
    let typedSub = 0;

    const typeTitle = () => {
      if (cancelled) return;
      typedTitle += 1;
      setTitleChars(typedTitle);
      if (typedTitle < titleFull.length) {
        typingRef.current = window.setTimeout(typeTitle, TITLE_CHAR_MS);
      } else {
        typingRef.current = window.setTimeout(typeSubtitle, TITLE_TO_SUBTITLE_GAP_MS);
      }
    };

    const typeSubtitle = () => {
      if (cancelled) return;
      typedSub += 1;
      setSubtitleChars(typedSub);
      if (typedSub < subtitleFull.length) {
        typingRef.current = window.setTimeout(typeSubtitle, SUBTITLE_CHAR_MS);
      }
    };

    typingRef.current = window.setTimeout(typeTitle, TITLE_CHAR_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(typingRef.current);
    };
  }, [phase, titleFull, subtitleFull]);

  // State machine: entering → holding → exiting → (next pitch)
  useEffect(() => {
    window.clearTimeout(timerRef.current);

    // Pause de l'auto-rotation lorsque le focus / hover est sur le carrousel,
    // pour respecter WCAG 2.2.2 (Pause, Stop, Hide) et la navigation clavier / lecteurs d'écran.
    if (paused && phase === "holding") {
      return () => window.clearTimeout(timerRef.current);
    }

    if (phase === "entering") {
      timerRef.current = window.setTimeout(() => setPhase("holding"), fullRevealDuration);
    } else if (phase === "holding") {
      timerRef.current = window.setTimeout(() => setPhase("exiting"), HOLD_DURATION_MS);
    } else if (phase === "exiting") {
      timerRef.current = window.setTimeout(() => {
        setPitchIndex((i) => {
          if (targetIndexRef.current !== null) {
            const next = targetIndexRef.current;
            targetIndexRef.current = null;
            return next;
          }
          return (i + 1) % PITCHES.length;
        });
        setPhase("entering");
      }, EXIT_DURATION_MS);
    }

    return () => window.clearTimeout(timerRef.current);
  }, [phase, fullRevealDuration, paused]);

  const jumpToPitch = (i: number, focusTab = false) => {
    if (i === pitchIndex) {
      if (focusTab) tabsRef.current[i]?.focus();
      return;
    }
    targetIndexRef.current = i;
    if (focusTab) {
      requestAnimationFrame(() => tabsRef.current[i]?.focus());
    }
    if (phase === "exiting") return; // déjà en sortie, l'effect prendra la cible
    window.clearTimeout(timerRef.current);
    setPhase("exiting");
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = PITCHES.length - 1;
    let next: number | null = null;
    switch (e.key) {
      case "ArrowRight":
      case "ArrowDown":
        next = i === last ? 0 : i + 1;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        next = i === 0 ? last : i - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
    }
    if (next !== null) {
      e.preventDefault();
      jumpToPitch(next, true);
    }
  };

  // Rendu du titre en frappe progressive — la portion "highlight" passe en gradient.
  const renderTitle = () => {
    const visible = phase === "exiting" ? titleFull : titleFull.slice(0, titleChars);
    const before = visible.slice(0, Math.min(visible.length, highlightStart));
    const inside = visible.slice(
      Math.min(visible.length, highlightStart),
      Math.min(visible.length, highlightEnd),
    );
    const after = visible.slice(Math.min(visible.length, highlightEnd));
    const showCaret = phase !== "exiting" && titleChars < titleFull.length;
    return (
      <>
        {before}
        {inside && <span className="text-gradient">{inside}</span>}
        {after}
        {showCaret && (
          <span
            aria-hidden="true"
            className="inline-block w-[0.08em] h-[0.95em] align-[-0.12em] ml-[0.05em] bg-primary animate-pulse"
          />
        )}
      </>
    );
  };

  const renderSubtitle = () => {
    const visible = phase === "exiting" ? subtitleFull : subtitleFull.slice(0, subtitleChars);
    const showCaret =
      phase !== "exiting" &&
      titleChars >= titleFull.length &&
      subtitleChars < subtitleFull.length;
    return (
      <>
        {visible}
        {showCaret && (
          <span
            aria-hidden="true"
            className="inline-block w-[0.06em] h-[0.95em] align-[-0.12em] ml-[0.05em] bg-primary/70 animate-pulse"
          />
        )}
      </>
    );
  };

  return (
    <section className="min-h-screen flex items-center justify-center pt-24 sm:pt-20 pb-20 sm:pb-16 relative overflow-hidden">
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

          {/* Carrousel — effet machine à écrire.
              Pause au survol/focus pour respecter WCAG 2.2.2 et la navigation clavier. */}
          <div
            className={`transition-all duration-reveal delay-100 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setPaused(false);
            }}
          >
            {/* Région live cachée — annonce uniquement le pitch actif (texte stable) aux lecteurs d'écran */}
            <div className="sr-only" aria-live="polite" aria-atomic="true">
              {`Accroche ${pitchIndex + 1} sur ${PITCHES.length}. ${currentPitch.prefix}${currentPitch.highlight}${currentPitch.suffix ?? ""}. ${currentPitch.subtitle}`}
            </div>

            <div
              className={`transition-opacity ${
                phase === "exiting" ? "opacity-0" : "opacity-100"
              }`}
              style={{ transitionDuration: `${EXIT_DURATION_MS}ms` }}
            >
              <h1
                className="text-[2.125rem] xs:text-[2.375rem] sm:text-5xl md:text-6xl lg:text-7xl font-display font-bold tracking-tight leading-[1.1] sm:leading-[1.05] mb-5 sm:mb-8 [text-wrap:balance] text-foreground min-h-[4.4em] sm:min-h-[3.6em]"
                style={{ letterSpacing: "-0.02em" }}
                aria-hidden="true"
              >
                {renderTitle()}
              </h1>

              <p
                className="text-base sm:text-lg md:text-xl text-foreground/80 dark:text-muted-foreground/90 max-w-2xl mx-auto mb-6 sm:mb-10 leading-[1.6] sm:leading-[1.7] tracking-[0.005em] [text-wrap:pretty] min-h-[7.5em] sm:min-h-[5em]"
                aria-hidden="true"
              >
                {renderSubtitle()}
              </p>
            </div>
          </div>

          {/* Indicateurs du carrousel — pattern ARIA "tabs" pour la nav clavier */}
          <div
            role="tablist"
            aria-label="Sélection de l'accroche affichée"
            className="flex items-center justify-center gap-1 mb-8 pointer-events-auto"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setPaused(false);
            }}
          >
            {PITCHES.map((_, i) => {
              const active = i === pitchIndex;
              return (
                <button
                  key={i}
                  ref={(el) => (tabsRef.current[i] = el)}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  aria-label={`Afficher l'accroche ${i + 1} sur ${PITCHES.length}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => jumpToPitch(i)}
                  onKeyDown={(e) => handleTabKeyDown(e, i)}
                  className="group inline-flex items-center justify-center h-11 w-7 sm:h-9 sm:w-6 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      active
                        ? "w-8 bg-primary shadow-[0_0_8px_hsl(var(--primary))]"
                        : "w-2 bg-primary/40 group-hover:bg-primary/70"
                    }`}
                  />
                </button>
              );
            })}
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
