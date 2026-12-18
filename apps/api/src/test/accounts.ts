import { createHmac } from "node:crypto";
import { hash } from "@node-rs/argon2";
import request from "supertest";
import type { Role } from "../generated/prisma/enums.js";
import { PASSWORD, uniqueEmail, type TestApp } from "./helpers.js";

// Test helpers for logged-in API calls. They go through the public HTTP login
// flow only, so tests do not reach into the auth module's internals.

let cachedHash: Promise<string> | undefined;

function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of input.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

/** RFC 6238 code for the given secret at time `ms`. */
export function totpCode(secret: string, ms: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(ms / 30_000)));
  const digest = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = (digest[digest.length - 1] ?? 0) & 0x0f;
  const value = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return value.toString().padStart(6, "0");
}

/** Creates a verified, active user in the database. */
export async function createAccount(t: TestApp, role: Role, extra: { name?: string; email?: string } = {}) {
  cachedHash ??= hash(PASSWORD);
  const email = extra.email ?? uniqueEmail(role.toLowerCase());
  const user = await t.db.user.create({
    data: { email, name: extra.name ?? "Test User", passwordHash: await cachedHash, role, emailVerifiedAt: new Date() },
  });
  return { user, email };
}

const portalOf = (role: Role) => (role === "STUDENT" ? "student" : role === "INSTRUCTOR" ? "instructor" : "admin");

/** Creates a user and logs in to their own portal (staff go through first-time 2FA setup). */
export async function loggedIn(t: TestApp, role: Role) {
  const { user, email } = await createAccount(t, role);
  const step1 = await request(t.app).post("/auth/login").send({ email, password: PASSWORD, portal: portalOf(role) });
  if (step1.body.accessToken) return { user, email, token: step1.body.accessToken as string };
  const { ticket } = step1.body as { ticket: string };
  const setup = await request(t.app).post("/auth/login/2fa-setup").send({ ticket });
  const code = totpCode(setup.body.secret as string, t.clock.now.getTime());
  const done = await request(t.app).post("/auth/login/2fa-setup/confirm").send({ ticket, code });
  if (done.status !== 200) throw new Error(`staff login failed: ${done.status}`);
  return { user, email, token: done.body.accessToken as string };
}

/** A small API client acting as one logged-in user. */
export function as(t: TestApp, token: string) {
  const auth = (req: request.Test) => req.set("Authorization", `Bearer ${token}`).set("User-Agent", "api-test");
  return {
    get: (path: string) => auth(request(t.app).get(path)),
    post: (path: string, body: object = {}) => auth(request(t.app).post(path)).send(body),
    patch: (path: string, body: object = {}) => auth(request(t.app).patch(path)).send(body),
    put: (path: string, body: object = {}) => auth(request(t.app).put(path)).send(body),
    delete: (path: string) => auth(request(t.app).delete(path)),
  };
}
