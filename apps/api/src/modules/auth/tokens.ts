import { SignJWT, jwtVerify, decodeProtectedHeader } from "jose";
import type { Key } from "../../lib/crypto.js";
import { randomToken } from "../../lib/crypto.js";
import type { Portal, Role } from "../../generated/prisma/enums.js";

// Signed JWTs (HS256) with a key ring for rotation (REQ-GLB-SEC-010).
// Access tokens and 2FA tickets use different audiences so one can never be used as the other.

const ISSUER = "lms-api";
const ACCESS_AUDIENCE = "lms-access";
const TICKET_AUDIENCE = "lms-2fa-ticket";
export const ACCESS_TOKEN_SECONDS = 15 * 60;
export const TICKET_SECONDS = 5 * 60;

export interface AccessClaims {
  userId: string;
  role: Role;
  sessionId: string;
  portal: Portal;
}

export type TicketPurpose = "two_factor" | "two_factor_setup";

export interface TicketClaims {
  userId: string;
  portal: Portal;
  purpose: TicketPurpose;
  ticketId: string;
}

function currentKey(keys: readonly Key[]): Key {
  const key = keys[0];
  if (!key) throw new Error("no signing key");
  return key;
}

async function sign(
  keys: readonly Key[],
  audience: string,
  subject: string,
  seconds: number,
  claims: Record<string, string>,
  now: Date,
) {
  const key = currentKey(keys);
  const iat = Math.floor(now.getTime() / 1000);
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256", kid: key.id })
    .setIssuer(ISSUER)
    .setAudience(audience)
    .setSubject(subject)
    .setIssuedAt(iat)
    .setExpirationTime(iat + seconds)
    .sign(key.key);
}

async function verify(keys: readonly Key[], audience: string, token: string, now: Date) {
  try {
    const { kid } = decodeProtectedHeader(token);
    const key = keys.find((k) => k.id === kid);
    if (!key) return null;
    const { payload } = await jwtVerify(token, key.key, {
      issuer: ISSUER,
      audience,
      algorithms: ["HS256"],
      currentDate: now,
    });
    return payload;
  } catch {
    return null;
  }
}

export function signAccessToken(keys: readonly Key[], claims: AccessClaims, now = new Date()): Promise<string> {
  return sign(keys, ACCESS_AUDIENCE, claims.userId, ACCESS_TOKEN_SECONDS, {
    role: claims.role,
    sid: claims.sessionId,
    portal: claims.portal,
  }, now);
}

export async function verifyAccessToken(keys: readonly Key[], token: string, now: Date): Promise<AccessClaims | null> {
  const payload = await verify(keys, ACCESS_AUDIENCE, token, now);
  if (!payload || typeof payload.sub !== "string") return null;
  const { role, sid, portal } = payload;
  if (typeof role !== "string" || typeof sid !== "string" || typeof portal !== "string") return null;
  return { userId: payload.sub, role: role as Role, sessionId: sid, portal: portal as Portal };
}

export async function signTicket(
  keys: readonly Key[],
  claims: Omit<TicketClaims, "ticketId">,
  now: Date,
): Promise<{ ticket: string; ticketId: string }> {
  const ticketId = randomToken(16);
  const ticket = await sign(keys, TICKET_AUDIENCE, claims.userId, TICKET_SECONDS, {
    portal: claims.portal,
    purpose: claims.purpose,
    jti: ticketId,
  }, now);
  return { ticket, ticketId };
}

export async function verifyTicket(keys: readonly Key[], token: string, now: Date): Promise<TicketClaims | null> {
  const payload = await verify(keys, TICKET_AUDIENCE, token, now);
  if (!payload || typeof payload.sub !== "string" || typeof payload.jti !== "string") return null;
  const { portal, purpose } = payload;
  if (typeof portal !== "string" || (purpose !== "two_factor" && purpose !== "two_factor_setup")) return null;
  return { userId: payload.sub, portal: portal as Portal, purpose, ticketId: payload.jti };
}
