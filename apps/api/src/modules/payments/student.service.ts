import type {
  CoursePaymentInfo,
  CoursePaymentState,
  Page,
  SendPaymentRequest,
  StudentPayment,
  StudentPaymentListQuery,
} from "@lms/shared";
import { HOUR } from "../../lib/rate-limit.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { isEnrolled } from "../enrollments/index.js";
import {
  conflict,
  isUniqueViolation,
  notFound,
  pendingKeyOf,
  studentPaymentSelect,
  toStudentPayment,
  transactionKeyOf,
} from "./payment-view.js";

// Student side of payments (REQ-API-041, REQ-STU-040, 041). Every query is
// bound to the logged-in student; another student's payment is "not found".

const publishedCourse = (courseId: string) => ({ id: courseId, deletedAt: null, status: "PUBLISHED" }) as const;

async function hasPending(ctx: AuthContext, studentId: string, courseId: string): Promise<boolean> {
  const row = await ctx.db.payment.findUnique({
    where: { pendingKey: pendingKeyOf(studentId, courseId) },
    select: { id: true },
  });
  return row !== null;
}

export async function coursePaymentInfo(ctx: AuthContext, actor: AuthInfo, courseId: string): Promise<CoursePaymentInfo> {
  const course = await ctx.db.course.findFirst({
    where: publishedCourse(courseId),
    select: { id: true, title: true, priceMinor: true },
  });
  if (!course) throw notFound();
  const [enrolled, pending, methods] = await Promise.all([
    isEnrolled(ctx.db, actor.userId, courseId),
    hasPending(ctx, actor.userId, courseId),
    ctx.db.paymentMethod.findMany({
      where: { active: true },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      select: { id: true, name: true, instructions: true },
    }),
  ]);
  let state: CoursePaymentState = "payable";
  if (enrolled) state = "enrolled";
  else if (pending) state = "pending";
  else if (course.priceMinor === null) state = "no_price";
  else if (course.priceMinor === 0) state = "free";
  return {
    course: { id: course.id, title: course.title },
    priceMinor: course.priceMinor,
    currency: ctx.env.PAYMENT_CURRENCY,
    state,
    // The instructions are only needed when there is something to pay.
    methods: state === "payable" ? methods : [],
  };
}

export async function sendPayment(
  ctx: AuthContext,
  actor: AuthInfo,
  input: SendPaymentRequest,
  meta: RequestMeta,
): Promise<StudentPayment> {
  await ctx.limiter.hit({ name: "payment-send:user", max: ctx.env.PAYMENTS_PER_HOUR, windowMs: HOUR }, actor.userId);
  const { courseId, methodId, transactionId } = input;
  const currency = ctx.env.PAYMENT_CURRENCY;
  const course = await ctx.db.course.findFirst({ where: publishedCourse(courseId), select: { priceMinor: true } });
  if (!course) throw notFound();
  if (await isEnrolled(ctx.db, actor.userId, courseId)) throw conflict("already_enrolled");
  if (await hasPending(ctx, actor.userId, courseId)) throw conflict("payment_pending");
  if (!course.priceMinor) throw conflict("not_payable");
  if (course.priceMinor !== input.seenPriceMinor || currency !== input.seenCurrency) throw conflict("price_changed");
  const method = await ctx.db.paymentMethod.findFirst({ where: { id: methodId, active: true }, select: { name: true } });
  if (!method) throw conflict("method_not_active");

  try {
    const row = await ctx.db.payment.create({
      data: {
        studentId: actor.userId,
        courseId,
        methodId,
        methodName: method.name,
        // Always the price from the database, never a number from the request.
        amountMinor: course.priceMinor,
        currency,
        transactionId,
        createdAt: ctx.now(),
        pendingKey: pendingKeyOf(actor.userId, courseId),
        transactionKey: transactionKeyOf(methodId, transactionId),
      },
      select: studentPaymentSelect,
    });
    await writeAudit(ctx.db, {
      action: "PAYMENT_SENT",
      actorId: actor.userId,
      meta,
      details: { paymentId: row.id, courseId, amountMinor: row.amountMinor, currency },
    });
    return toStudentPayment(row);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // Two unique columns: a second request at the same moment, or a used transaction ID.
    throw conflict((await hasPending(ctx, actor.userId, courseId)) ? "payment_pending" : "transaction_id_used");
  }
}

export async function listOwnPayments(
  ctx: AuthContext,
  actor: AuthInfo,
  query: StudentPaymentListQuery,
): Promise<Page<StudentPayment>> {
  const where = { studentId: actor.userId };
  const [total, rows] = await Promise.all([
    ctx.db.payment.count({ where }),
    ctx.db.payment.findMany({
      where,
      select: studentPaymentSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { items: rows.map(toStudentPayment), total, page: query.page, pageSize: query.pageSize };
}

export async function cancelOwnPayment(
  ctx: AuthContext,
  actor: AuthInfo,
  paymentId: string,
  meta: RequestMeta,
): Promise<StudentPayment> {
  const own = { id: paymentId, studentId: actor.userId };
  const before = await ctx.db.payment.findFirst({ where: own, select: { courseId: true } });
  if (!before) throw notFound();
  // The status check is part of the update: a confirm at the same moment cannot also win.
  const done = await ctx.db.payment.updateMany({
    where: { ...own, status: "PENDING" },
    data: { status: "CANCELLED", pendingKey: null, transactionKey: null },
  });
  if (done.count === 0) throw conflict("invalid_status");
  await writeAudit(ctx.db, {
    action: "PAYMENT_CANCELLED",
    actorId: actor.userId,
    meta,
    details: { paymentId, courseId: before.courseId },
  });
  return toStudentPayment(await ctx.db.payment.findUniqueOrThrow({ where: { id: paymentId }, select: studentPaymentSelect }));
}
