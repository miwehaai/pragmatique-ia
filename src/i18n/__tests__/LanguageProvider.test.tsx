import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { LanguageProvider, useLanguage } from "@/i18n/LanguageContext";
import LanguageSwitcher from "@/components/LanguageSwitcher";

// A tiny consumer that exercises the hook.
const HookConsumer = () => {
  const { t, language } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="translated">{t("common.contactUs")}</span>
    </div>
  );
};

describe("LanguageProvider integration", () => {
  it("provides context to useLanguage consumers without throwing", () => {
    expect(() =>
      render(
        <LanguageProvider>
          <HookConsumer />
        </LanguageProvider>,
      ),
    ).not.toThrow();

    expect(screen.getByTestId("lang").textContent).toMatch(/^(fr|en|de|es)$/);
    // Translation should resolve to a non-empty string (and not the raw key).
    const translated = screen.getByTestId("translated").textContent ?? "";
    expect(translated.length).toBeGreaterThan(0);
    expect(translated).not.toBe("common.contactUs");
  });

  it("throws an explicit error when useLanguage is used outside the provider", () => {
    // Silence React's expected error logging for this case.
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<HookConsumer />)).toThrow(
      /useLanguage must be used within a LanguageProvider/,
    );
    errSpy.mockRestore();
  });

  it("renders LanguageSwitcher inside LanguageProvider without runtime error", () => {
    expect(() =>
      render(
        <LanguageProvider>
          <LanguageSwitcher />
        </LanguageProvider>,
      ),
    ).not.toThrow();
  });
});
