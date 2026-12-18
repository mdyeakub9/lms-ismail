import request from "supertest";
import { describe, expect, it } from "vitest";
import { PASSWORD, setupTestApp, uniqueEmail } from "../../test/helpers.js";
import { createUser } from "./auth.test-utils.js";

const t = setupTestApp();
const login = (email: string, password = PASSWORD, portal = "student") =>
  request(t.app).post("/auth/login").send({ email, password, portal });

describe("login (REQ-API-009)", () => {
  it("logs a student in to the student portal and sets secure cookies", async () => {
    const { email } = await createUser(t);
    const res = await login(email);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.expiresIn).toBe(900);
    const cookies = (res.headers["set-cookie"] as unknown as string[]).join("\n");
    expect(cookies).toMatch(/__Host-lms_rt_student=[^;]+;.*HttpOnly/);
    expect(cookies).toMatch(/__Host-lms_rt_student=.*Secure/);
    expect(cookies).toMatch(/__Host-lms_rt_student=.*SameSite=Strict/);
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });

  it("gives one generic answer for every failure reason", async () => {
    const { email } = await createUser(t);
    const unverified = await createUser(t, { verified: false });
    const blocked = await createUser(t);
    await t.db.user.update({ where: { id: blocked.user.id }, data: { status: "BLOCKED" } });
    const deleted = await createUser(t);
    await t.db.user.update({ where: { id: deleted.user.id }, data: { deletedAt: new Date() } });

    const answers = await Promise.all([
      login(email, "Wrong-Password-1"),
      login(uniqueEmail("nobody")),
      login(email, PASSWORD, "admin"),
      login(unverified.email),
      login(blocked.email),
      login(deleted.email),
    ]);
    for (const res of answers) {
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: "invalid_credentials" });
    }
  });

  it("not allowed: a student in the admin portal, staff in the student portal", async () => {
    const student = await createUser(t);
    expect((await login(student.email, PASSWORD, "admin")).status).toBe(401);
    const instructor = await createUser(t, { role: "INSTRUCTOR" });
    expect((await login(instructor.email, PASSWORD, "student")).status).toBe(401);
    expect((await login(instructor.email, PASSWORD, "admin")).status).toBe(401);
  });

  it("locks the account for 15 minutes after 5 wrong passwords and emails the owner", async () => {
    const { email, user } = await createUser(t);
    for (let i = 0; i < 5; i++) expect((await login(email, "Wrong-Password-1")).status).toBe(401);

    // Even the right password is refused while locked.
    expect((await login(email)).status).toBe(401);
    expect(t.mails.at(-1)?.to).toBe(email);
    expect(t.mails.at(-1)?.subject).toMatch(/locked/);
    expect(await t.db.auditLog.count({ where: { actorId: user.id, action: "ACCOUNT_LOCKED" } })).toBe(1);

    t.clock.now = new Date(Date.now() + 16 * 60 * 1000);
    expect((await login(email)).status).toBe(200);
  });

  it("a correct login resets the wrong-password count", async () => {
    const { email } = await createUser(t);
    for (let i = 0; i < 4; i++) await login(email, "Wrong-Password-1");
    expect((await login(email)).status).toBe(200);
    for (let i = 0; i < 4; i++) await login(email, "Wrong-Password-1");
    expect((await login(email)).status).toBe(200);
  });

  it("records failures in the audit log without the password", async () => {
    const { email, user } = await createUser(t);
    await login(email, "Secret-Guess-123");
    const entry = await t.db.auditLog.findFirstOrThrow({ where: { actorId: user.id, action: "LOGIN_FAILURE" } });
    expect(JSON.stringify(entry)).not.toContain("Secret-Guess-123");
  });

  it("rejects unknown fields and oversized passwords", async () => {
    const { email } = await createUser(t);
    expect((await request(t.app).post("/auth/login").send({ email, password: PASSWORD, portal: "student", role: "ADMIN" })).status).toBe(400);
    expect((await login(email, "x".repeat(200))).status).toBe(400);
  });
});

describe("login rate limit (REQ-GLB-SEC-003)", () => {
  const limited = setupTestApp({ LOGIN_PER_15MIN: "3" });
  it("limits tries per email", async () => {
    const { email } = await createUser(limited);
    for (let i = 0; i < 3; i++) {
      await request(limited.app).post("/auth/login").send({ email, password: "Wrong-Password-1", portal: "student" });
    }
    const res = await request(limited.app).post("/auth/login").send({ email, password: PASSWORD, portal: "student" });
    expect(res.status).toBe(429);
  });
});
