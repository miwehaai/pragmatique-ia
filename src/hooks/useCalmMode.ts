import { useEffect, useState } from "react";

const STORAGE_KEY = "ia-partners.calm-mode";
const EVENT = "calm-mode-change";

const read = (): boolean => {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
};

/**
 * "Mode Calme" — global flag that reduces 3D reactivity:
 * - Card3D tilt amplitude divided
 * - PublicBackground cursor parallax disabled
 * - Hero scene mouse parallax dampened
 * - Ambient pulses suppressed
 *
 * Persisted to localStorage, synced across components/tabs.
 */
export const useCalmMode = (): [boolean, (v: boolean) => void] => {
  const [calm, setCalmState] = useState<boolean>(read);

  useEffect(() => {
    const sync = () => setCalmState(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setCalm = (v: boolean) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, v ? "1" : "0");
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(EVENT));
    setCalmState(v);
  };

  return [calm, setCalm];
};

/** Non-reactive read for use inside event handlers / refs. */
export const isCalmMode = read;
