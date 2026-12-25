import request from "supertest";
import { describe, expect, it } from "vitest";
import { PASSWORD, setupTestApp, tokenFromMail, uniqueEmail } from "../../test/helpers.js";
import { as, createAccount, loggedIn } from "../../test/accounts.js";

const t = setupTestApp({ IMPORT_MAX_ROWS: "5" });

const login = (email: string, portal = "student") =>
  request(t.app).post("/auth/login").send({ email, password: PASSWORD, portal });

describe("admin API access (REQ-API-016)", () => {
  const routes: [string, string][] = [
    ["get", "/admin/dashboard"],
    ["get", "/admin/users?role=STUDENT"],
    ["post", "/admin/users"],
    ["get", "/admin/users/00000000-0000-4000-8000-000000000000"],
    ["post", "/admin/users/00000000-0000-4000-8000-000000000000/block"],
    ["post", "/admin/users/00000000-0000-4000-8000-000000000000/unblock"],
    ["post", "/admin/users/00000000-0000-4000-8000-000000000000/resend-invite"],
    ["post", "/admin/students/import"],
    ["get", "/admin/audit-logs"],
  ];

  it("not allowed: without a login every admin route answers 401", async () => {
    for (const [method, path] of routes) {
      const res = method === "get" ? await request(t.app).get(path) : await request(t.app).post(path).send({});
      expect(res.status, path).toBe(401);
    }
  });

  it("not allowed: students and instructors get 403 on every admin route", async () => {
    for (const role of ["STUDENT", "INSTRUCTOR"] as const) {
      const { token } = await loggedIn(t, role);
      for (const [method, path] of routes) {
        const api = as(t, token);
        const res = method === "get" ? await api.get(path) : await api.post(path, {});
        expect(res.status, `${role} ${path}`).toBe(403);
      }
    }
  });

  it("not allowed: an Admin cannot see the audit log", async () => {
    const { token } = await loggedIn(t, "ADMIN");
    expect((await as(t, token).get("/admin/audit-logs")).status).toBe(403);
  });

  it("not allowed: an Admin cannot list, see, add or block admins or Super Admins", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const api = as(t, admin.token);
    const other = await createAccount(t, "ADMIN");
    const sup = await createAccount(t, "SUPER_ADMIN");

    expect((await api.get("/admin/users?role=ADMIN")).status).toBe(404);
    expect((await api.post("/admin/users", { role: "ADMIN", name: "X", email: uniqueEmail() })).status).toBe(404);
    for (const id of [other.user.id, sup.user.id, admin.user.id]) {
      expect((await api.get(`/admin/users/${id}`)).status).toBe(404);
      expect((await api.post(`/admin/users/${id}/block`)).status).toBe(404);
    }
    // The role field cannot be SUPER_ADMIN at all.
    expect((await api.post("/admin/users", { role: "SUPER_ADMIN", name: "X", email: uniqueEmail() })).status).toBe(400);
  });

  it("not allowed: a Super Admin cannot block themselves or another Super Admin", async () => {
    const sup = await loggedIn(t, "SUPER_ADMIN");
    const other = await createAccount(t, "SUPER_ADMIN");
    const api = as(t, sup.token);
    expect((await api.post(`/admin/users/${sup.user.id}/block`)).status).toBe(404);
    expect((await api.post(`/admin/users/${other.user.id}/block`)).status).toBe(404);
  });

  it("rejects bad input: unknown fields, bad ids and bad filters", async () => {
    const { token } = await loggedIn(t, "ADMIN");
    const api = as(t, token);
    expect((await api.get("/admin/users/not-a-uuid")).status).toBe(400);
    expect((await api.get("/admin/users?role=STUDENT&pageSize=500")).status).toBe(400);
    expect((await api.get("/admin/users?role=STUDENT&sort=password_hash")).status).toBe(400);
    expect((await api.post("/admin/users", { role: "STUDENT", name: "A", email: uniqueEmail(), password: "x" })).status).toBe(400);
    expect((await api.post("/admin/users/00000000-0000-4000-8000-000000000000/block", { reason: "x".repeat(501) })).status).toBe(400);
  });
});

