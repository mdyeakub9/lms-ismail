import { z } from "zod";
import { UuidSchema } from "./admin.ts";
import { PriceMinorSchema, type PaymentMethodForStudent } from "./payments.ts";
import { multiLine } from "./text.ts";

// Request and response shapes for the Dakhil registration service
// (REQ-API-080 to 083, REQ-ADM-080 to 081, REQ-STU-080).

export const RegistrationStatusSchema = z.enum(["IN_PROGRESS", "DONE", "CANCELLED"]);
export type RegistrationStatus = z.infer<typeof RegistrationStatusSchema>;

export const REGISTRATION_DESCRIPTION_MAX = 1000;

// ---------------------------------------------------------------- requests

export const RegistrationIdParamsSchema = z.strictObject({ registrationId: UuidSchema });

export const UpdateRegistrationServiceRequestSchema = z.strictObject({
  /** Null = no price set, 0 = free; neither can be bought. */
  priceMinor: PriceMinorSchema.nullable(),
  description: multiLine(REGISTRATION_DESCRIPTION_MAX),
  open: z.boolean(),
});
export type UpdateRegistrationServiceRequest = z.infer<typeof UpdateRegistrationServiceRequestSchema>;

export const RegistrationListQuerySchema = z.strictObject({
  status: RegistrationStatusSchema.optional(),
  /** Part of the student's name or email. */
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type RegistrationListQuery = z.infer<typeof RegistrationListQuerySchema>;

// ---------------------------------------------------------------- responses

export interface RegistrationServiceSettings {
  priceMinor: number | null;
  currency: string;
  description: string;
  open: boolean;
}

export interface AdminRegistration {
  id: string;
  status: RegistrationStatus;
  student: { id: string; name: string; email: string };
  payment: { id: string; amountMinor: number; currency: string; paidAt: string | null };
  createdAt: string;
}

/**
 * What the student can do now. "registered" and "pending" win over "closed",
 * so a student always sees the status of what they paid for.
 */
export type StudentRegistrationState = "payable" | "pending" | "registered" | "closed";

export interface StudentRegistrationInfo {
  state: StudentRegistrationState;
  /** Status of the newest paid registration, also when it was cancelled; null when there was none. */
  status: RegistrationStatus | null;
  description: string;
  priceMinor: number | null;
  currency: string;
  methods: PaymentMethodForStudent[];
}
