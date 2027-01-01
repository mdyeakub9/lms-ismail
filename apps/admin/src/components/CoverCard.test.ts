import { describe, expect, it } from "vitest";
import { securityHeaders } from "../../security-headers.js";
import { coverText } from "../lib/messages.js";
import { pictureProblem } from "./PictureModal.js";

describe("cover picture (REQ-ADM-070)", () => {
  it("refuses a wrong type and a file that is too big before sending it", () => {
    expect(pictureProblem({ type: "image/jpeg", size: 5 * 1024 * 1024 })).toBe("");
    expect(pictureProblem({ type: "image/svg+xml", size: 10 })).toBe(coverText.wrongType);
    expect(pictureProblem({ type: "", size: 10 })).toBe(coverText.wrongType);
    expect(pictureProblem({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).toBe(coverText.tooBig);
  });

  it("allows pictures only from the portal and our own uploaded pictures", () => {
    for (const pictures of ["https://api.example.com/files", "https://api.example.com/files/"]) {
      const csp = securityHeaders("https://api.example.com", pictures)["Content-Security-Policy"];
      expect(csp).toContain("img-src 'self' data: https://api.example.com/files/;");
      expect(csp).toContain("script-src 'self';");
      expect(csp).toContain("connect-src 'self' https://api.example.com;");
    }
    for (const none of [undefined, ""]) {
      expect(securityHeaders("https://api.example.com", none)["Content-Security-Policy"]).toContain("img-src 'self' data:;");
    }
  });
});