describe("invitations (REQ-ADM-016, REQ-API-017)", () => {
  it("an admin adds a student, who sets a password through the emailed link and can then log in", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const email = uniqueEmail("invited");
    const res = await as(t, admin.token).post("/admin/users", { role: "STUDENT", name: "New Student", email: email.toUpperCase() });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ email, role: "STUDENT", status: "invited", emailVerified: false });
    expect(Object.keys(res.body).sort()).toEqual(
      ["createdAt", "email", "emailVerified", "id", "name", "role", "status", "twoFactorEnabled"].sort(),
    );

    const mail = t.mails.find((m) => m.to === email);
    expect(mail?.text).toContain("https://app.example.com/set-password#token=");

    // Not allowed: an invited account cannot log in or ask for a reset before setting its password.
    expect((await login(email)).status).toBe(401);
    t.mails.length = 0;
    await request(t.app).post("/auth/password/forgot").send({ email });
    expect(t.mails).toHaveLength(0);

    const token = tokenFromMail([mail!], email);
    expect((await request(t.app).post("/auth/password/set").send({ token, password: "password123" })).status).toBe(400);
    const set = await request(t.app).post("/auth/password/set").send({ token, password: PASSWORD });
    expect(set.status).toBe(200);
    // Single use.
    expect((await request(t.app).post("/auth/password/set").send({ token, password: PASSWORD })).status).toBe(400);

    expect((await login(email)).status).toBe(200);
    const stored = await t.db.user.findUniqueOrThrow({ where: { email } });
    expect(stored.emailVerifiedAt).not.toBeNull();

    const audit = await t.db.auditLog.findFirst({ where: { action: "USER_INVITED", targetId: stored.id } });
    expect(audit?.actorId).toBe(admin.user.id);
    expect(await t.db.auditLog.count({ where: { action: "PASSWORD_SET", actorId: stored.id } })).toBe(1);
  });

  it("instructor and admin invitations link to their own portals; staff still set up 2FA", async () => {
    const sup = await loggedIn(t, "SUPER_ADMIN");
    const instructor = uniqueEmail("teacher");
    const admin = uniqueEmail("admin");
    expect((await as(t, sup.token).post("/admin/users", { role: "INSTRUCTOR", name: "T", email: instructor })).status).toBe(201);
    expect((await as(t, sup.token).post("/admin/users", { role: "ADMIN", name: "A", email: admin })).status).toBe(201);
    expect(t.mails.find((m) => m.to === instructor)?.text).toContain("https://teach.example.com/set-password#token=");
    expect(t.mails.find((m) => m.to === admin)?.text).toContain("https://admin.example.com/set-password#token=");

    const token = tokenFromMail(t.mails, admin);
    expect((await request(t.app).post("/auth/password/set").send({ token, password: PASSWORD })).status).toBe(200);
    const step1 = await login(admin, "admin");
    expect(step1.body.status).toBe("two_factor_setup_required");
  });

  it("an email that already has an account is refused", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const existing = await createAccount(t, "STUDENT");
    const res = await as(t, admin.token).post("/admin/users", { role: "STUDENT", name: "Dup", email: existing.email });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: "email_taken" });
  });

  it("re-sending an invite cancels the older link; not allowed once the password is set", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const api = as(t, admin.token);
    const email = uniqueEmail("resend");
    const created = await api.post("/admin/users", { role: "STUDENT", name: "R", email });
    const first = tokenFromMail(t.mails, email);
    expect((await api.post(`/admin/users/${created.body.id}/resend-invite`)).status).toBe(202);
    const second = tokenFromMail(t.mails, email);
    expect(second).not.toBe(first);

    expect((await request(t.app).post("/auth/password/set").send({ token: first, password: PASSWORD })).status).toBe(400);
    expect((await request(t.app).post("/auth/password/set").send({ token: second, password: PASSWORD })).status).toBe(200);
    expect((await api.post(`/admin/users/${created.body.id}/resend-invite`)).status).toBe(409);
  });

  it("an unknown or expired set-password token gets the same answer", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const email = uniqueEmail("expire");
    await as(t, admin.token).post("/admin/users", { role: "STUDENT", name: "E", email });
    const token = tokenFromMail(t.mails, email);
    t.clock.now = new Date(t.clock.now.getTime() + 73 * 60 * 60 * 1000);
    const expired = await request(t.app).post("/auth/password/set").send({ token, password: PASSWORD });
    const unknown = await request(t.app).post("/auth/password/set").send({ token: "x".repeat(43), password: PASSWORD });
    expect(expired.status).toBe(400);
    expect(expired.body).toEqual(unknown.body);
  });
});

