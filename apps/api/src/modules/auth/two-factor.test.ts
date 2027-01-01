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
  it.each([["SUPER_ADMIN", "admin"], ["ADMIN", "admin"], ["INSTRUCTOR", "instructor"], ["STUDENT", "student"]] as const)(
    "%s logs in without 2FA, and may switch it on and off",
    async (role, portal) => {
      const { email, user } = await createUser(t, { role });
      const { accessToken } = await loginAs(t, email, portal);
      const setup = await post("/auth/2fa/setup", {}, accessToken);
      expect(setup.status).toBe(200);
      expect(setup.body.otpauthUri).toMatch(/^otpauth:\/\/totp\//);
      const secret: string = setup.body.secret;

      // The secret is encrypted at rest, and 2FA is not on before a correct code.
      const stored = await t.db.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(stored.totpPendingEnc).not.toContain(secret);
      expect((await post("/auth/2fa/confirm", { code: "000000" }, accessToken)).status).toBe(401);
      expect((await passwordStep(email, portal)).body.accessToken).toBeTruthy();

      const confirm = await post("/auth/2fa/confirm", { code: codeAt(t, secret) }, accessToken);
      expect(confirm.status).toBe(200);
      expect(confirm.body.recoveryCodes).toHaveLength(10);
      const me = await request(t.app).get("/auth/me").set("Authorization", `Bearer ${accessToken}`);
      expect(me.body.twoFactorEnabled).toBe(true);

      // The next login needs the code; the ticket is not an access token.
      const step1 = await passwordStep(email, portal);
      expect(step1.body.status).toBe("two_factor_required");
      expect(step1.body.accessToken).toBeUndefined();
      expect((await request(t.app).get("/auth/me").set("Authorization", `Bearer ${step1.body.ticket}`)).status).toBe(401);

      // Not allowed: switching off with a wrong password or a wrong code.
      expect((await post("/auth/2fa/disable", { password: "Wrong-Password-1", code: codeAt(t, secret, 1) }, accessToken)).status).toBe(401);
      expect((await post("/auth/2fa/disable", { password: PASSWORD, code: "000000" }, accessToken)).status).toBe(401);
      expect((await passwordStep(email, portal)).body.status).toBe("two_factor_required");

      expect((await post("/auth/2fa/disable", { password: PASSWORD, code: codeAt(t, secret, 1) }, accessToken)).status).toBe(200);
      expect((await passwordStep(email, portal)).body.accessToken).toBeTruthy();
      const actions = (await t.db.auditLog.findMany({ where: { actorId: user.id } })).map((e) => e.action);
      expect(actions).toEqual(expect.arrayContaining(["TWO_FACTOR_ENABLED", "TWO_FACTOR_DISABLED"]));
    },
  );

  it("not allowed: switching 2FA on or off without a login, or with a login ticket", async () => {
    const { email } = await createUser(t, { role: "ADMIN", totp: true });
    const { ticket } = (await passwordStep(email, "admin")).body;
    for (const token of [undefined, ticket as string]) {
      expect((await post("/auth/2fa/setup", {}, token)).status).toBe(401);
      expect((await post("/auth/2fa/confirm", { code: "000000" }, token)).status).toBe(401);
      expect((await post("/auth/2fa/disable", { password: PASSWORD, code: "000000" }, token)).status).toBe(401);
    }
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
    const { accessToken } = await loginAs(t, email, "admin");
    const { secret } = (await post("/auth/2fa/setup", {}, accessToken)).body;
    const done = await post("/auth/2fa/confirm", { code: codeAt(t, secret) }, accessToken);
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
});
