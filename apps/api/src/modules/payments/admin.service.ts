import type { AdminPayment, AdminPaymentListQuery, Page, RecordPaymentRequest } from "@lms/shared";
import { MINUTE } from "../../lib/rate-limit.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { writeAudit, type AuditAction } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { endEnrollment, enrollStudent, isEnrolled } from "../enrollments/index.js";
import { cancelRegistration, startRegistration } from "../registrations/index.js";
import {
  adminPaymentSelect,
  conflict,
  isUniqueViolation,
  notFound,
  partsOf,
  pendingKeyOf,
  toAdminPayment,
  transactionKeyOf,
} from "./payment-view.js";

// Admin side of payments (REQ-API-042, 043, 083, REQ-ADM-041 to 043, 080). A payment
// and what it pays for always change in one database transaction.

type Tx = Prisma.TransactionClient;

/** Same per-admin write limit as the other admin writes (REQ-API-016, 042). */
export async function countAdminWrite(ctx: AuthContext, actor: AuthInfo): Promise<void> {
  await ctx.limiter.hit({ name: "admin-write:user", max: ctx.env.ADMIN_WRITES_PER_MINUTE, windowMs: MINUTE }, actor.userId);
}

export async function listPayments(ctx: AuthContext, query: AdminPaymentListQuery): Promise<Page<AdminPayment>> {
  const q = query.q?.trim();
  const search: Prisma.PaymentWhereInput = q
    ? {
        OR: [
          { transactionId: { contains: q, mode: "insensitive" } },
          { student: { name: { contains: q, mode: "insensitive" } } },
          { student: { email: { contains: q.toLowerCase() } } },
        ],
      }
    : {};
  const { status } = query;
  const waiting: Prisma.PaymentWhereInput = { ...search, status: "PENDING" };
  const decided: Prisma.PaymentWhereInput = { ...search, status: status ?? { not: "PENDING" } };
  const [waitingTotal, decidedTotal] = await Promise.all([
    status && status !== "PENDING" ? 0 : ctx.db.payment.count({ where: waiting }),
    status === "PENDING" ? 0 : ctx.db.payment.count({ where: decided }),
  ]);

  // Waiting payments first, oldest first; then the others, newest first. One page can hold both.
  const skip = (query.page - 1) * query.pageSize;
  const waitingRows =
    skip < waitingTotal
      ? await ctx.db.payment.findMany({
          where: waiting,
          select: adminPaymentSelect,
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          skip,
          take: query.pageSize,
        })
      : [];
  const room = query.pageSize - waitingRows.length;
  const decidedRows =
    room > 0 && decidedTotal > 0
      ? await ctx.db.payment.findMany({
          where: decided,
          select: adminPaymentSelect,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: Math.max(0, skip - waitingTotal),
          take: room,
        })
      : [];
  return {
    items: [...waitingRows, ...decidedRows].map(toAdminPayment),
    total: waitingTotal + decidedTotal,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function getPayment(ctx: AuthContext, paymentId: string): Promise<AdminPayment> {
  const row = await ctx.db.payment.findUnique({ where: { id: paymentId }, select: adminPaymentSelect });
  if (!row) throw notFound();
  return toAdminPayment(row);
}

interface PaymentRef {
  id: string;
  studentId: string;
  courseId: string | null;
  registrationAmountMinor: number | null;
}

const refSelect = {
  id: true,
  studentId: true,
  courseId: true,
  registrationAmountMinor: true,
  amountMinor: true,
  currency: true,
} as const;

async function loadRef(ctx: AuthContext, paymentId: string) {
  const row = await ctx.db.payment.findUnique({
    where: { id: paymentId },
    select: refSelect,
  });
  if (!row) throw notFound();
  return row;
}

/**
 * The one place where a payment becomes CONFIRMED and gives everything that was
 * bought: the course, the registration, or both (REQ-API-043, 083). It does not depend on the provider: a gateway can call it
 * later with no deciding admin. Returns false when the student was already
 * enrolled in the course.
 */
async function confirmInTx(tx: Tx, payment: PaymentRef, by: { adminId: string | null; now: Date; meta: RequestMeta }): Promise<boolean> {
  const { adminId, now, meta } = by;
  const done = await tx.payment.updateMany({
    where: { id: payment.id, status: "PENDING" },
    data: { status: "CONFIRMED", decidedById: adminId, decidedAt: now, pendingKey: null, registrationPendingKey: null },
  });
  if (done.count === 0) throw conflict("invalid_status");
  const { id: paymentId, studentId, courseId } = payment;
  if (payment.registrationAmountMinor !== null) {
    const started = await startRegistration(tx, { studentId, paymentId, actorId: adminId, now, meta });
    // A second registration is never given: the payment stays waiting and can be rejected.
    if (!started) throw conflict("already_registered");
  }
  if (courseId === null) return true;
  return enrollStudent(tx, {
    studentId,
    courseId,
    source: "PAYMENT",
    actorId: adminId,
    now,
    meta,
  });
}

async function audit(
  ctx: AuthContext,
  actor: AuthInfo,
  action: AuditAction,
  payment: PaymentRef & { amountMinor: number; currency: string },
  meta: RequestMeta,
  reason?: string,
): Promise<void> {
  await writeAudit(ctx.db, {
    action,
    actorId: actor.userId,
    targetId: payment.studentId,
    meta,
    details: {
      paymentId: payment.id,
      ...partsOf(payment),
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      ...(reason ? { reason } : {}),
    },
  });
}

export async function confirmPayment(ctx: AuthContext, actor: AuthInfo, paymentId: string, meta: RequestMeta): Promise<AdminPayment> {
  await countAdminWrite(ctx, actor);
  const payment = await loadRef(ctx, paymentId);
  await ctx.db.$transaction((tx) => confirmInTx(tx, payment, { adminId: actor.userId, now: ctx.now(), meta }));
  await audit(ctx, actor, "PAYMENT_CONFIRMED", payment, meta);
  return getPayment(ctx, paymentId);
}

export async function rejectPayment(
  ctx: AuthContext,
  actor: AuthInfo,
  paymentId: string,
  reason: string,
  meta: RequestMeta,
): Promise<AdminPayment> {
  await countAdminWrite(ctx, actor);
  const payment = await loadRef(ctx, paymentId);
  const done = await ctx.db.payment.updateMany({
    where: { id: paymentId, status: "PENDING" },
    data: {
      status: "REJECTED",
      reason,
      decidedById: actor.userId,
      decidedAt: ctx.now(),
      pendingKey: null,
      registrationPendingKey: null,
      transactionKey: null,
    },
  });
  if (done.count === 0) throw conflict("invalid_status");
  await audit(ctx, actor, "PAYMENT_REJECTED", payment, meta, reason);
  return getPayment(ctx, paymentId);
}

export async function refundPayment(
  ctx: AuthContext,
  actor: AuthInfo,
  paymentId: string,
  reason: string,
  meta: RequestMeta,
): Promise<AdminPayment> {
  await countAdminWrite(ctx, actor);
  const payment = await loadRef(ctx, paymentId);
  const { studentId, courseId } = payment;
  const now = ctx.now();
  await ctx.db.$transaction(async (tx) => {
    const done = await tx.payment.updateMany({
      where: { id: paymentId, status: "CONFIRMED" },
      data: { status: "REFUNDED", reason, refundedById: actor.userId, refundedAt: now },
    });
    if (done.count === 0) throw conflict("invalid_status");
    if (payment.registrationAmountMinor !== null) {
      await cancelRegistration(tx, { studentId, paymentId, actorId: actor.userId, now, meta });
    }
    if (courseId === null) return;
    const stillPaid = await tx.payment.count({ where: { studentId, courseId, status: "CONFIRMED" } });
    if (stillPaid === 0) await endEnrollment(tx, { studentId, courseId, actorId: actor.userId, now, meta });
  });
  await audit(ctx, actor, "PAYMENT_REFUNDED", payment, meta, reason);
  return getPayment(ctx, paymentId);
}

/** A payment received outside the portal: stored and confirmed in one step (REQ-ADM-043). */
export async function recordPayment(
  ctx: AuthContext,
  actor: AuthInfo,
  input: RecordPaymentRequest,
  meta: RequestMeta,
): Promise<AdminPayment> {
  await countAdminWrite(ctx, actor);
  const { studentId, courseId, methodId, amountMinor, transactionId } = input;
  const [student, course, method] = await Promise.all([
    ctx.db.user.findFirst({ where: { id: studentId, role: "STUDENT", deletedAt: null }, select: { id: true } }),
    ctx.db.course.findFirst({ where: { id: courseId, deletedAt: null }, select: { status: true } }),
    ctx.db.paymentMethod.findFirst({ where: { id: methodId, active: true }, select: { name: true } }),
  ]);
  if (!student || !course) throw notFound();
  if (course.status !== "PUBLISHED") throw conflict("course_not_published");
  if (!method) throw conflict("method_not_active");
  if (await isEnrolled(ctx.db, studentId, courseId)) throw conflict("already_enrolled");

  const now = ctx.now();
  const pendingKey = pendingKeyOf(studentId, courseId);
  let payment;
  try {
    payment = await ctx.db.$transaction(async (tx) => {
      const row = await tx.payment.create({
        data: {
          studentId,
          courseId,
          methodId,
          methodName: method.name,
          amountMinor,
          courseAmountMinor: amountMinor,
          currency: ctx.env.PAYMENT_CURRENCY,
          transactionId: transactionId ?? null,
          createdAt: now,
          // Held for a moment, so a waiting payment of the student blocks this one.
          pendingKey,
          transactionKey: transactionId ? transactionKeyOf(methodId, transactionId) : null,
        },
        select: refSelect,
      });
      // False when another request enrolled the student after the check above: nothing is stored then.
      const enrolled = await confirmInTx(tx, row, { adminId: actor.userId, now, meta });
      if (!enrolled) throw conflict("already_enrolled");
      return row;
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const waiting = await ctx.db.payment.findUnique({ where: { pendingKey }, select: { id: true } });
    if (waiting) throw conflict("payment_pending");
    // The other request may have finished in between: then the student is enrolled now.
    throw conflict((await isEnrolled(ctx.db, studentId, courseId)) ? "already_enrolled" : "transaction_id_used");
  }
  await audit(ctx, actor, "PAYMENT_RECORDED", payment, meta);
  return getPayment(ctx, payment.id);
}