describe("block and unblock (REQ-ADM-019)", () => {
  it("blocking logs the person out everywhere at once and stops login; unblock lets them back", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const student = await loggedIn(t, "STUDENT");
    expect((await as(t, student.token).get("/auth/me")).status).toBe(200);

    const blocked = await as(t, admin.token).post(`/admin/users/${student.user.id}/block`, { reason: "unpaid fees" });
    expect(blocked.status).toBe(200);
    expect(blocked.body.status).toBe("blocked");
    expect((await as(t, student.token).get("/auth/me")).status).toBe(401);
    expect(await t.db.userSession.count({ where: { userId: student.user.id, revokedAt: null } })).toBe(0);
    expect((await login(student.email)).status).toBe(401);

    const entry = await t.db.auditLog.findFirstOrThrow({ where: { action: "USER_BLOCKED", targetId: student.user.id } });
    expect(entry.actorId).toBe(admin.user.id);
    expect(entry.meta).toEqual({ reason: "unpaid fees" });
    expect(entry.userAgent).toBe("api-test");

    const unblocked = await as(t, admin.token).post(`/admin/users/${student.user.id}/unblock`);
    expect(unblocked.body.status).toBe("active");
    expect((await login(student.email)).status).toBe(200);
  });

  it("a Super Admin can block an Admin, who loses access at once", async () => {
    const sup = await loggedIn(t, "SUPER_ADMIN");
    const admin = await loggedIn(t, "ADMIN");
    expect((await as(t, sup.token).post(`/admin/users/${admin.user.id}/block`)).status).toBe(200);
    expect((await as(t, admin.token).get("/admin/dashboard")).status).toBe(401);
  });
});

describe("lists, details and dashboard (REQ-ADM-014, 015, 018)", () => {
  it("searches by name or email, filters by status and pages, without sensitive fields", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const api = as(t, admin.token);
    const tag = `zq${Date.now()}`;
    const a = await createAccount(t, "STUDENT", { name: `Alpha ${tag}` });
    const b = await createAccount(t, "STUDENT", { email: uniqueEmail(tag) });
    await as(t, admin.token).post(`/admin/users/${b.user.id}/block`);
    await createAccount(t, "INSTRUCTOR", { name: `Teacher ${tag}` });

    const all = await api.get(`/admin/users?role=STUDENT&q=${tag.toUpperCase()}`);
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(2);
    expect(all.body.items.map((u: { id: string }) => u.id).sort()).toEqual([a.user.id, b.user.id].sort());
    const text = JSON.stringify(all.body);
    for (const secret of ["passwordHash", "password_hash", "totp", "failedLogin", "lockedUntil", "$argon2"]) {
      expect(text).not.toContain(secret);
    }

    const blocked = await api.get(`/admin/users?role=STUDENT&q=${tag}&status=blocked`);
    expect(blocked.body.items.map((u: { id: string }) => u.id)).toEqual([b.user.id]);

    const paged = await api.get(`/admin/users?role=STUDENT&q=${tag}&pageSize=1&page=2`);
    expect(paged.body).toMatchObject({ total: 2, page: 2, pageSize: 1 });
    expect(paged.body.items).toHaveLength(1);

    const instructors = await api.get(`/admin/users?role=INSTRUCTOR&q=${tag}`);
    expect(instructors.body.total).toBe(1);

    const detail = await api.get(`/admin/users/${a.user.id}`);
    expect(detail.body).toMatchObject({ id: a.user.id, status: "active", role: "STUDENT" });
  });

  it("the dashboard counts students and instructors by status", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const before = (await as(t, admin.token).get("/admin/dashboard")).body;
    await createAccount(t, "STUDENT");
    await as(t, admin.token).post("/admin/users", { role: "INSTRUCTOR", name: "I", email: uniqueEmail() });
    const after = (await as(t, admin.token).get("/admin/dashboard")).body;
    expect(after.students.active).toBe(before.students.active + 1);
    expect(after.instructors.invited).toBe(before.instructors.invited + 1);
    expect(Object.keys(after).sort()).toEqual(["courses", "instructors", "payments", "students", "trend"]);
    // REQ-API-028: 30 days, today last, numbers only.
    expect(after.trend).toHaveLength(30);
    expect(Object.keys(after.trend[29]).sort()).toEqual(["date", "incomeMinor", "newStudents"]);
    expect(after.trend[29].newStudents).toBe(before.trend[29].newStudents + 1);
  });
});

