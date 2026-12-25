import { describe, expect, it } from "vitest";
import { initials } from "./display.js";
import { steadyIndex } from "./steady.js";

describe("shared look helpers (REQ-GLB-010)", () => {
  it("takes the first letters of at most two words", () => {
    expect(initials("Salma Akter")).toBe("SA");
    expect(initials("  rahim  uddin khan ")).toBe("RU");
    expect(initials("সালমা আক্তার")).toBe("সআ");
    expect(initials("")).toBe("");
  });

  it("gives the same text the same place, always inside the range", () => {
    for (const text of ["", "a", "Salma Akter", "0c6f4c1e-6a55-4f5e-9d8e-6f1f8f1f2a3b", "সালমা"]) {
      const place = steadyIndex(text, 18);
      expect(place).toBe(steadyIndex(text, 18));
      expect(place).toBeGreaterThanOrEqual(0);
      expect(place).toBeLessThan(18);
    }
  });
});
