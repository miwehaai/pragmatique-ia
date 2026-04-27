import { Suspense, lazy } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight, Award } from "lucide-react";
import { Link } from "react-router-dom";
import EligibilityForm from "./EligibilityForm";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { Card3D } from "@/components/three/Card3D";
import { use3DPerf } from "@/hooks/use3DPerf";

const AmbientScene = lazy(() => import("@/components/three/AmbientScene").then(m => ({ default: m.AmbientScene })));

const OsezIASection = () => {
  const { ref: contentRef, isVisible: contentVisible } = useScrollAnimation();
  const { ref: cardRef, isVisible: cardVisible } = useScrollAnimation();
  const { skip3D } = use3DPerf();

  return (
    <section className="py-20 relative overflow-hidden">
      {/* Subtle tint — preserves global 3D backdrop */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-secondary/15 to-transparent pointer-events-none" />

      {/* 3D Ambient layer — skipped on mobile/reduced-motion */}
      {!skip3D && (
        <div className="absolute inset-0 opacity-25 pointer-events-none">
          <Suspense fallback={null}>
            <AmbientScene variant="icosahedron" />
          </Suspense>
        </div>
      )}

      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-5xl mx-auto">
          <div className="grid md:grid-cols-2 gap-10 items-center">
            <div
              ref={contentRef}
              className={`transition-all duration-reveal ${
                contentVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-12"
              }`}
            >
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/30 backdrop-blur-md mb-4">
                <Award className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-primary">Programme BPI France</span>
              </div>
              <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">
                Éligible au programme <span className="text-gradient">Osez l'IA</span> ?
              </h2>
              <p className="text-muted-foreground mb-6 leading-relaxed">
                Nos experts IA, reconnus et qualifiés France Num et BPI France, vous accompagnent
                dans votre diagnostic IA et audit en entreprise (10 jours).
                Bénéficiez d'aides pour financer votre transformation digitale.
              </p>
              <div className="flex flex-col gap-3">
                <EligibilityForm
                  trigger={
                    <Button variant="outline" className="w-full sm:w-auto border-primary/30 hover:bg-primary/10 hover:scale-105 transition-all">
                      Tester mon éligibilité
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  }
                />
                <Link to="/osez-ia" className="w-full sm:w-auto">
                  <Button variant="ghost" className="w-full text-muted-foreground hover:text-foreground">
                    En savoir plus
                  </Button>
                </Link>
              </div>
            </div>

            <div
              ref={cardRef}
              className={`relative transition-all duration-reveal delay-200 ${
                cardVisible ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-12 scale-95"
              }`}
              style={{ perspective: "1200px" }}
            >
              <Card3D>
                <div className="bg-card/70 backdrop-blur-md border border-primary/20 rounded-2xl p-6 hover:border-primary/40 transition-all hover:glow-sm">
                  <div className="flex items-center gap-3 mb-4" style={{ transform: "translateZ(30px)" }}>
                    <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-primary/20 to-accent/10 border border-primary/30 flex items-center justify-center">
                      <Award className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-semibold">Programme Osez l'IA</p>
                      <p className="text-sm text-muted-foreground">BPI France</p>
                    </div>
                  </div>
                  <ul className="space-y-2 text-sm" style={{ transform: "translateZ(20px)" }}>
                    {[
                      "Financement jusqu'à 50%",
                      "Experts qualifiés France Num & BPI France",
                      "Diagnostic IA complet (10 jours)",
                    ].map((item, index) => (
                      <li
                        key={index}
                        className={`flex items-center gap-2 transition-all duration-reveal ${
                          cardVisible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-4"
                        }`}
                        style={{ transitionDelay: cardVisible ? `${400 + index * 100}ms` : "0ms" }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary))]" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </Card3D>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default OsezIASection;
