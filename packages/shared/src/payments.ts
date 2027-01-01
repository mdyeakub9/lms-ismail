import { z } from "zod";
import { UuidSchema } from "./admin.ts";
import { COURSE_TEXT_LIMITS } from "./courses.ts";
import { multiLine, singleLine } from "./text.ts";

// Request and response shapes for payments (REQ-API-040 to 045, REQ-ADM-040
// to 044, REQ-STU-040 to 041). All request objects are strict
// (REQ-GLB-SEC-006). Amounts are whole numbers in the smallest unit of the
// currency ("minor"), so there is never a rounding error.

export const PaymentStatusSchema = z.enum(["PENDING", "CONFIRMED", "REJECTED", "CANCELLED", "REFUNDED"]);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

export const PRICE_MAX_MINOR = 100_000_000;
export const PAYMENT_TEXT_LIMITS = { methodName: 60, instructions: 1000, transactionId: { min: 4, max: 64 } } as const;

export const PriceMinorSchema = z.number().int().min(0).max(PRICE_MAX_MINOR);

/** Letters, digits and simple separators only. */
export const TransactionIdSchema = z
  .string()
  .trim()
  .min(PAYMENT_TEXT_LIMITS.transactionId.min)
  .max(PAYMENT_TEXT_LIMITS.transactionId.max)
  .regex(/^[A-Za-z0-9][A-Za-z0-9 ._/-]*$/);

const page = z.coerce.number().int().min(1).max(100_000).default(1);
const pageSize = z.coerce.number().int().min(1).max(100).default(25);

// ---------------------------------------------------------------- requests

export const PaymentIdParamsSchema = z.strictObject({ paymentId: UuidSchema });
export const PaymentMethodIdParamsSchema = z.strictObject({ methodId: UuidSchema });

/** A payment holds one course, the Dakhil registration, or both (REQ-API-080, 081). */
export const SendPaymentRequestSchema = z
  .strictObject({
    courseId: UuidSchema.optional(),
    registration: z.boolean().default(false),
    methodId: UuidSchema,
    transactionId: TransactionIdSchema,
    /** The total the student saw. Only compared with the real prices, never used as the amount. */
    seenPriceMinor: z.number().int().min(0).max(2 * PRICE_MAX_MINOR),
    seenCurrency: z.string().length(3),
  })
  .refine((o) => o.courseId !== undefined || o.registration);
export type SendPaymentRequest = z.infer<typeof SendPaymentRequestSchema>;

export const StudentPaymentListQuerySchema = z.strictObject({ page, pageSize });
export type StudentPaymentListQuery = z.infer<typeof StudentPaymentListQuerySchema>;

export const AdminPaymentListQuerySchema = z.strictObject({
  status: PaymentStatusSchema.optional(),
  /** Part of the student's name or email, or of the transaction ID. */
  q: z.string().trim().max(100).optional(),
  page,
  pageSize,
});
export type AdminPaymentListQuery = z.infer<typeof AdminPaymentListQuerySchema>;

export const PaymentReasonRequestSchema = z.strictObject({ reason: multiLine(COURSE_TEXT_LIMITS.reason).pipe(z.string().min(1)) });

export const RecordPaymentRequestSchema = z.strictObject({
  studentId: UuidSchema,
  courseId: UuidSchema,
  methodId: UuidSchema,
  amountMinor: PriceMinorSchema.min(1),
  transactionId: TransactionIdSchema.optional(),
});
export type RecordPaymentRequest = z.infer<typeof RecordPaymentRequestSchema>;

/** Null clears the price ("not set"), 0 means free. */
export const SetCoursePriceRequestSchema = z.strictObject({ priceMinor: PriceMinorSchema.nullable() });

const methodFields = {
  name: singleLine(1, PAYMENT_TEXT_LIMITS.methodName),
  instructions: multiLine(PAYMENT_TEXT_LIMITS.instructions).pipe(z.string().min(1)),
};
export const CreatePaymentMethodRequestSchema = z.strictObject(methodFields);
export type CreatePaymentMethodRequest = z.infer<typeof CreatePaymentMethodRequestSchema>;

