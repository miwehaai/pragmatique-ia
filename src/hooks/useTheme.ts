import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";

const STORAGE_KEY = "miweha-theme";

const getSystemTheme = (): "light" | "dark" =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";

const applyTheme = (mode: ThemeMode) => {
  if (typeof document === "undefined") return;
  const resolved = mode === "system" ? getSystemTheme() : mode;
  const root = document.documentElement;
  if (resolved === "dark") root.classList.add("dark");
  else root.classList.remove("dark");
};

const readStored = (): ThemeMode => {
  if (typeof window === "undefined") return "system";
  const v = window.localStorage.getItem(STORAGE_KEY);
  if (v === "light" || v === "dark" || v === "system") return v;
  return "system";
};

/**
 * Theme hook — light by default, dark = original cyan charter.
 * - First load: respects prefers-color-scheme unless user already chose a mode.
 * - Manual choice persists in localStorage.
 * - In "system" mode, listens to OS changes live.
 */
export const useTheme = () => {
  const [theme, setThemeState] = useState<ThemeMode>(() => readStored());

  // Apply on mount + on changes
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // React to OS changes only when in "system" mode
  useEffect(() => {
    if (theme !== "system" || typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  }, []);

  const resolved: "light" | "dark" =
    theme === "system" ? getSystemTheme() : theme;

  return { theme, resolved, setTheme };
};

export default useTheme;
