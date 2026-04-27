/**
 * Global motion / 3D tuning — single source of truth.
 * Change values here to harmonize tilt, particle density and reveal speed
 * across the entire app (hero, sections, public background).
 */

export const MOTION_CONFIG = {
  /** CSS perspective tilt intensity for Card3D (degrees) */
  tiltIntensity: 25,

  /** Multiplier applied to every particle/instance count (1 = baseline) */
  particleDensity: 1.4,

  /** Reveal animation duration in ms (scroll-triggered fades) */
  revealDurationMs: 500,
} as const;

/** Helper: scale a baseline particle count by the global density factor */
export const scaleParticles = (base: number) =>
  Math.max(1, Math.round(base * MOTION_CONFIG.particleDensity));

/** Tailwind-compatible duration class derived from MOTION_CONFIG */
export const revealDurationClass = (() => {
  const d = MOTION_CONFIG.revealDurationMs;
  // Tailwind ships duration-{75,100,150,200,300,500,700,1000,...}
  const allowed = [75, 100, 150, 200, 300, 500, 700, 1000, 1500];
  const closest = allowed.reduce((p, c) =>
    Math.abs(c - d) < Math.abs(p - d) ? c : p
  );
  return `duration-${closest}`;
})();

/**
 * Inject the global motion CSS variables onto :root so Tailwind utilities
 * like `duration-reveal` resolve to MOTION_CONFIG values at runtime.
 * Call once at app boot.
 */
export const installMotionTokens = () => {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--reveal-duration", `${MOTION_CONFIG.revealDurationMs}ms`);
  root.style.setProperty("--tilt-intensity", String(MOTION_CONFIG.tiltIntensity));
  root.style.setProperty("--particle-density", String(MOTION_CONFIG.particleDensity));
};
