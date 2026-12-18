import request from "supertest";
import { describe, expect, it } from "vitest";
import { PASSWORD, setupTestApp, tokenFromMail, uniqueEmail } from "../../test/helpers.js";
import { createUser, loginAs } from "./auth.test-utils.js";

const t = setupTestApp();
const NEW_PASSWORD = "Brand-New-Secret-77";

const forgot = (email: string) => request(t.app).post("/auth/password/forgot").send({ email });
const reset = (token: string, password = NEW_PASSWORD) => request(t.app).post("/auth/password/reset").send({ token, password });
const me = (token: string) => request(t.app).get("/auth/me").set("Authorization", `Bearer ${token}`);

describe("password reset and change (REQ-API-011)", () => {
  it("resets the password with a single-use emailed link and ends all sessions", async () => {
    const { email, user } = await createUser(t);
    const session = await loginAs(t, email);

    expect((await forgot(email)).status).toBe(202);
    const token = tokenFromMail(t.mails, email);
    expect(t.mails.at(-1)?.text).toContain("https://app.example.com/reset-password#token=");

    expect((await reset(token)).status).toBe(200);
    expect((await me(session.accessToken)).status).toBe(401);
    expect((await reset(token, "Another-Secret-88")).body).toEqual({ error: "invalid_token" });

    const login = await request(t.app).post("/auth/login").send({ email, password: NEW_PASSWORD, portal: "student" });
    expect(login.status).toBe(200);
    expect(t.mails.some((m) => m.to === email && /password was changed/.test(m.subject))).toBe(true);
    expect(await t.db.auditLog.count({ where: { actorId: user.id, action: "PASSWORD_RESET" } })).toBe(1);
  });

  it("answers the same for unknown emails and sends nothing", async () => {
    const res = await forgot(uniqueEmail("nobody"));
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ status: "ok" });
    expect(t.mails.length).toBe(0);
  });

  it("a new request cancels the older link; links expire after 30 minutes", async () => {
    const { email } = await createUser(t);
    await forgot(email);
    const first = tokenFromMail(t.mails, email);
    await forgot(email);
    const second = tokenFromMail(t.mails, email);
    expect((await reset(first)).status).toBe(400);

    t.clock.now = new Date(Date.now() + 31 * 60 * 1000);
    expect((await reset(second)).status).toBe(400);
  });

  it("rejects a weak new password without using up the link", async () => {
    const { email } = await createUser(t);
    await forgot(email);
    const token = tokenFromMail(t.mails, email);
    expect((await reset(token, "password123")).body).toEqual({ error: "weak_password" });
    expect((await reset(token)).status).toBe(200);
  });

  it("change password needs the current password and ends other sessions", async () => {
    const { email } = await createUser(t);
    const a = await loginAs(t, email, "student", "a");
    const b = await loginAs(t, email, "student", "b");
    const change = (currentPassword: string) =>
      request(t.app)
        .post("/auth/password/change")
        .set("Authorization", `Bearer ${a.accessToken}`)
        .send({ currentPassword, newPassword: NEW_PASSWORD });

    expect((await change("Wrong-Password-1")).status).toBe(401);
    expect((await change(PASSWORD)).status).toBe(200);
    expect((await me(a.accessToken)).status).toBe(200);
    expect((await me(b.accessToken)).status).toBe(401);
  });

  it("not allowed: change password without logging in", async () => {
    const res = await request(t.app).post("/auth/password/change").send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(401);
  });
});

describe("forgot-password rate limit (REQ-GLB-SEC-003)", () => {
  const limited = setupTestApp({ FORGOT_PER_HOUR_PER_EMAIL: "3" });
  it("allows 3 requests per hour per email", async () => {
    const { email } = await createUser(limited);
    for (let i = 0; i < 3; i++) expect((await request(limited.app).post("/auth/password/forgot").send({ email })).status).toBe(202);
    expect((await request(limited.app).post("/auth/password/forgot").send({ email })).status).toBe(429);
  });
});
