import type {
  CoursePrice,
  CreatePaymentMethodRequest,
  PaymentMethodItem,
  UpdatePaymentMethodRequest,
} from "@lms/shared";
import type { RequestMeta } from "../../lib/request-meta.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { countAdminWrite } from "./admin.service.js";
import { conflict, notFound } from "./payment-view.js";

// Course prices and payment methods (REQ-API-044, REQ-ADM-040, 044).

export async function getPrice(ctx: AuthContext, courseId: string): Promise<CoursePrice> {
  const course = await ctx.db.course.findFirst({ where: { id: courseId, deletedAt: null }, select: { priceMinor: true } });
  if (!course) throw notFound();
  return { priceMinor: course.priceMinor, currency: ctx.env.PAYMENT_CURRENCY };
}

export async function setPrice(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  priceMinor: number | null,
  meta: RequestMeta,
): Promise<CoursePrice> {
  await countAdminWrite(ctx, actor);
  const before = await getPrice(ctx, courseId);
  if (before.priceMinor === priceMinor) return before;
  await ctx.db.course.updateMany({ where: { id: courseId, deletedAt: null }, data: { priceMinor } });
  await writeAudit(ctx.db, {
    action: "COURSE_PRICE_CHANGED",
    actorId: actor.userId,
    meta,
    details: {
      courseId,
      oldPriceMinor: before.priceMinor ?? "not set",
      newPriceMinor: priceMinor ?? "not set",
      currency: before.currency,
    },
  });
  return { ...before, priceMinor };
}

export async function listMethods(ctx: AuthContext): Promise<{ items: PaymentMethodItem[] }> {
  const items = await ctx.db.paymentMethod.findMany({
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { id: true, name: true, instructions: true, active: true },
    take: 200,
  });
  return { items };
}

/** The audit entry names the method only by ID: instructions can hold account numbers (REQ-API-045). */
async function auditMethod(
  ctx: AuthContext,
  actor: AuthInfo,
  action: "PAYMENT_METHOD_CREATED" | "PAYMENT_METHOD_UPDATED" | "PAYMENT_METHODS_REORDERED",
  meta: RequestMeta,
  details?: Record<string, string | boolean>,
): Promise<void> {
  await writeAudit(ctx.db, { action, actorId: actor.userId, meta, ...(details ? { details } : {}) });
}

export async function createMethod(
  ctx: AuthContext,
  actor: AuthInfo,
  input: CreatePaymentMethodRequest,
  meta: RequestMeta,
): Promise<{ items: PaymentMethodItem[] }> {
  await countAdminWrite(ctx, actor);
  const count = await ctx.db.paymentMethod.count();
  if (count >= ctx.env.PAYMENT_MAX_METHODS) throw conflict("limit_reached");
  const row = await ctx.db.paymentMethod.create({ data: { ...input, position: count }, select: { id: true } });
  await auditMethod(ctx, actor, "PAYMENT_METHOD_CREATED", meta, { methodId: row.id });
  return listMethods(ctx);
}

export async function updateMethod(
  ctx: AuthContext,
  actor: AuthInfo,
  methodId: string,
  input: UpdatePaymentMethodRequest,
  meta: RequestMeta,
): Promise<{ items: PaymentMethodItem[] }> {
  await countAdminWrite(ctx, actor);
  const { name, instructions, active } = input;
  const done = await ctx.db.paymentMethod.updateMany({
    where: { id: methodId },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(instructions !== undefined ? { instructions } : {}),
      ...(active !== undefined ? { active } : {}),
    },
  });
  if (done.count === 0) throw notFound();
  await auditMethod(ctx, actor, "PAYMENT_METHOD_UPDATED", meta, {
    methodId,
    changed: Object.keys(input).sort().join(","),
    ...(active !== undefined ? { active } : {}),
  });
  return listMethods(ctx);
}

/** Takes the complete list in the new order; missing, extra or repeated IDs are refused. */
export async function reorderMethods(
  ctx: AuthContext,
  actor: AuthInfo,
  methodIds: string[],
  meta: RequestMeta,
): Promise<{ items: PaymentMethodItem[] }> {
  await countAdminWrite(ctx, actor);
  await ctx.db.$transaction(async (tx) => {
    const existing = new Set((await tx.paymentMethod.findMany({ select: { id: true } })).map((m) => m.id));
    const complete =
      methodIds.length === existing.size &&
      new Set(methodIds).size === methodIds.length &&
      methodIds.every((id) => existing.has(id));
    if (!complete) throw conflict("invalid_order");
    for (const [position, id] of methodIds.entries()) await tx.paymentMethod.update({ where: { id }, data: { position } });
  });
  await auditMethod(ctx, actor, "PAYMENT_METHODS_REORDERED", meta);
  return listMethods(ctx);
}
