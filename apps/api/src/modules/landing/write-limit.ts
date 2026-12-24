import { MINUTE } from "../../lib/rate-limit.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";

/** The same per-admin write limit as all admin writes (REQ-API-016, 031). */
export async function countWrite(ctx: AuthContext, actor: AuthInfo): Promise<void> {
  await ctx.limiter.hit({ name: "admin-write:user", max: ctx.env.ADMIN_WRITES_PER_MINUTE, windowMs: MINUTE }, actor.userId);
}