describe("CSV import (REQ-ADM-017, REQ-API-018)", () => {
  it("creates students, skips existing and repeated emails, and emails each new student", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const existing = await createAccount(t, "STUDENT");
    const one = uniqueEmail("csv");
    const two = uniqueEmail("csv");
    const csv = `\uFEFFname,email\r\nOne,${one}\r\n"Two, Jr.",${two.toUpperCase()}\r\nAgain,${one}\r\nOld,${existing.email}\r\n\r\n`;
    const res = await as(t, admin.token).post("/admin/students/import", { csv });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      created: 2,
      skipped: [
        { line: 4, email: one, reason: "duplicate" },
        { line: 5, email: existing.email, reason: "exists" },
      ],
    });
    const two_ = await t.db.user.findUniqueOrThrow({ where: { email: two } });
    expect(two_).toMatchObject({ name: "Two, Jr.", role: "STUDENT", passwordHash: null });
    expect(t.mails.filter((m) => m.to === one || m.to === two)).toHaveLength(2);
    expect(await t.db.auditLog.count({ where: { action: "STUDENTS_IMPORTED", actorId: admin.user.id } })).toBe(1);
  });

  it("creates nobody when any row is wrong, and lists every wrong row", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const good = uniqueEmail("csvgood");
    const csv = `name,email\nGood,${good}\n,${uniqueEmail()}\nBad,not-an-email\nToo,many,${uniqueEmail()}\n`;
    const res = await as(t, admin.token).post("/admin/students/import", { csv });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: "invalid_rows",
      rows: [
        { line: 3, reason: "invalid_name" },
        { line: 4, reason: "invalid_email" },
        { line: 5, reason: "wrong_columns" },
      ],
    });
    expect(await t.db.user.count({ where: { email: good } })).toBe(0);
  });

  it("not allowed: a wrong header, binary content, too many rows, or a body over 1 MB", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const api = as(t, admin.token);
    expect((await api.post("/admin/students/import", { csv: "email,name\na@b.co,A\n" })).body.rows).toEqual([{ line: 1, reason: "wrong_columns" }]);
    expect((await api.post("/admin/students/import", { csv: "name,email\nA\u0000,a@b.co\n" })).status).toBe(400);
    const rows = Array.from({ length: 6 }, (_, i) => `S${i},${uniqueEmail()}`).join("\n");
    expect((await api.post("/admin/students/import", { csv: `name,email\n${rows}` })).body.rows).toEqual([{ line: 7, reason: "too_many_rows" }]);
    const big = await api.post("/admin/students/import", { csv: "x".repeat(1_100_000) });
    expect(big.status).toBe(413);
    expect((await api.post("/admin/students/import", { csv: "name,email\nA,a@b.co", extra: 1 })).status).toBe(400);
  });

  it("not allowed: a large body without a login is refused before it is read", async () => {
    const res = await request(t.app).post("/admin/students/import").send({ csv: "x".repeat(500_000) });
    expect(res.status).toBe(401);
  });
});

describe("audit log viewer (REQ-ADM-020)", () => {
  it("shows a Super Admin who did what to whom, filtered by person and action", async () => {
    const sup = await loggedIn(t, "SUPER_ADMIN");
    const target = await createAccount(t, "STUDENT", { name: "Target Person" });
    await as(t, sup.token).post(`/admin/users/${target.user.id}/block`, { reason: "test" });

    const res = await as(t, sup.token).get(`/admin/audit-logs?userId=${target.user.id}&action=USER_BLOCKED`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.items[0]).toMatchObject({
      action: "USER_BLOCKED",
      actor: { id: sup.user.id, email: sup.email },
      target: { id: target.user.id, name: "Target Person" },
      details: { reason: "test" },
    });

    const future = new Date(Date.now() + 3_600_000).toISOString();
    const none = await as(t, sup.token).get(`/admin/audit-logs?userId=${target.user.id}&from=${encodeURIComponent(future)}`);
    expect(none.body.total).toBe(0);
    expect((await as(t, sup.token).get("/admin/audit-logs?action=DROP_TABLE")).status).toBe(400);
  });
});
