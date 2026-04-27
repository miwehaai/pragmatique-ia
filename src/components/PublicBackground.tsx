import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { use3DPerf } from "@/hooks/use3DPerf";
import { useCalmMode } from "@/hooks/useCalmMode";
import { onAmbientPulse, pulseAmbient } from "@/lib/ambientPulse";

const HeroScene = lazy(() =>
  import("@/components/three/HeroScene").then((m) => ({ default: m.HeroScene }))
);

// Routes that should NOT show the public 3D backdrop
const PRIVATE_PREFIXES = ["/admin", "/portail", "/partenaire"];

type MouseState = { x: number; y: number; vx: number; vy: number; click: number };

const PublicBackground = () => {
  const { pathname } = useLocation();
  const { skip3D } = use3DPerf();
  const [calm] = useCalmMode();
  const wrapRef = useRef<HTMLDivElement>(null);
  const pulseRef = useRef<HTMLDivElement>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const [pulseValue, setPulseValue] = useState(0);
  // "Jarvis discret" — true when the user has been idle (no mouse movement) for a few seconds.
  // When idle, we fade the 3D backdrop further and suppress ambient pulses.
  const [idle, setIdle] = useState(false);
  const idleRef = useRef(false);

  // Shared cursor state powering the Jarvis HUD reactivity.
  const mouseRef = useRef<MouseState>({ x: 0, y: 0, vx: 0, vy: 0, click: 0 });

  const isPrivate = PRIVATE_PREFIXES.some((p) => pathname.startsWith(p));
  const active = !skip3D && !isPrivate;

  // Cursor tracking — feeds the HeroScene Jarvis HUD (parallax + tilt + click pulse)
  // Also drives "Jarvis discret": idle = no mouse movement for IDLE_MS.
  useEffect(() => {
    if (!active) return;
    let lastX = 0;
    let lastY = 0;
    let lastT = performance.now();
    const amp = calm ? 0.35 : 1;
    const IDLE_MS = calm ? 1500 : 2500;

    let idleTimer: number | undefined;
    const markActive = () => {
      if (idleRef.current) {
        idleRef.current = false;
        setIdle(false);
      }
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        idleRef.current = true;
        setIdle(true);
        setPulseValue(0);
        mouseRef.current.vx = 0;
        mouseRef.current.vy = 0;
      }, IDLE_MS);
    };

    const handleMove = (e: MouseEvent) => {
      const nx = ((e.clientX / window.innerWidth) * 2 - 1) * amp;
      const ny = -(((e.clientY / window.innerHeight) * 2 - 1)) * amp;
      const now = performance.now();
      const dt = Math.max(16, now - lastT);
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
      markActive();
    };

    const handleClick = () => {
      if (calm) return;
      mouseRef.current.click = 1;
      markActive();
      const decay = () => {
        mouseRef.current.click *= 0.9;
        if (mouseRef.current.click > 0.01) requestAnimationFrame(decay);
        else mouseRef.current.click = 0;
      };
      requestAnimationFrame(decay);
    };

    let raf = 0;
    const decayLoop = () => {
      mouseRef.current.vx *= 0.92;
      mouseRef.current.vy *= 0.92;
      raf = requestAnimationFrame(decayLoop);
    };
    raf = requestAnimationFrame(decayLoop);

    markActive();

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mousedown", handleClick);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mousedown", handleClick);
      cancelAnimationFrame(raf);
      window.clearTimeout(idleTimer);
    };
  }, [active, calm]);

  // Listen for explicit pulse events (from Card3D hover, etc.)
  useEffect(() => {
    if (!active) return;
    return onAmbientPulse((v) => {
      // In "Jarvis discret" idle mode, suppress temporary ambient pulses entirely.
      if (idleRef.current) return;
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
            // Skip the scroll-driven flash if user is idle
            if (!idleRef.current) pulseAmbient("soft");
          }
        });
      },
      { threshold: 0.35 }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [active, pathname]);

  // Smoothly drive the backdrop opacity from scroll position + idle state + theme
  // via a CSS variable, so we never re-render on scroll (no jank, no jitter).
  useEffect(() => {
    if (!active) return;
    const el = wrapRef.current;
    if (!el) return;

    let raf = 0;
    const isLight = () => !document.documentElement.classList.contains("dark");

    // In light mode, the Jarvis backdrop becomes a very subtle signature so that
    // dark text on light background remains perfectly readable.
    const range = () =>
      isLight()
        ? { top: 0.45, bottom: 0.22, idleCap: 0.18 }
        : { top: 0.55, bottom: 0.28, idleCap: 0.18 };

    let current = idleRef.current ? range().idleCap : range().top;
    el.style.setProperty("--jarvis-opacity", String(current));

    const computeTarget = () => {
      const doc = document.documentElement;
      const scrollMax = Math.max(1, doc.scrollHeight - window.innerHeight);
      const t = Math.min(1, Math.max(0, window.scrollY / scrollMax));
      const r = range();
      const base = r.top - t * (r.top - r.bottom);
      return idleRef.current ? Math.min(base, r.idleCap) : base;
    };

    const tick = () => {
      const target = computeTarget();
      current += (target - current) * 0.06;
      el.style.setProperty("--jarvis-opacity", current.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    // Re-evaluate when the theme class changes
    const observer = new MutationObserver(() => {
      // forces next tick to use the new range
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [active]);

  if (isPrivate) return null;

  // Fallback (mobile / reduced-motion): static gradient halos, no WebGL
  if (skip3D) {
    return (
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_hsl(var(--primary)/0.08),_transparent_55%)]" />
        <div className="absolute top-1/3 -left-20 w-80 h-80 bg-primary/8 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-accent/8 rounded-full blur-3xl" />
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className="fixed inset-0 -z-10 pointer-events-none"
      // Opacity is driven by a CSS variable updated each frame from scroll + idle state
      // (see the rAF effect above). No re-renders on scroll.
      style={{
        opacity: "var(--jarvis-opacity, 0.55)" as unknown as number,
      }}
    >
      <Suspense fallback={null}>
        <HeroScene mouseRef={mouseRef} />
      </Suspense>

      {/* Pulse overlay — radial cyan flash that fades out via key-driven animation */}
      <div
        key={pulseKey}
        ref={pulseRef}
        aria-hidden
        className="absolute inset-0 ambient-pulse-overlay"
        style={{
          background:
            "radial-gradient(ellipse at center, hsl(var(--primary) / 0.12), transparent 65%)",
          opacity: pulseValue,
        }}
      />

      {/* Vignette for content readability over the always-on Jarvis backdrop */}
      <div className="absolute inset-0 bg-gradient-to-b from-background/10 via-background/20 to-background/45 dark:from-background/30 dark:via-background/40 dark:to-background/60" />
    </div>
  );
};

export default PublicBackground;
