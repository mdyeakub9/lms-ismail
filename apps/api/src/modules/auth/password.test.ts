import { describe, expect, it } from "vitest";
import { hashPassword, isPasswordAllowed, verifyPassword } from "./password.js";

describe("passwords (REQ-API-008, REQ-GLB-SEC-004)", () => {
  it("hashes with argon2id", async () => {
    const hash = await hashPassword("Correct-Horse-42");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "Correct-Horse-42")).toBe(true);
    expect(await verifyPassword(hash, "wrong-password")).toBe(false);
  });

  it("rejects short, common, repeated and email-like passwords", () => {
    expect(isPasswordAllowed("short", "a@b.com")).toBe(false);
    expect(isPasswordAllowed("password123", "a@b.com")).toBe(false);
    expect(isPasswordAllowed("Bangladesh123", "a@b.com")).toBe(false);
    expect(isPasswordAllowed("aaaaaaaaaaaa", "a@b.com")).toBe(false);
    expect(isPasswordAllowed("rahim.karim2024", "rahim.karim@b.com")).toBe(false);
    expect(isPasswordAllowed("Correct-Horse-42", "rahim@b.com")).toBe(true);
  });
});
