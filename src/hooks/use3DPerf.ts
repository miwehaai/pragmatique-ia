import { useEffect, useState } from "react";

/**
 * Returns capability flags for 3D / motion rendering:
 * - reducedMotion: user has prefers-reduced-motion enabled
 * - isMobile: viewport <= 768px (matches md breakpoint)
 * - skip3D: true → don't mount heavy WebGL scenes
 */
export const use3DPerf = () => {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const motionMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileMQ = window.matchMedia("(max-width: 768px)");

    const sync = () => {
      setReducedMotion(motionMQ.matches);
      setIsMobile(mobileMQ.matches);
    };
    sync();

    motionMQ.addEventListener("change", sync);
    mobileMQ.addEventListener("change", sync);
    return () => {
      motionMQ.removeEventListener("change", sync);
      mobileMQ.removeEventListener("change", sync);
    };
  }, []);

  return {
    reducedMotion,
    isMobile,
    // Keep the Jarvis backdrop on mobile (only skipped if the user explicitly
    // asks for reduced motion). Tuning is handled inside the scene itself.
    skip3D: reducedMotion,
  };
};

export default use3DPerf;