export const UpdatePaymentMethodRequestSchema = z
  .strictObject({ ...methodFields, active: z.boolean() })
  .partial()
  .refine((o) => Object.keys(o).length > 0);
export type UpdatePaymentMethodRequest = z.infer<typeof UpdatePaymentMethodRequestSchema>;

export const ReorderPaymentMethodsRequestSchema = z.strictObject({ methodIds: z.array(UuidSchema).min(1).max(200) });

// ---------------------------------------------------------------- responses

export interface PaymentMethodForStudent {
  id: string;
  name: string;
  instructions: string;
}

export interface PaymentMethodItem extends PaymentMethodForStudent {
  active: boolean;
}

/** What the student can do for this course now. */
export type CoursePaymentState = "payable" | "pending" | "enrolled" | "free" | "no_price";

export interface CoursePaymentInfo {
  course: { id: string; title: string };
  priceMinor: number | null;
  currency: string;
  state: CoursePaymentState;
  methods: PaymentMethodForStudent[];
  /** Set when the Dakhil registration can be added to this payment (REQ-STU-080). */
  registrationPriceMinor: number | null;
}

export interface CoursePrice {
  priceMinor: number | null;
  currency: string;
}

export interface StudentPayment {
  id: string;
  /** Null when the payment is only for the Dakhil registration. */
  course: { id: string; title: string } | null;
  /** The total, and the amount of each part; null = not in this payment. */
  amountMinor: number;
  courseAmountMinor: number | null;
  registrationAmountMinor: number | null;
  currency: string;
  methodName: string;
  transactionId: string | null;
  status: PaymentStatus;
  reason: string | null;
  createdAt: string;
}

export interface AdminPayment extends StudentPayment {
  student: { id: string; name: string; email: string };
  decidedBy: { id: string; name: string } | null;
  decidedAt: string | null;
  refundedBy: { id: string; name: string } | null;
  refundedAt: string | null;
}

/** Error codes (409) of the payment endpoints. */
export type PaymentConflict =
  | "price_changed"
  | "not_payable"
  | "already_enrolled"
  | "already_registered"
  | "registration_closed"
  | "payment_pending"
  | "method_not_active"
  | "transaction_id_used"
  | "course_not_published"
  | "invalid_status"
  | "limit_reached"
  | "invalid_order";

// ---------------------------------------------------------------- money

const digitsOf = (currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;

/** "BDT 1,500.00" */
export function formatMoney(amountMinor: number, currency: string): string {
  const digits = digitsOf(currency);
  const amount = new Intl.NumberFormat("en", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(
    amountMinor / 10 ** digits,
  );
  return `${currency} ${amount}`;
}

/** "40K": short, for the scale of a chart, without the currency. */
export function formatMoneyShort(amountMinor: number, currency: string): string {
  return new Intl.NumberFormat("en", { notation: "compact" }).format(amountMinor / 10 ** digitsOf(currency));
}

/** Turns typed text such as "1500" or "1,500.50" into minor units; null when it is not a valid amount. */
export function parseMoney(input: string, currency: string): number | null {
  const digits = digitsOf(currency);
  const match = /^(\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?:\.(\d{1,3}))?$/.exec(input.trim());
  if (!match?.[1]) return null;
  const fraction = match[2] ?? "";
  if (fraction.length > digits) return null;
  const minor = Number(match[1].replaceAll(",", "") + fraction.padEnd(digits, "0"));
  return minor <= PRICE_MAX_MINOR ? minor : null;
}

/** Minor units as text for an input field: 150000 -> "1500.00". */
export function moneyInputValue(amountMinor: number, currency: string): string {
  const digits = digitsOf(currency);
  return (amountMinor / 10 ** digits).toFixed(digits);
}
