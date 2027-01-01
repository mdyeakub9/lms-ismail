import type {
  CoursePaymentInfo,
  CoursePaymentState,
  Page,
  SendPaymentRequest,
  StudentPayment,
  StudentPaymentListQuery,
  StudentRegistrationInfo,
  StudentRegistrationState,
} from "@lms/shared";
import { HOUR } from "../../lib/rate-limit.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { isEnrolled } from "../enrollments/index.js";
import { getService, hasRegistration, latestRegistrationStatus } from "../registrations/index.js";
import {
  conflict,
  isUniqueViolation,
  notFound,
  partsOf,
  pendingKeyOf,
  studentPaymentSelect,
  toStudentPayment,
  transactionKeyOf,
} from "./payment-view.js";

// Student side of payments (REQ-API-041, 081, REQ-STU-040, 041, 080). Every query is
// bound to the logged-in student; another student's payment is "not found".

const publishedCourse = (courseId: string) => ({ id: courseId, deletedAt: null, status: "PUBLISHED" }) as const;

async function hasPending(ctx: AuthContext, studentId: string, courseId: string): Promise<boolean> {
  const row = await ctx.db.payment.findUnique({
    where: { pendingKey: pendingKeyOf(studentId, courseId) },
    select: { id: true },
  });
  return row !== null;
}

async function hasPendingRegistration(ctx: AuthContext, studentId: string): Promise<boolean> {
  const row = await ctx.db.payment.findUnique({ where: { registrationPendingKey: studentId }, select: { id: true } });
  return row !== null;
}

const activeMethods = (ctx: AuthContext) =>
  ctx.db.paymentMethod.findMany({
    where: { active: true },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { id: true, name: true, instructions: true },
  });

/** The registration service as this student sees it, with the way to pay for it alone (REQ-API-081). */
export async function registrationInfo(ctx: AuthContext, actor: AuthInfo): Promise<StudentRegistrationInfo> {
  const [service, registered, pending, status, methods] = await Promise.all([
    getService(ctx),
    hasRegistration(ctx.db, actor.userId),
    hasPendingRegistration(ctx, actor.userId),
    latestRegistrationStatus(ctx.db, actor.userId),
    activeMethods(ctx),
  ]);
  let state: StudentRegistrationState = "payable";
  if (registered) state = "registered";
  else if (pending) state = "pending";
  else if (!service.open || !service.priceMinor) state = "closed";
  const { priceMinor, description, currency } = service;
  return { state, status, description, priceMinor, currency, methods: state === "payable" ? methods : [] };
}

export async function coursePaymentInfo(ctx: AuthContext, actor: AuthInfo, courseId: string): Promise<CoursePaymentInfo> {
  const course = await ctx.db.course.findFirst({
    where: publishedCourse(courseId),
    select: { id: true, title: true, priceMinor: true },
  });
  if (!course) throw notFound();
  const [enrolled, pending, registration] = await Promise.all([
    isEnrolled(ctx.db, actor.userId, courseId),
    hasPending(ctx, actor.userId, courseId),
    registrationInfo(ctx, actor),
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
    methods: state === "payable" ? await activeMethods(ctx) : [],
    registrationPriceMinor: state === "payable" && registration.state === "payable" ? registration.priceMinor : null,
  };
}

/** The current price of the course part, or the reason why it cannot be bought. */
async function coursePart(ctx: AuthContext, studentId: string, courseId: string): Promise<number> {
  const course = await ctx.db.course.findFirst({ where: publishedCourse(courseId), select: { priceMinor: true } });
  if (!course) throw notFound();
  if (await isEnrolled(ctx.db, studentId, courseId)) throw conflict("already_enrolled");
  if (await hasPending(ctx, studentId, courseId)) throw conflict("payment_pending");
  if (!course.priceMinor) throw conflict("not_payable");
  return course.priceMinor;
}

/** The current price of the registration part, or the reason why it cannot be bought (REQ-API-081). */
async function registrationPart(ctx: AuthContext, studentId: string): Promise<number> {
  if (await hasRegistration(ctx.db, studentId)) throw conflict("already_registered");
  if (await hasPendingRegistration(ctx, studentId)) throw conflict("payment_pending");
  const service = await getService(ctx);
  if (!service.open || !service.priceMinor) throw conflict("registration_closed");
  return service.priceMinor;
}

export async function sendPayment(
  ctx: AuthContext,
  actor: AuthInfo,
  input: SendPaymentRequest,
  meta: RequestMeta,
): Promise<StudentPayment> {
  await ctx.limiter.hit({ name: "payment-send:user", max: ctx.env.PAYMENTS_PER_HOUR, windowMs: HOUR }, actor.userId);
  const { courseId, registration, methodId, transactionId } = input;
  const currency = ctx.env.PAYMENT_CURRENCY;
  // Always the prices from the database, never a number from the request.
  const courseAmountMinor = courseId ? await coursePart(ctx, actor.userId, courseId) : null;
  const registrationAmountMinor = registration ? await registrationPart(ctx, actor.userId) : null;
  const amountMinor = (courseAmountMinor ?? 0) + (registrationAmountMinor ?? 0);
  if (amountMinor !== input.seenPriceMinor || currency !== input.seenCurrency) throw conflict("price_changed");
  const method = await ctx.db.paymentMethod.findFirst({ where: { id: methodId, active: true }, select: { name: true } });
  if (!method) throw conflict("method_not_active");

  try {
    const row = await ctx.db.payment.create({
      data: {
        studentId: actor.userId,
        courseId: courseId ?? null,
        methodId,
        methodName: method.name,
        amountMinor,
        courseAmountMinor,
        registrationAmountMinor,
        currency,
        transactionId,
        createdAt: ctx.now(),
        pendingKey: courseId ? pendingKeyOf(actor.userId, courseId) : null,
        registrationPendingKey: registration ? actor.userId : null,
        transactionKey: transactionKeyOf(methodId, transactionId),
      },
      select: studentPaymentSelect,
    });
    await writeAudit(ctx.db, {
      action: "PAYMENT_SENT",
      actorId: actor.userId,
      meta,
      details: { paymentId: row.id, ...partsOf({ courseId, registrationAmountMinor }), amountMinor, currency },
    });
    return toStudentPayment(row);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // Unique columns: a second request at the same moment, or a used transaction ID.
    const waiting =
      (courseId !== undefined && (await hasPending(ctx, actor.userId, courseId))) ||
      (registration && (await hasPendingRegistration(ctx, actor.userId)));
    throw conflict(waiting ? "payment_pending" : "transaction_id_used");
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
  const before = await ctx.db.payment.findFirst({ where: own, select: { courseId: true, registrationAmountMinor: true } });
  if (!before) throw notFound();
  // The status check is part of the update: a confirm at the same moment cannot also win.
  const done = await ctx.db.payment.updateMany({
    where: { ...own, status: "PENDING" },
    data: { status: "CANCELLED", pendingKey: null, registrationPendingKey: null, transactionKey: null },
  });
  if (done.count === 0) throw conflict("invalid_status");
  await writeAudit(ctx.db, {
    action: "PAYMENT_CANCELLED",
    actorId: actor.userId,
    meta,
    details: { paymentId, ...partsOf(before) },
  });
  return toStudentPayment(await ctx.db.payment.findUniqueOrThrow({ where: { id: paymentId }, select: studentPaymentSelect }));
}
