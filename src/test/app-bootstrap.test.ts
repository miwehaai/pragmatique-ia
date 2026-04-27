import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("App bootstrap", () => {
  it("wraps <App /> with <LanguageProvider /> in main.tsx", () => {
    const main = readFileSync(resolve(__dirname, "../main.tsx"), "utf8");

    expect(main).toMatch(/from\s+["']\.\/i18n\/LanguageContext["']/);
    // LanguageProvider must enclose <App />
    expect(main).toMatch(/<LanguageProvider>[\s\S]*<App\s*\/>[\s\S]*<\/LanguageProvider>/);
  });
});
