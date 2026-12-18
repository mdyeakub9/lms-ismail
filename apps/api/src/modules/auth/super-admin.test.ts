import { describe, expect, it } from "vitest";
import { RateLimiter } from "../../lib/rate-limit.js";
import { createRedis } from "../../lib/redis.js";
import { PASSWORD, setupTestApp, uniqueEmail } from "../../test/helpers.js";
import { createSuperAdmin } from "./auth.service.js";
import request from "supertest";

const t = setupTestApp();

describe("first Super Admin (REQ-API-015)", () => {
  it("creates a verified Super Admin who must set up 2FA, and refuses a second one by default", async () => {
    const redis = createRedis(t.env.REDIS_URL);
    const ctx = { env: t.env, db: t.db, redis, limiter: new RateLimiter(redis), mailer: { send: async () => {} }, now: () => new Date() };
    await t.db.user.updateMany({ where: { role: "SUPER_ADMIN" }, data: { deletedAt: new Date() } });

    const email = uniqueEmail("root");
    const id = await createSuperAdmin(ctx, { name: "Owner", email, password: PASSWORD, allowAdditional: false });
    expect(await t.db.auditLog.count({ where: { actorId: id, action: "SUPER_ADMIN_CREATED" } })).toBe(1);

    await expect(
      createSuperAdmin(ctx, { name: "Second", email: uniqueEmail("root"), password: PASSWORD, allowAdditional: false }),
    ).rejects.toThrow(/already exists/);

    const login = await request(t.app).post("/auth/login").send({ email, password: PASSWORD, portal: "admin" });
    expect(login.body.status).toBe("two_factor_setup_required");
    redis.disconnect();
  });
});
