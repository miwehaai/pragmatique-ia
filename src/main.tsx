import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { LanguageProvider } from "./i18n/LanguageContext";
import App from "./App.tsx";
import "./index.css";
import { installMotionTokens } from "./config/motion";

installMotionTokens();

// Anti-flash: apply the dark class BEFORE React paints if needed.
(() => {
  try {
    const stored = window.localStorage.getItem("miweha-theme");
    const mode = stored === "light" || stored === "dark" || stored === "system"
      ? stored
      : "system";
    const dark =
      mode === "dark" ||
      (mode === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (dark) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
  } catch {
    // ignore — fallback to default light
  }
})();

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </HelmetProvider>
);
