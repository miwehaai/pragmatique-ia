import { Suspense, lazy, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { use3DPerf } from "@/hooks/use3DPerf";

const AmbientScene = lazy(() =>
  import("@/components/three/AmbientScene").then((m) => ({ default: m.AmbientScene }))
);

// Routes that should NOT show the public 3D backdrop
const PRIVATE_PREFIXES = ["/admin", "/portail", "/partenaire"];

/**
 * Global animated 3D backdrop for all public pages.
 * - Mounts once at the App root, fixed behind everything
 * - Skips on /admin, /portail, /partenaire (workspaces)
 * - Disabled on mobile / reduced-motion via use3DPerf
 * - Light parallax with the cursor for "alive" feel
 */
const PublicBackground = () => {
  const { pathname } = useLocation();
  const { skip3D } = use3DPerf();
  const wrapRef = useRef<HTMLDivElement>(null);

  const isPrivate = PRIVATE_PREFIXES.some((p) => pathname.startsWith(p));

  // Cursor parallax on the wrapper (very subtle, GPU-cheap)
  useEffect(() => {
    if (skip3D || isPrivate) return;
    const el = wrapRef.current;
    if (!el) return;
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
  }, [skip3D, isPrivate]);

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

  // Pick a variant based on the route for visual variety
  const variant: "octahedron" | "torus" | "icosahedron" =
    pathname.startsWith("/blog")
      ? "torus"
      : pathname.startsWith("/auth") || pathname.startsWith("/devenir-partenaire")
      ? "icosahedron"
      : "octahedron";

  return (
    <div
      ref={wrapRef}
      className="fixed inset-0 -z-10 pointer-events-none will-change-transform"
      style={{ transition: "transform 0.4s ease-out" }}
    >
      <Suspense fallback={null}>
        <AmbientScene variant={variant} particleCount={420} />
      </Suspense>
      {/* Vignette to keep page content readable */}
      <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-transparent to-background/60" />
    </div>
  );
};

export default PublicBackground;
