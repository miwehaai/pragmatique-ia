import { Suspense, lazy } from "react";
import { Button } from "@/components/ui/button";
import { Mail, ArrowRight, Rocket } from "lucide-react";
import ContactForm from "./ContactForm";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useLanguage } from "@/i18n/LanguageContext";
import { Card3D } from "@/components/three/Card3D";
import { use3DPerf } from "@/hooks/use3DPerf";

const AmbientScene = lazy(() => import("@/components/three/AmbientScene").then(m => ({ default: m.AmbientScene })));

const CTASection = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.2 });
  const { t } = useLanguage();
  const { skip3D } = use3DPerf();

  return (
    <section id="contact" className="py-24 relative overflow-hidden">
      {/* 3D Ambient layer — skipped on mobile/reduced-motion */}
      {!skip3D && (
        <div className="absolute inset-0 opacity-50 pointer-events-none">
          <Suspense fallback={null}>
            <AmbientScene variant="icosahedron" particleCount={500} />
          </Suspense>
        </div>
      )}

      {/* Glow accents */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/15 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-accent/15 rounded-full blur-3xl animate-pulse delay-1000" />
      </div>

      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-4xl mx-auto" style={{ perspective: "1500px" }}>
          <div
            ref={ref}
            className={`transition-all duration-1000 ${
              isVisible ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-16 scale-95"
            }`}
          >
            <Card3D intensity={5}>
              <div className="relative rounded-2xl border border-primary/30 bg-card/70 backdrop-blur-xl p-6 sm:p-8 md:p-12 text-center glow overflow-hidden">
                {/* Animated gradient border accent */}
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-accent/5 pointer-events-none" />

                <div
                  className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/30 mb-6 transition-all duration-700 delay-200 ${
                    isVisible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
                  }`}
                  style={{ transform: isVisible ? "translateZ(40px)" : undefined }}
                >
                  <Rocket className="w-4 h-4 text-primary animate-pulse" />
                  <span className="text-sm font-medium text-primary">{t('cta.badge')}</span>
                </div>

                <h2
                  className={`relative text-2xl sm:text-3xl md:text-5xl font-display font-bold mb-4 transition-all duration-700 delay-300 ${
                    isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                  }`}
                  style={{ transform: isVisible ? "translateZ(30px)" : undefined, textShadow: "0 0 30px hsl(var(--primary) / 0.3)" }}
                >
                  {t('cta.title')}{" "}
                  <span className="text-gradient">{t('cta.titleHighlight')}</span>{" "}
                  {t('cta.titleEnd')}
                </h2>
                <p
                  className={`relative text-lg text-muted-foreground max-w-2xl mx-auto mb-8 transition-all duration-700 delay-400 ${
                    isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                  }`}
                  style={{ transform: isVisible ? "translateZ(20px)" : undefined }}
                >
                  {t('cta.subtitle')}
                </p>

                <div
                  className={`relative flex flex-col sm:flex-row items-center justify-center gap-4 mb-10 transition-all duration-700 delay-500 ${
                    isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                  }`}
                  style={{ transform: isVisible ? "translateZ(40px)" : undefined }}
                >
                  <ContactForm
                    trigger={
                      <Button size="lg" className="glow text-lg px-8 py-6 hover:scale-105 transition-transform">
                        {t('cta.button')}
                        <ArrowRight className="w-5 h-5 ml-2" />
                      </Button>
                    }
                  />
                </div>

                <div
                  className={`relative flex items-center justify-center pt-8 border-t border-border/50 transition-all duration-700 delay-600 ${
                    isVisible ? "opacity-100" : "opacity-0"
                  }`}
                >
                  <a
                    href="mailto:contact@i-a.partners"
                    className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Mail className="w-5 h-5 text-primary" />
                    contact@i-a.partners
                  </a>
                </div>
              </div>
            </Card3D>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CTASection;
