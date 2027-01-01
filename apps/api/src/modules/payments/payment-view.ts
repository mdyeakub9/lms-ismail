import type { AdminPayment, StudentPayment } from "@lms/shared";
import { HttpError } from "../../lib/errors.js";
import type { PaymentConflict } from "@lms/shared";
import type { Prisma } from "../../generated/prisma/client.js";

// Loading and shaping payment answers (REQ-API-041, 042).

export const notFound = () => new HttpError(404, "not_found");
export const conflict = (code: PaymentConflict) => new HttpError(409, code);

/** "One waiting payment per student and course", enforced by a unique column (REQ-API-040). */
export const pendingKeyOf = (studentId: string, courseId: string) => `${studentId}:${courseId}`;

/** Same method + same transaction ID, ignoring case and spaces, counts as the same payment (REQ-API-040). */
export const transactionKeyOf = (methodId: string, transactionId: string) =>
  `${methodId}:${transactionId.replace(/\s+/g, "").toUpperCase()}`;

/** What a payment holds, for the audit log. */
export const partsOf = (payment: { courseId?: string | null | undefined; registrationAmountMinor: number | null }) => ({
  ...(payment.courseId ? { courseId: payment.courseId } : {}),
  ...(payment.registrationAmountMinor !== null ? { registration: true } : {}),
});

/** True for Prisma's "unique value already exists" error. */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export const studentPaymentSelect = {
  id: true,
  amountMinor: true,
  courseAmountMinor: true,
  registrationAmountMinor: true,
  currency: true,
  methodName: true,
  transactionId: true,
  status: true,
  reason: true,
  createdAt: true,
  course: { select: { id: true, title: true } },
} satisfies Prisma.PaymentSelect;

export const adminPaymentSelect = {
  ...studentPaymentSelect,
  student: { select: { id: true, name: true, email: true } },
  decidedBy: { select: { id: true, name: true } },
  decidedAt: true,
  refundedBy: { select: { id: true, name: true } },
  refundedAt: true,
} satisfies Prisma.PaymentSelect;

type StudentRow = Prisma.PaymentGetPayload<{ select: typeof studentPaymentSelect }>;
type AdminRow = Prisma.PaymentGetPayload<{ select: typeof adminPaymentSelect }>;

export function toStudentPayment(row: StudentRow): StudentPayment {
  return {
    id: row.id,
    course: row.course,
    amountMinor: row.amountMinor,
    courseAmountMinor: row.courseAmountMinor,
    registrationAmountMinor: row.registrationAmountMinor,
    currency: row.currency,
    methodName: row.methodName,
    transactionId: row.transactionId,
    status: row.status,
    reason: row.reason,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toAdminPayment(row: AdminRow): AdminPayment {
  return {
    ...toStudentPayment(row),
    student: row.student,
    decidedBy: row.decidedBy,
    decidedAt: row.decidedAt?.toISOString() ?? null,
    refundedBy: row.refundedBy,
    refundedAt: row.refundedAt?.toISOString() ?? null,
  };
}
