import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, hotp, otpauthUri, verifyTotp } from "./totp.js";

describe("TOTP (REQ-API-012)", () => {
  // RFC 6238 appendix B test vectors (SHA-1, secret "12345678901234567890").
  const secret = base32Encode(Buffer.from("12345678901234567890"));

  it("matches the RFC 6238 test vectors", () => {
    expect(hotp(base32Decode(secret), BigInt(Math.floor(59 / 30)))).toBe("287082");
    expect(hotp(base32Decode(secret), BigInt(Math.floor(1111111109 / 30)))).toBe("081804");
    expect(hotp(base32Decode(secret), BigInt(Math.floor(2000000000 / 30)))).toBe("279037");
  });

  it("accepts one step of clock drift but not more", () => {
    const now = 1111111109_000;
    expect(verifyTotp(secret, "081804", now + 30_000, null)).not.toBeNull();
    expect(verifyTotp(secret, "081804", now + 90_000, null)).toBeNull();
  });

  it("never accepts the same step twice", () => {
    const now = 1111111109_000;
    const step = verifyTotp(secret, "081804", now, null);
    expect(step).not.toBeNull();
    expect(verifyTotp(secret, "081804", now, step)).toBeNull();
  });

  it("builds an otpauth URI for authenticator apps", () => {
    expect(otpauthUri("LMS", "a@b.com", "ABC")).toMatch(/^otpauth:\/\/totp\/LMS%3Aa%40b\.com\?secret=ABC&issuer=LMS/);
  });
});
