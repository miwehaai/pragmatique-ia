import { Suspense, lazy } from "react";
import { Heart, Clock, Sparkles, Quote } from "lucide-react";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useLanguage } from "@/i18n/LanguageContext";
import { use3DPerf } from "@/hooks/use3DPerf";

const AmbientScene = lazy(() => import("@/components/three/AmbientScene").then(m => ({ default: m.AmbientScene })));

const StorySection = () => {
  const { ref: introRef, isVisible: introVisible } = useScrollAnimation({ threshold: 0.15 });
  const { ref: chaptersRef, isVisible: chaptersVisible } = useScrollAnimation({ threshold: 0.1 });
  const { ref: quoteRef, isVisible: quoteVisible } = useScrollAnimation({ threshold: 0.2 });
  const { t, tArray } = useLanguage();
  const { skip3D } = use3DPerf();

  const chapters = [
    {
      icon: Sparkles,
      titleKey: "story.chapter1.title",
      bodyKey: "story.chapter1.body",
      accent: "from-primary/30 to-primary/5",
    },
    {
      icon: Heart,
      titleKey: "story.chapter2.title",
      bodyKey: "story.chapter2.body",
      accent: "from-accent/30 to-accent/5",
    },
    {
      icon: Clock,
      titleKey: "story.chapter3.title",
      bodyKey: "story.chapter3.body",
      accent: "from-primary/30 to-accent/10",
    },
  ];

  const beliefs = tArray("story.beliefs");

  return (
    <section id="story" className="py-28 relative overflow-hidden">
      {/* Soft ambient layer */}
      {!skip3D && (
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <Suspense fallback={null}>
            <AmbientScene variant="icosahedron" />
          </Suspense>
        </div>
      )}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_hsl(var(--primary)/0.08),_transparent_60%)] pointer-events-none" />

      <div className="container mx-auto px-4 relative z-10">
        {/* Intro */}
        <div
          ref={introRef}
          className={`max-w-3xl mx-auto text-center mb-20 transition-all duration-reveal ${
            introVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/30 backdrop-blur-md mb-6">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">{t("story.badge")}</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-display font-bold mb-6 leading-tight">
            {t("story.title")} <span className="text-gradient">{t("story.titleHighlight")}</span>
          </h2>
          <p className="text-lg md:text-xl text-muted-foreground leading-relaxed">
            {t("story.intro")}
          </p>
        </div>

        {/* 3 chapters */}
        <div ref={chaptersRef} className="grid md:grid-cols-3 gap-6 max-w-6xl mx-auto mb-20">
          {chapters.map((chapter, index) => (
            <div
              key={index}
              className={`relative group transition-all duration-reveal ${
                chaptersVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-12"
              }`}
              style={{ transitionDelay: chaptersVisible ? `${index * 150}ms` : "0ms" }}
            >
              <div className="h-full p-8 rounded-2xl bg-card/50 backdrop-blur-md border border-border/50 hover:border-primary/40 transition-all duration-reveal hover:glow-sm hover:-translate-y-1">
                <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${chapter.accent} border border-primary/30 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                  <chapter.icon className="w-7 h-7 text-primary" />
                </div>
                <div className="text-xs uppercase tracking-widest text-primary/70 font-medium mb-3">
                  {t("story.chapterLabel")} {String(index + 1).padStart(2, "0")}
                </div>
                <h3 className="font-display font-semibold text-2xl mb-4 leading-snug">
                  {t(chapter.titleKey)}
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  {t(chapter.bodyKey)}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Beliefs / quote block */}
        <div
          ref={quoteRef}
          className={`max-w-4xl mx-auto transition-all duration-reveal ${
            quoteVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-12"
          }`}
        >
          <div className="relative p-8 md:p-12 rounded-3xl bg-gradient-to-br from-primary/10 via-card/40 to-accent/10 backdrop-blur-md border border-primary/20">
            <Quote className="absolute top-6 left-6 w-10 h-10 text-primary/30" />
            <div className="pl-12 md:pl-16">
              <p className="text-xl md:text-2xl font-display leading-relaxed mb-8 text-foreground/90 italic">
                « {t("story.quote")} »
              </p>
              <div className="grid sm:grid-cols-3 gap-4 pt-6 border-t border-border/40">
                {beliefs.map((belief, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0 animate-pulse" style={{ animationDelay: `${index * 300}ms` }} />
                    <span className="text-sm text-muted-foreground leading-relaxed">{belief}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default StorySection;
