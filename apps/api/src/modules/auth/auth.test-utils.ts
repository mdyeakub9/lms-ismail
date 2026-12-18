import request from "supertest";
import { encrypt } from "../../lib/crypto.js";
import type { Role } from "../../generated/prisma/enums.js";
import { PASSWORD, cookiesOf, uniqueEmail, ORIGIN, type TestApp } from "../../test/helpers.js";
import { hashPassword } from "./password.js";
import { currentStep, generateTotpSecret, hotp, base32Decode } from "./totp.js";

let cachedHash: Promise<string> | undefined;

/** Creates a verified, active user straight in the database. */
export async function createUser(
  t: TestApp,
  options: { role?: Role; totp?: boolean; verified?: boolean; email?: string } = {},
) {
  cachedHash ??= hashPassword(PASSWORD);
  const email = options.email ?? uniqueEmail();
  const totpSecret = options.totp ? generateTotpSecret() : null;
  const user = await t.db.user.create({
    data: {
      email,
      name: "Test User",
      passwordHash: await cachedHash,
      role: options.role ?? "STUDENT",
      emailVerifiedAt: options.verified === false ? null : new Date(),
      ...(totpSecret
        ? { totpSecretEnc: encrypt(t.env.DATA_ENCRYPTION_KEYS, totpSecret), totpEnabledAt: new Date() }
        : {}),
    },
  });
  return { user, email, totpSecret };
}

/** The TOTP code for `secret` at the test clock, `offset` steps away. */
export function codeAt(t: TestApp, secret: string, offset = 0): string {
  return hotp(base32Decode(secret), currentStep(t.clock.now.getTime()) + BigInt(offset));
}

export const portalOf = (role: Role) =>
  role === "STUDENT" ? "student" : role === "INSTRUCTOR" ? "instructor" : "admin";

/** Logs in a user without 2FA and returns the access token and cookies. */
export async function loginAs(t: TestApp, email: string, portal = "student", userAgent = "test-agent") {
  const res = await request(t.app)
    .post("/auth/login")
    .set("User-Agent", userAgent)
    .send({ email, password: PASSWORD, portal });
  if (res.status !== 200 || !res.body.accessToken) throw new Error(`login failed: ${res.status}`);
  return { accessToken: res.body.accessToken as string, cookies: cookiesOf(res) };
}

/** Calls a cookie-based endpoint (refresh/logout) the way a portal would. */
export function cookiePost(t: TestApp, path: string, cookies: string[], csrf: string | undefined, portal = "student") {
  const req = request(t.app).post(path).set("Origin", ORIGIN).set("Cookie", cookies);
  if (csrf) req.set("X-CSRF-Token", csrf);
  return req.send({ portal });
}
