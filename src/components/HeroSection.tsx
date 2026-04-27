import { Suspense, lazy, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight } from "lucide-react";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useLanguage } from "@/i18n/LanguageContext";
import { use3DPerf } from "@/hooks/use3DPerf";
import { useCalmMode } from "@/hooks/useCalmMode";

const HeroScene = lazy(() => import("@/components/three/HeroScene").then(m => ({ default: m.HeroScene })));

const HeroSection = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 });
  const { t } = useLanguage();
  const { skip3D } = use3DPerf();
  const [calm] = useCalmMode();
  const mouseRef = useRef<{ x: number; y: number; vx: number; vy: number; click: number }>({ x: 0, y: 0, vx: 0, vy: 0, click: 0 });

  useEffect(() => {
    if (skip3D) return;
    let lastX = 0;
    let lastY = 0;
    let lastT = performance.now();
    // Mode Calme: dampen mouse-derived amplitude/velocity so the HUD breathes gently
    const amp = calm ? 0.35 : 1;

    const handleMove = (e: MouseEvent) => {
      const nx = ((e.clientX / window.innerWidth) * 2 - 1) * amp;
      const ny = -(((e.clientY / window.innerHeight) * 2 - 1)) * amp;
      const now = performance.now();
      const dt = Math.max(16, now - lastT);
      // Velocity in normalized units / second, clamped
      const vMax = calm ? 0.6 : 2;
      const vScale = calm ? 0.15 : 0.4;
      const vx = Math.max(-vMax, Math.min(vMax, ((nx - lastX) / dt) * 1000 * vScale));
      const vy = Math.max(-vMax, Math.min(vMax, ((ny - lastY) / dt) * 1000 * vScale));
      mouseRef.current.x = nx;
      mouseRef.current.y = ny;
      mouseRef.current.vx = vx;
      mouseRef.current.vy = vy;
      lastX = nx;
      lastY = ny;
      lastT = now;
    };

    const handleClick = () => {
      // Skip click pulse entirely in calm mode
      if (calm) return;
      mouseRef.current.click = 1;
      // Decay click pulse
      const decay = () => {
        mouseRef.current.click *= 0.9;
        if (mouseRef.current.click > 0.01) requestAnimationFrame(decay);
        else mouseRef.current.click = 0;
      };
      requestAnimationFrame(decay);
    };

    // Decay velocity continuously when mouse stops
    let raf = 0;
    const decayLoop = () => {
      mouseRef.current.vx *= 0.92;
      mouseRef.current.vy *= 0.92;
      raf = requestAnimationFrame(decayLoop);
    };
    raf = requestAnimationFrame(decayLoop);

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mousedown", handleClick);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mousedown", handleClick);
      cancelAnimationFrame(raf);
    };
  }, [skip3D, calm]);

  return (
    <section className="min-h-screen flex items-center justify-center pt-20 pb-16 relative overflow-hidden">
      {/* 3D Scene background — disabled on mobile / reduced-motion */}
      <div className="absolute inset-0 z-0">
        {skip3D ? (
          <>
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_hsl(var(--primary)/0.15),_transparent_60%)]" />
            <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 rounded-full blur-3xl" />
            <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-accent/10 rounded-full blur-3xl" />
          </>
        ) : (
          <Suspense fallback={null}>
            <HeroScene mouseRef={mouseRef} />
          </Suspense>
        )}
        {/* Vignette + readability overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/20 to-background pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_30%,_hsl(var(--background))_85%)] pointer-events-none" />
      </div>

      <div ref={ref} className="container mx-auto px-4 relative z-10 pointer-events-none">
        <div className="max-w-4xl mx-auto text-center">
          {/* Badge */}
          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/30 backdrop-blur-md mb-8 transition-all duration-reveal pointer-events-auto ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
            }`}
          >
            <Sparkles className="w-4 h-4 text-primary animate-pulse" />
            <span className="text-sm font-medium text-primary">{t('hero.badge')}</span>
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
