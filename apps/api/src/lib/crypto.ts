import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** URL-safe random token with `bytes` of entropy. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Tokens are stored only as SHA-256 hashes (REQ-API-007). */
export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export interface Key {
  id: string;
  key: Buffer;
}

/**
 * AES-256-GCM with a key ring: the first key encrypts, any listed key decrypts,
 * so keys can be rotated (REQ-GLB-SEC-009, REQ-GLB-SEC-010).
 * Format: "<keyId>.<iv>.<tag>.<ciphertext>" (base64url parts).
 */
export function encrypt(keys: readonly Key[], plaintext: string): string {
  const current = keys[0];
  if (!current) throw new Error("no encryption key");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", current.key.subarray(0, 32), iv);
  const data = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [current.id, iv.toString("base64url"), tag.toString("base64url"), data.toString("base64url")].join(".");
}

export function decrypt(keys: readonly Key[], payload: string): string {
  const [id, iv, tag, data] = payload.split(".");
  const key = keys.find((k) => k.id === id);
  if (!key || !iv || !tag || data === undefined) throw new Error("cannot decrypt");
  const decipher = createDecipheriv("aes-256-gcm", key.key.subarray(0, 32), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}
