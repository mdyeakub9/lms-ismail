import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ApiError } from "./api.js";
import { errorText, text } from "./messages.js";

describe("screen text (REQ-GLB-009)", () => {
  it("maps API error codes to text, and never shows unknown codes", () => {
    expect(errorText(new ApiError(409, "changed_meanwhile", null))).toBe(text.errors.changed_meanwhile);
    expect(errorText(new ApiError(429, "anything", null))).toBe(text.errors.too_many_requests);
    expect(errorText(new ApiError(500, "toString", null))).toBe(text.errors.unknown);
    expect(errorText(new TypeError("network"))).toBe(text.errors.offline);
  });

  it("pages and components take their text from the messages file (no plain sentences in JSX)", () => {
    const root = join(import.meta.dirname, "..");
    const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx") && !f.startsWith("lib"));
    expect(files.length).toBeGreaterThan(5);
    for (const file of files) {
      const source = readFileSync(join(root, file), "utf8");
      // Text between tags that holds a word of two or more letters is a hard-coded sentence.
      const hardCoded = source.match(/(?<![=-])>\s*[A-Za-z][A-Za-z]+[^<>{}]*</g) ?? [];
      expect(hardCoded, file).toEqual([]);
    }
  });
});
