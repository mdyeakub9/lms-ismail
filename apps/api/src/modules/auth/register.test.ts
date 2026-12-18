import request from "supertest";
import { describe, expect, it } from "vitest";
import { PASSWORD, setupTestApp, tokenFromMail, uniqueEmail } from "../../test/helpers.js";
import { createUser } from "./auth.test-utils.js";

const t = setupTestApp({ REGISTER_PER_HOUR_PER_IP: "100000" });

const register = (body: Record<string, unknown>) => request(t.app).post("/auth/register").send(body);
const login = (email: string) => request(t.app).post("/auth/login").send({ email, password: PASSWORD, portal: "student" });

describe("student registration and email verification (REQ-API-008)", () => {
  it("registers a student, who can log in only after verifying the email", async () => {
    const email = uniqueEmail("reg");
    const res = await register({ name: "Rahim", email: email.toUpperCase(), password: PASSWORD });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ status: "ok" });

    const user = await t.db.user.findUniqueOrThrow({ where: { email } });
    expect(user.role).toBe("STUDENT");
    expect(user.passwordHash?.startsWith("$argon2id$")).toBe(true);

    expect((await login(email)).status).toBe(401);

    const token = tokenFromMail(t.mails, email);
    const stored = await t.db.oneTimeToken.findFirstOrThrow({ where: { userId: user.id } });
    expect(stored.tokenHash).not.toContain(token);

    expect((await request(t.app).post("/auth/verify-email").send({ token })).status).toBe(200);
    expect((await login(email)).status).toBe(200);

    const actions = await t.db.auditLog.findMany({ where: { actorId: user.id }, select: { action: true } });
    expect(actions.map((a) => a.action)).toEqual(expect.arrayContaining(["REGISTER", "EMAIL_VERIFIED", "LOGIN_SUCCESS"]));
  });

  it("verification tokens are single-use and expire", async () => {
    const email = uniqueEmail("once");
    await register({ name: "A", email, password: PASSWORD });
    const token = tokenFromMail(t.mails, email);
    expect((await request(t.app).post("/auth/verify-email").send({ token })).status).toBe(200);
    expect((await request(t.app).post("/auth/verify-email").send({ token })).body).toEqual({ error: "invalid_token" });

    const other = uniqueEmail("late");
    await register({ name: "B", email: other, password: PASSWORD });
    const late = tokenFromMail(t.mails, other);
    t.clock.now = new Date(Date.now() + 25 * 60 * 60 * 1000);
    expect((await request(t.app).post("/auth/verify-email").send({ token: late })).status).toBe(400);
  });

  it("not allowed: choosing a role, or any unknown field", async () => {
    const res = await register({ name: "X", email: uniqueEmail(), password: PASSWORD, role: "SUPER_ADMIN" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "invalid_input" });
  });

  it("does not reveal that an email is already registered", async () => {
    const { email } = await createUser(t);
    const res = await register({ name: "Again", email, password: PASSWORD });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ status: "ok" });
    expect(t.mails.at(-1)?.subject).toMatch(/tried to register/);
    expect(await t.db.user.count({ where: { email } })).toBe(1);
  });

  it("rejects weak passwords", async () => {
    const res = await register({ name: "W", email: uniqueEmail(), password: "password123" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "weak_password" });
  });

  it("re-sends verification only for unverified students and answers the same way", async () => {
    const email = uniqueEmail("resend");
    await register({ name: "R", email, password: PASSWORD });
    const first = tokenFromMail(t.mails, email);
    expect((await request(t.app).post("/auth/verify-email/resend").send({ email })).status).toBe(202);
    const second = tokenFromMail(t.mails, email);
    expect(second).not.toBe(first);
    // The older link stops working when a new one is sent.
    expect((await request(t.app).post("/auth/verify-email").send({ token: first })).status).toBe(400);

    const before = t.mails.length;
    const res = await request(t.app).post("/auth/verify-email/resend").send({ email: uniqueEmail("nobody") });
    expect(res.status).toBe(202);
    expect(t.mails.length).toBe(before);
  });
});

describe("registration rate limit (REQ-GLB-SEC-003)", () => {
  const limited = setupTestApp({ REGISTER_PER_HOUR_PER_IP: "2" });
  it("allows 2 registrations per hour per IP, then answers 429", async () => {
    for (let i = 0; i < 2; i++) {
      const res = await request(limited.app).post("/auth/register").send({ name: "L", email: uniqueEmail(), password: PASSWORD });
      expect(res.status).toBe(202);
    }
    const res = await request(limited.app).post("/auth/register").send({ name: "L", email: uniqueEmail(), password: PASSWORD });
    expect(res.status).toBe(429);
    expect(res.headers["retry-after"]).toBeDefined();
    expect(res.body).toEqual({ error: "too_many_requests" });
  });
});
