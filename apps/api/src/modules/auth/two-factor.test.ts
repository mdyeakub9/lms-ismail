import request from "supertest";
import { describe, expect, it } from "vitest";
import { PASSWORD, setupTestApp } from "../../test/helpers.js";
import { codeAt, createUser, loginAs } from "./auth.test-utils.js";

const t = setupTestApp({ TWO_FACTOR_TRIES_PER_TICKET: "5" });
const post = (path: string, body: object, token?: string) => {
  const req = request(t.app).post(path);
  if (token) req.set("Authorization", `Bearer ${token}`);
  return req.send(body);
};
const passwordStep = (email: string, portal: string) => post("/auth/login", { email, password: PASSWORD, portal });

describe("two-factor authentication (REQ-API-012)", () => {
  it("staff must set up 2FA at first login before getting a session", async () => {
    const { email, user } = await createUser(t, { role: "ADMIN" });
    const step1 = await passwordStep(email, "admin");
    expect(step1.status).toBe(200);
    expect(step1.body.status).toBe("two_factor_setup_required");
    expect(step1.body.accessToken).toBeUndefined();
    const { ticket } = step1.body;

    // Not allowed: the ticket is not an access token.
    expect((await request(t.app).get("/auth/me").set("Authorization", `Bearer ${ticket}`)).status).toBe(401);

    const setup = await post("/auth/login/2fa-setup", { ticket });
    expect(setup.status).toBe(200);
    expect(setup.body.otpauthUri).toMatch(/^otpauth:\/\/totp\//);
    const secret: string = setup.body.secret;

    // The secret is encrypted at rest.
    const stored = await t.db.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.totpPendingEnc).not.toContain(secret);

    expect((await post("/auth/login/2fa-setup/confirm", { ticket, code: "000000" })).status).toBe(401);
    const done = await post("/auth/login/2fa-setup/confirm", { ticket, code: codeAt(t, secret) });
    expect(done.status).toBe(200);
    expect(done.body.accessToken).toBeTruthy();
    expect(done.body.recoveryCodes).toHaveLength(10);

    // The ticket cannot be used again.
    expect((await post("/auth/login/2fa-setup/confirm", { ticket, code: codeAt(t, secret, 1) })).status).toBe(401);

    const me = await request(t.app).get("/auth/me").set("Authorization", `Bearer ${done.body.accessToken}`);
    expect(me.body.twoFactorEnabled).toBe(true);
  });

  it("login with 2FA is two steps, and a code can never be used twice", async () => {
    const { email, totpSecret } = await createUser(t, { role: "INSTRUCTOR", totp: true });
    const step1 = await passwordStep(email, "instructor");
    expect(step1.body.status).toBe("two_factor_required");
    const code = codeAt(t, totpSecret ?? "");
    const ok = await post("/auth/login/2fa", { ticket: step1.body.ticket, code });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTruthy();

    const again = await passwordStep(email, "instructor");
    const replay = await post("/auth/login/2fa", { ticket: again.body.ticket, code });
    expect(replay.status).toBe(401);
  });

  it("recovery codes work once each", async () => {
    const { email } = await createUser(t, { role: "ADMIN" });
    const step1 = await passwordStep(email, "admin");
    const { secret } = (await post("/auth/login/2fa-setup", { ticket: step1.body.ticket })).body;
    const done = await post("/auth/login/2fa-setup/confirm", { ticket: step1.body.ticket, code: codeAt(t, secret) });
    const recovery: string = done.body.recoveryCodes[0];

    const a = await passwordStep(email, "admin");
    expect((await post("/auth/login/2fa", { ticket: a.body.ticket, recoveryCode: recovery })).status).toBe(200);
    const b = await passwordStep(email, "admin");
    expect((await post("/auth/login/2fa", { ticket: b.body.ticket, recoveryCode: recovery })).status).toBe(401);
  });

  it("limits code tries per ticket", async () => {
    const { email, totpSecret } = await createUser(t, { role: "ADMIN", totp: true });
    const { ticket } = (await passwordStep(email, "admin")).body;
    for (let i = 0; i < 5; i++) expect((await post("/auth/login/2fa", { ticket, code: "000000" })).status).toBe(401);
    expect((await post("/auth/login/2fa", { ticket, code: codeAt(t, totpSecret ?? "") })).status).toBe(429);
  });

  it("not allowed: a 2FA ticket after it expires (5 minutes)", async () => {
    const { email, totpSecret } = await createUser(t, { role: "ADMIN", totp: true });
    const { ticket } = (await passwordStep(email, "admin")).body;
    t.clock.now = new Date(t.clock.now.getTime() + 6 * 60 * 1000);
    expect((await post("/auth/login/2fa", { ticket, code: codeAt(t, totpSecret ?? "") })).status).toBe(401);
  });

  it("not allowed: an access token after 15 minutes", async () => {
    const { email } = await createUser(t);
    const { accessToken } = await loginAs(t, email);
    t.clock.now = new Date(t.clock.now.getTime() + 16 * 60 * 1000);
    expect((await request(t.app).get("/auth/me").set("Authorization", `Bearer ${accessToken}`)).status).toBe(401);
  });

  it("students may switch 2FA on and off", async () => {
    const { email } = await createUser(t);
    const { accessToken } = await loginAs(t, email);
    const setup = await post("/auth/2fa/setup", {}, accessToken);
    expect(setup.status).toBe(200);
    const confirm = await post("/auth/2fa/confirm", { code: codeAt(t, setup.body.secret) }, accessToken);
    expect(confirm.status).toBe(200);
    expect(confirm.body.recoveryCodes).toHaveLength(10);

    // Next login needs the code.
    expect((await passwordStep(email, "student")).body.status).toBe("two_factor_required");

    // Switching off needs the password and a fresh code.
    expect((await post("/auth/2fa/disable", { password: "Wrong-Password-1", code: codeAt(t, setup.body.secret, 1) }, accessToken)).status).toBe(401);
    expect((await post("/auth/2fa/disable", { password: PASSWORD, code: codeAt(t, setup.body.secret, 1) }, accessToken)).status).toBe(200);
    const login = await passwordStep(email, "student");
    expect(login.body.accessToken).toBeTruthy();
  });

  it("not allowed: staff switching 2FA off or using the student 2FA routes", async () => {
    const { email, totpSecret } = await createUser(t, { role: "ADMIN", totp: true });
    const step1 = await passwordStep(email, "admin");
    const done = await post("/auth/login/2fa", { ticket: step1.body.ticket, code: codeAt(t, totpSecret ?? "") });
    const token: string = done.body.accessToken;
    expect((await post("/auth/2fa/disable", { password: PASSWORD, code: codeAt(t, totpSecret ?? "", 1) }, token)).status).toBe(403);
    expect((await post("/auth/2fa/setup", {}, token)).status).toBe(403);
  });
});
