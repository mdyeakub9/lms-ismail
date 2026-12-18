import { hash, verify } from "@node-rs/argon2";
import { COMMON_PASSWORDS } from "./common-passwords.js";

// argon2id (the library default; a test checks the "$argon2id$" prefix) with
// OWASP-recommended parameters (REQ-GLB-SEC-004).
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

/** False for an account without a password yet (invited, REQ-API-017), after the same work. */
export async function verifyPassword(passwordHash: string | null, password: string): Promise<boolean> {
  if (passwordHash === null) {
    await burnPasswordCheck(password);
    return false;
  }
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

// Verified against when the account does not exist, so a missing account
// takes about as long to answer as a wrong password (REQ-API-009).
let dummyHash: Promise<string> | undefined;
export async function burnPasswordCheck(password: string): Promise<void> {
  dummyHash ??= hashPassword("dummy-password-for-timing");
  await verifyPassword(await dummyHash, password);
}

/**
 * Password rules beyond length (REQ-API-008): not a common password, not the
 * email or its name part, not one repeated character.
 */
export function isPasswordAllowed(password: string, email: string): boolean {
  const lower = password.toLowerCase();
  if (password.length < 10 || password.length > 128) return false;
  if (COMMON_PASSWORDS.has(lower)) return false;
  if (/^(.)\1+$/.test(password)) return false;
  const local = email.toLowerCase().split("@")[0] ?? "";
  if (lower === email.toLowerCase() || (local.length >= 4 && lower.includes(local))) return false;
  return true;
}
