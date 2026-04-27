import { useEffect, useRef } from "react";
import { useCalmMode } from "@/hooks/useCalmMode";

/**
 * JarvisCursor — minimal holographic cursor reticle.
 * - Replaces the native cursor on every page (public + private).
 * - A small bright dot tracks the cursor 1:1.
 * - A larger ring follows with easing and grows/warps on hover of interactive elements.
 * - Stays disabled on touch devices and in calm mode (native cursor preserved).
 * - Pointer-events: none so it never blocks clicks.
 */
const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], input, textarea, select, summary, label, [data-cursor="warp"]';

const JarvisCursor = () => {
  const [calm] = useCalmMode();
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (calm) return;
    // Skip on coarse pointers (touch) — keep the native cursor
    if (typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches) return;

    // Hide the native cursor globally while the Jarvis cursor is mounted
    document.documentElement.classList.add("jarvis-cursor-active");

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let rx = mx;
    let ry = my;
    let scale = 1;
    let targetScale = 1;
    let visible = false;
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      mx = e.clientX;
      my = e.clientY;
      if (!visible) {
        visible = true;
        dot.style.opacity = "1";
        ring.style.opacity = "1";
      }
    };

    const onLeave = () => {
      visible = false;
      dot.style.opacity = "0";
      ring.style.opacity = "0";
    };

    const onDown = () => {
      targetScale = 0.7;
      ring.style.borderColor = "hsl(var(--accent))";
    };
    const onUp = () => {
      targetScale = isOverInteractive ? 1.8 : 1;
      ring.style.borderColor = "hsl(var(--primary) / 0.7)";
    };

    let isOverInteractive = false;
    const onOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const hit = target?.closest(INTERACTIVE_SELECTOR);
      const next = !!hit;
      if (next !== isOverInteractive) {
        isOverInteractive = next;
        targetScale = next ? 1.8 : 1;
      }
    };

    const tick = () => {
      // 1:1 tracking for both dot and ring — no lag, fully reactive to the user.
      // Only the scale is eased to keep the hover/click reaction smooth.
      scale += (targetScale - scale) * 0.35;

      dot.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%)`;
      ring.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%) scale(${scale})`;

      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseover", onOver, { passive: true });
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    document.addEventListener("mouseleave", onLeave);
    raf = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseover", onOver);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      document.removeEventListener("mouseleave", onLeave);
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove("jarvis-cursor-active");
    };
  }, [calm]);

  if (calm) return null;

  return (
    <>
      {/* Reticle ring — eases behind the dot, grows on hover */}
      <div
        ref={ringRef}
        aria-hidden
        className="jarvis-cursor-ring"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: 28,
          height: 28,
          borderRadius: "9999px",
          border: "1px solid hsl(var(--primary) / 0.7)",
          boxShadow:
            "0 0 12px hsl(var(--primary) / 0.35), inset 0 0 6px hsl(var(--primary) / 0.25)",
          pointerEvents: "none",
          zIndex: 9999,
          opacity: 0,
          transition: "opacity 200ms ease, border-color 180ms ease, box-shadow 180ms ease",
          mixBlendMode: "screen",
          willChange: "transform, opacity",
        }}
      />
      {/* Bright nucleus dot — 1:1 tracking */}
      <div
        ref={dotRef}
        aria-hidden
        className="jarvis-cursor-dot"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: 5,
          height: 5,
          borderRadius: "9999px",
          background: "hsl(var(--primary))",
          boxShadow: "0 0 8px hsl(var(--primary)), 0 0 16px hsl(var(--accent) / 0.6)",
          pointerEvents: "none",
          zIndex: 10000,
          opacity: 0,
          transition: "opacity 200ms ease",
          mixBlendMode: "screen",
          willChange: "transform, opacity",
        }}
      />
    </>
  );
};

export default JarvisCursor;
