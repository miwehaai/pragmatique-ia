import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { use3DPerf } from "@/hooks/use3DPerf";
import { useAmbientVariant } from "@/hooks/useAmbientVariant";
import { useCalmMode } from "@/hooks/useCalmMode";
import { onAmbientPulse, pulseAmbient } from "@/lib/ambientPulse";

const AmbientScene = lazy(() =>
  import("@/components/three/AmbientScene").then((m) => ({ default: m.AmbientScene }))
);

// Routes that should NOT show the public 3D backdrop
const PRIVATE_PREFIXES = ["/admin", "/portail", "/partenaire"];

const PublicBackground = () => {
  const { pathname } = useLocation();
  const { skip3D } = use3DPerf();
  const [userVariant] = useAmbientVariant();
  const [calm] = useCalmMode();
  const wrapRef = useRef<HTMLDivElement>(null);
  const pulseRef = useRef<HTMLDivElement>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const [pulseValue, setPulseValue] = useState(0);

  const isPrivate = PRIVATE_PREFIXES.some((p) => pathname.startsWith(p));
  const active = !skip3D && !isPrivate;

  // Cursor parallax — dampened in calm mode
  useEffect(() => {
    if (!active) return;
    const el = wrapRef.current;
    if (!el) return;
    // Reset transform when toggling calm so we don't keep stale offsets
    el.style.transform = "translate3d(0, 0, 0) scale(1)";
    if (calm) return; // skip parallax entirely when calm
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const x = (e.clientX / window.innerWidth - 0.5) * 18;
        const y = (e.clientY / window.innerHeight - 0.5) * 12;
        el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.04)`;
      });
    };
    window.addEventListener("mousemove", onMove);
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, [active, calm]);

  // Listen for explicit pulse events (from Card3D hover, etc.)
  useEffect(() => {
    if (!active) return;
    return onAmbientPulse((v) => {
      setPulseValue(v);
      setPulseKey((k) => k + 1);
    });
  }, [active]);

  // Scroll-driven pulse: emit a soft pulse when a section enters the viewport
  useEffect(() => {
    if (!active) return;
    const sections = document.querySelectorAll("main section, section[data-pulse]");
    if (!sections.length) return;
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !seen.has(entry.target)) {
            seen.add(entry.target);
            pulseAmbient("soft");
          }
        });
      },
      { threshold: 0.35 }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
    // Re-evaluate when route changes (different page = different sections)
  }, [active, pathname]);

  if (isPrivate) return null;

  // Fallback (mobile / reduced-motion): static gradient halos, no WebGL
  if (skip3D) {
    return (
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_hsl(var(--primary)/0.10),_transparent_55%)]" />
        <div className="absolute top-1/3 -left-20 w-80 h-80 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-accent/10 rounded-full blur-3xl" />
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className="fixed inset-0 -z-10 pointer-events-none will-change-transform"
      style={{ transition: "transform 0.4s ease-out" }}
    >
      <Suspense fallback={null}>
        <AmbientScene variant={userVariant} />
      </Suspense>

      {/* Pulse overlay — radial cyan flash that fades out via key-driven animation */}
      <div
        key={pulseKey}
        ref={pulseRef}
        aria-hidden
        className="absolute inset-0 ambient-pulse-overlay"
        style={{
          background:
            "radial-gradient(ellipse at center, hsl(var(--primary) / 0.18), transparent 65%)",
          opacity: pulseValue,
        }}
      />

      {/* Vignette for content readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-transparent to-background/60" />
    </div>
  );
};

export default PublicBackground;
