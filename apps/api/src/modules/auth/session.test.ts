import request from "supertest";
import { describe, expect, it } from "vitest";
import { ORIGIN, cookiesOf, setupTestApp } from "../../test/helpers.js";
import { cookiePost, createUser, loginAs } from "./auth.test-utils.js";
import { signAccessToken } from "./tokens.js";

const t = setupTestApp({ STUDENT_MAX_DEVICES: "2" });
const me = (token: string) => request(t.app).get("/auth/me").set("Authorization", `Bearer ${token}`);

describe("access token, refresh token and sessions (REQ-API-010, REQ-API-013)", () => {
  it("GET /auth/me returns only the user's own basic data", async () => {
    const { email, user } = await createUser(t);
    const { accessToken } = await loginAs(t, email);
    const res = await me(accessToken);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: user.id, name: "Test User", email, role: "STUDENT", twoFactorEnabled: false });
  });

  it("not allowed: no token, a bad token, or a token signed with another key", async () => {
    expect((await request(t.app).get("/auth/me")).status).toBe(401);
    expect((await me("not-a-real-token-at-all-xxxxxxxx")).status).toBe(401);
    const { user } = await createUser(t);
    const forged = await signAccessToken([{ id: "k1", key: Buffer.from("b".repeat(40)) }], {
      userId: user.id,
      role: "SUPER_ADMIN",
      sessionId: crypto.randomUUID(),
      portal: "ADMIN",
    });
    expect((await me(forged)).status).toBe(401);
  });

  it("rotates the refresh token and detects reuse of an old one", async () => {
    const { email, user } = await createUser(t);
    const first = await loginAs(t, email);
    const csrf = first.cookies.get("lms_csrf_student");

    const second = await cookiePost(t, "/auth/refresh", first.cookies.header, csrf);
    expect(second.status).toBe(200);
    expect(second.body.accessToken).toBeTruthy();
    const rotated = cookiesOf(second);
    expect(rotated.get("__Host-lms_rt_student")).not.toBe(first.cookies.get("__Host-lms_rt_student"));

    // The new access token works.
    expect((await me(second.body.accessToken)).status).toBe(200);

    // Sending the old refresh token again ends the whole session family.
    const reuse = await cookiePost(t, "/auth/refresh", first.cookies.header, csrf);
    expect(reuse.status).toBe(401);
    const afterReuse = await cookiePost(t, "/auth/refresh", rotated.header, rotated.get("lms_csrf_student"));
    expect(afterReuse.status).toBe(401);
    expect((await me(second.body.accessToken)).status).toBe(401);

    expect(await t.db.auditLog.count({ where: { actorId: user.id, action: "REFRESH_TOKEN_REUSE" } })).toBe(1);
    expect(t.mails.at(-1)?.subject).toMatch(/Security alert/);
  });

  it("stores refresh tokens only as hashes", async () => {
    const { email, user } = await createUser(t);
    const { cookies } = await loginAs(t, email);
    const raw = cookies.get("__Host-lms_rt_student") ?? "";
    const stored = await t.db.refreshToken.findMany({ where: { session: { userId: user.id } } });
    expect(stored.length).toBe(1);
    expect(stored[0]?.tokenHash).not.toContain(raw);
  });

  it("not allowed: refresh without the CSRF header or from another origin", async () => {
    const { email } = await createUser(t);
    const { cookies } = await loginAs(t, email);
    expect((await cookiePost(t, "/auth/refresh", cookies.header, undefined)).status).toBe(403);
    expect((await cookiePost(t, "/auth/refresh", cookies.header, "wrong-csrf-token-value-123")).status).toBe(403);
    const evil = await request(t.app)
      .post("/auth/refresh")
      .set("Origin", "https://evil.example.com")
      .set("Cookie", cookies.header)
      .set("X-CSRF-Token", cookies.get("lms_csrf_student") ?? "")
      .send({ portal: "student" });
    expect(evil.status).toBe(403);
  });

  it("logout ends the current session; logout-all ends every session", async () => {
    const { email } = await createUser(t);
    const a = await loginAs(t, email, "student", "device-a");
    const b = await loginAs(t, email, "student", "device-b");

    const out = await cookiePost(t, "/auth/logout", a.cookies.header, a.cookies.get("lms_csrf_student"));
    expect(out.status).toBe(204);
    expect((await me(a.accessToken)).status).toBe(401);
    expect((await me(b.accessToken)).status).toBe(200);

    const all = await request(t.app).post("/auth/logout-all").set("Authorization", `Bearer ${b.accessToken}`).set("Origin", ORIGIN);
    expect(all.status).toBe(204);
    expect((await me(b.accessToken)).status).toBe(401);
  });

  it("a student can be logged in on at most 2 devices; a 3rd login ends the oldest", async () => {
    const { email } = await createUser(t);
    const one = await loginAs(t, email, "student", "one");
    const two = await loginAs(t, email, "student", "two");
    const three = await loginAs(t, email, "student", "three");
    expect((await me(one.accessToken)).status).toBe(401);
    expect((await me(two.accessToken)).status).toBe(200);
    expect((await me(three.accessToken)).status).toBe(200);
  });

  it("a blocked, deleted or re-roled user loses access at the next request", async () => {
    for (const change of [{ status: "BLOCKED" as const }, { deletedAt: new Date() }, { role: "INSTRUCTOR" as const }]) {
      const { email, user } = await createUser(t);
      const { accessToken, cookies } = await loginAs(t, email);
      await t.db.user.update({ where: { id: user.id }, data: change });
      expect((await me(accessToken)).status).toBe(401);
      expect((await cookiePost(t, "/auth/refresh", cookies.header, cookies.get("lms_csrf_student"))).status).toBe(401);
    }
  });

  it("refresh tokens expire after 30 days without use", async () => {
    const { email } = await createUser(t);
    const { cookies } = await loginAs(t, email);
    t.clock.now = new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);
    expect((await cookiePost(t, "/auth/refresh", cookies.header, cookies.get("lms_csrf_student"))).status).toBe(401);
  });

  it("not allowed: a refresh cookie of one portal used for another", async () => {
    const { email } = await createUser(t);
    const { cookies } = await loginAs(t, email);
    const res = await cookiePost(t, "/auth/refresh", cookies.header, cookies.get("lms_csrf_student"), "admin");
    expect(res.status).toBe(403);
  });
});
