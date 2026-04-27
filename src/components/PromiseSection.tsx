import { Check, Clock, Target, TrendingUp } from "lucide-react";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useLanguage } from "@/i18n/LanguageContext";
import { Card3D } from "@/components/three/Card3D";
import { useParallax } from "@/hooks/useParallax";

const PromiseSection = () => {
  const { ref: leftRef, isVisible: leftVisible } = useScrollAnimation();
  const { ref: rightRef, isVisible: rightVisible } = useScrollAnimation();
  const { ref: parallaxRef } = useParallax(0.15);
  const { t, tArray } = useLanguage();

  const promises = [
    { icon: Clock, titleKey: 'promise.fastResults.title', descriptionKey: 'promise.fastResults.description' },
    { icon: Target, titleKey: 'promise.concreteSolutions.title', descriptionKey: 'promise.concreteSolutions.description' },
    { icon: TrendingUp, titleKey: 'promise.increasedProductivity.title', descriptionKey: 'promise.increasedProductivity.description' },
  ];

  const checklist = tArray('promise.checklist');

  return (
    <section id="promesse" ref={parallaxRef} className="py-24 relative overflow-hidden">


      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div
              ref={leftRef}
              className={`transition-all duration-reveal ${
                leftVisible ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-12"
              }`}
            >
              <h2 className="text-3xl md:text-5xl font-display font-bold mb-6">
                {t('promise.title')} <span className="text-gradient">{t('promise.titleHighlight')}</span>
              </h2>
              <p className="text-lg text-muted-foreground mb-8 leading-relaxed">{t('promise.subtitle')}</p>

              <div className="space-y-4">
                {checklist.map((item, index) => (
                  <div
                    key={index}
                    className={`flex items-center gap-3 transition-all duration-reveal ${
                      leftVisible ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4"
                    }`}
                    style={{ transitionDelay: leftVisible ? `${300 + index * 100}ms` : "0ms" }}
                  >
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/40 flex items-center justify-center flex-shrink-0">
                      <Check className="w-4 h-4 text-primary" />
                    </div>
                    <span className="text-foreground">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div ref={rightRef} className="space-y-6" style={{ perspective: "1200px" }}>
              {promises.map((promise, index) => (
                <div
                  key={index}
                  className={`transition-all duration-reveal ${
                    rightVisible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-12"
                  }`}
                  style={{ transitionDelay: rightVisible ? `${index * 150}ms` : "0ms" }}
                >
                  <Card3D>
                    <div className="flex items-start gap-4 p-6 rounded-xl bg-card/60 backdrop-blur-md border border-border/50 hover:border-primary/40 transition-all duration-reveal group hover:glow-sm">
                      <div
                        className="w-12 h-12 rounded-lg bg-gradient-to-br from-primary/20 to-accent/10 border border-primary/30 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform"
                        style={{ transform: "translateZ(30px)" }}
                      >
                        <promise.icon className="w-6 h-6 text-primary" />
                      </div>
                      <div style={{ transform: "translateZ(15px)" }}>
                        <h3 className="font-display font-semibold text-lg mb-1">{t(promise.titleKey)}</h3>
                        <p className="text-muted-foreground">{t(promise.descriptionKey)}</p>
                      </div>
                    </div>
                  </Card3D>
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
