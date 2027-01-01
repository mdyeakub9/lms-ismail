import { hash } from "@node-rs/argon2";
import request from "supertest";
import type { Role } from "../generated/prisma/enums.js";
import { PASSWORD, uniqueEmail, type TestApp } from "./helpers.js";

// Test helpers for logged-in API calls. They go through the public HTTP login
// flow only, so tests do not reach into the auth module's internals.

let cachedHash: Promise<string> | undefined;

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

/** Creates a user and logs in to their own portal. */
export async function loggedIn(t: TestApp, role: Role) {
  const { user, email } = await createAccount(t, role);
  const step1 = await request(t.app).post("/auth/login").send({ email, password: PASSWORD, portal: portalOf(role) });
  if (step1.status !== 200 || !step1.body.accessToken) throw new Error(`login failed: ${step1.status}`);
  return { user, email, token: step1.body.accessToken as string };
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
