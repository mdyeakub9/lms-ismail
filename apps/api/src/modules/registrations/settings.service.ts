import type { RegistrationServiceSettings, UpdateRegistrationServiceRequest } from "@lms/shared";
import { MINUTE } from "../../lib/rate-limit.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";

// Price, description and "open or closed" of the service (REQ-API-080).

const ROW = { id: 1 } as const;

/** Same per-admin write limit as the other admin writes (REQ-API-016). */
export async function countAdminWrite(ctx: AuthContext, actor: AuthInfo): Promise<void> {
  await ctx.limiter.hit({ name: "admin-write:user", max: ctx.env.ADMIN_WRITES_PER_MINUTE, windowMs: MINUTE }, actor.userId);
}

export async function getService(ctx: AuthContext): Promise<RegistrationServiceSettings> {
  const row = await ctx.db.registrationService.findUnique({
    where: ROW,
    select: { priceMinor: true, description: true, open: true },
  });
  return { ...(row ?? { priceMinor: null, description: "", open: false }), currency: ctx.env.PAYMENT_CURRENCY };
}

export async function updateService(
  ctx: AuthContext,
  actor: AuthInfo,
  input: UpdateRegistrationServiceRequest,
  meta: RequestMeta,
): Promise<RegistrationServiceSettings> {
  await countAdminWrite(ctx, actor);
  const { priceMinor, description, open } = input;
  await ctx.db.$transaction(async (tx) => {
    // Locks the row, so the old price in the audit entry is the one this change replaced.
    await tx.registrationService.upsert({ where: ROW, create: ROW, update: { id: 1 } });
    const before = await tx.registrationService.findUniqueOrThrow({ where: ROW });
    const changed = [
      ...(before.priceMinor !== priceMinor ? ["price"] : []),
      ...(before.description !== description ? ["description"] : []),
      ...(before.open !== open ? ["open"] : []),
    ];
    if (changed.length === 0) return;
    await tx.registrationService.update({ where: ROW, data: { priceMinor, description, open } });
    await writeAudit(tx, {
      action: "REGISTRATION_SERVICE_CHANGED",
      actorId: actor.userId,
      meta,
      details: {
        changed: changed.join(","),
        oldPriceMinor: before.priceMinor ?? "not set",
        newPriceMinor: priceMinor ?? "not set",
        currency: ctx.env.PAYMENT_CURRENCY,
        open,
      },
    });
  });
  return getService(ctx);
}
