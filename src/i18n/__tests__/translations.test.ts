import { describe, it, expect } from "vitest";
import fr from "@/i18n/locales/fr.json";
import en from "@/i18n/locales/en.json";
import de from "@/i18n/locales/de.json";
import es from "@/i18n/locales/es.json";

const locales = { fr, en, de, es } as const;

const getNested = (obj: unknown, keys: string[]): unknown =>
  keys.reduce<unknown>((acc, k) => {
    if (acc && typeof acc === "object" && k in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[k];
    }
    return undefined;
  }, obj);

describe("translation files", () => {
  for (const [lang, dict] of Object.entries(locales)) {
    it(`[${lang}] contains common.contactUs as a non-empty string`, () => {
      const value = getNested(dict, ["common", "contactUs"]);
      expect(typeof value).toBe("string");
      expect((value as string).trim().length).toBeGreaterThan(0);
    });
  }
});
