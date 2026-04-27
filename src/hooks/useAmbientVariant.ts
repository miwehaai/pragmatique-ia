import { useEffect, useState } from "react";

export type AmbientVariant = "octahedron" | "torus" | "icosahedron";

const STORAGE_KEY = "ia-partners.ambient-variant";
const DEFAULT_VARIANT: AmbientVariant = "octahedron";

const VALID: AmbientVariant[] = ["octahedron", "torus", "icosahedron"];

const read = (): AmbientVariant => {
  if (typeof window === "undefined") return DEFAULT_VARIANT;
  try {
    const v = window.localStorage.getItem(STORAGE_KEY) as AmbientVariant | null;
    return v && VALID.includes(v) ? v : DEFAULT_VARIANT;
  } catch {
    return DEFAULT_VARIANT;
  }
};

const EVENT = "ambient-variant-change";

/**
 * Globally shared ambient variant — persisted to localStorage and
 * synchronized across components/tabs via a custom event.
 */
export const useAmbientVariant = (): [AmbientVariant, (v: AmbientVariant) => void] => {
  const [variant, setVariantState] = useState<AmbientVariant>(read);

  useEffect(() => {
    const sync = () => setVariantState(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setVariant = (v: AmbientVariant) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, v);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(EVENT));
    setVariantState(v);
  };

  return [variant, setVariant];
};
