/**
 * Lightweight global event bus to let any public component "pulse"
 * the 3D background without prop drilling. Pages privées (admin/portail/
 * partenaire) ignorent ces events car PublicBackground n'y est pas monté.
 */

const EVENT = "ambient-pulse";

export type PulseStrength = "soft" | "medium" | "strong";

const STRENGTH_VALUE: Record<PulseStrength, number> = {
  soft: 0.4,
  medium: 0.7,
  strong: 1,
};

export const pulseAmbient = (strength: PulseStrength = "medium") => {
  if (typeof window === "undefined") return;
  // Respect Mode Calme: suppress all pulse emissions
  try {
    if (window.localStorage.getItem("ia-partners.calm-mode") === "1") return;
  } catch {
    /* ignore */
  }
  window.dispatchEvent(
    new CustomEvent(EVENT, { detail: { value: STRENGTH_VALUE[strength] } })
  );
};

export const onAmbientPulse = (cb: (value: number) => void) => {
  const handler = (e: Event) => {
    const v = (e as CustomEvent<{ value: number }>).detail?.value ?? 0.7;
    cb(v);
  };
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
};
