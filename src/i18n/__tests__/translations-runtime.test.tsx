import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { LanguageProvider, useLanguage, type Language } from "@/i18n/LanguageContext";

const Probe = () => {
  const { t, setLanguage, language } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="value">{t("common.contactUs")}</span>
      <button data-testid="set-fr" onClick={() => setLanguage("fr")}>fr</button>
      <button data-testid="set-en" onClick={() => setLanguage("en")}>en</button>
      <button data-testid="set-de" onClick={() => setLanguage("de")}>de</button>
      <button data-testid="set-es" onClick={() => setLanguage("es")}>es</button>
    </div>
  );
};

describe("useLanguage().t resolves common.contactUs in every language", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const langs: Language[] = ["fr", "en", "de", "es"];

  for (const lang of langs) {
    it(`returns a non-empty translated string for ${lang}`, () => {
      render(
        <LanguageProvider>
          <Probe />
        </LanguageProvider>,
      );

      act(() => {
        screen.getByTestId(`set-${lang}`).click();
      });

      const value = screen.getByTestId("value").textContent ?? "";
      expect(screen.getByTestId("lang").textContent).toBe(lang);
      expect(value.length).toBeGreaterThan(0);
      expect(value).not.toBe("common.contactUs");
    });
  }
});
