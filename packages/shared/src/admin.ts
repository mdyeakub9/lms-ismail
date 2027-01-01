import { z } from "zod";
import { EmailSchema, NameSchema } from "./auth.ts";

// Request and response shapes for the admin API (REQ-API-016 to 018,
// REQ-ADM-014 to 020). All request objects are strict (REQ-GLB-SEC-006).

/** Roles an admin screen can manage. SUPER_ADMIN is never managed from the portal. */
export const ManagedRoleSchema = z.enum(["STUDENT", "INSTRUCTOR", "ADMIN"]);
export type ManagedRole = z.infer<typeof ManagedRoleSchema>;

/** "invited" = account made by an admin whose owner has not set a password yet. */
export const AccountStatusSchema = z.enum(["active", "blocked", "invited"]);
export type AccountStatus = z.infer<typeof AccountStatusSchema>;

export const UuidSchema = z.uuid();

const page = z.coerce.number().int().min(1).max(100_000).default(1);

export const ListUsersQuerySchema = z.strictObject({
  role: ManagedRoleSchema,
  q: z.string().trim().max(100).optional(),
  status: AccountStatusSchema.optional(),
  page,
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListUsersQuery = z.infer<typeof ListUsersQuerySchema>;

export const UserIdParamsSchema = z.strictObject({ id: UuidSchema });

export const CreateUserRequestSchema = z.strictObject({
  role: ManagedRoleSchema,
  name: NameSchema,
  email: EmailSchema,
});
export type CreateUserRequest = z.infer<typeof CreateUserRequestSchema>;

export const BlockRequestSchema = z.strictObject({
  reason: z.string().trim().max(500).optional(),
});
export type BlockRequest = z.infer<typeof BlockRequestSchema>;

/** CSV import limits (REQ-ADM-017, REQ-API-018). The API's row limit is a setting. */
export const CSV_MAX_BYTES = 1_000_000;
export const CSV_HEADER = "name,email";

export const ImportStudentsRequestSchema = z.strictObject({
  csv: z.string().min(1).max(CSV_MAX_BYTES),
});

/** Every audit action the API writes (REQ-API-014, 016, 020, 021, 045). */
export const AuditActionSchema = z.enum([
  "REGISTER",
  "EMAIL_VERIFIED",
  "LOGIN_SUCCESS",
  "LOGIN_FAILURE",
  "ACCOUNT_LOCKED",
  "LOGOUT",
  "LOGOUT_ALL",
  "REFRESH_TOKEN_REUSE",
  "PASSWORD_CHANGED",
  "PASSWORD_RESET",
  "TWO_FACTOR_ENABLED",
  "TWO_FACTOR_DISABLED",
  "RECOVERY_CODE_USED",
  "SUPER_ADMIN_CREATED",
  "PASSWORD_SET",
  "USER_INVITED",
  "INVITE_RESENT",
  "USER_BLOCKED",
  "USER_UNBLOCKED",
  "STUDENTS_IMPORTED",
  "WEBSITE_DRAFT_SAVED",
  "WEBSITE_PUBLISHED",
  "NOTICE_CREATED",
  "NOTICE_UPDATED",
  "NOTICE_PUBLISHED",
  "NOTICE_UNPUBLISHED",
  "NOTICE_DELETED",
  "COURSE_CREATED",
  "COURSE_UPDATED",
  "COURSE_DELETED",
  "COURSE_SUBMITTED",
  "COURSE_SUBMISSION_CANCELLED",
  "SECTION_CREATED",
  "SECTION_UPDATED",
  "SECTION_DELETED",
  "SECTIONS_REORDERED",
  "LESSON_CREATED",
  "LESSON_UPDATED",
  "LESSON_DELETED",
  "LESSONS_REORDERED",
  "COURSE_APPROVED",
  "COURSE_SENT_BACK",
  "COURSE_UNPUBLISHED",
  "COURSE_PUBLISHED",
  "SUBJECT_CREATED",
  "SUBJECT_UPDATED",
  "SUBJECT_DELETED",
  "SUBJECTS_REORDERED",
  "SUBJECT_INSTRUCTOR_ADDED",
  "SUBJECT_INSTRUCTOR_REMOVED",
  "STUDENT_ENROLLED",
  "ENROLLMENT_REMOVED",
  "COURSE_PRICE_CHANGED",
  "PAYMENT_METHOD_CREATED",
  "PAYMENT_METHOD_UPDATED",
  "PAYMENT_METHODS_REORDERED",
  "PAYMENT_SENT",
  "PAYMENT_CANCELLED",
  "PAYMENT_CONFIRMED",
  "PAYMENT_REJECTED",
  "PAYMENT_RECORDED",
  "PAYMENT_REFUNDED",
  "REGISTRATION_SERVICE_CHANGED",
  "REGISTRATION_STARTED",
  "REGISTRATION_DONE",
  "REGISTRATION_REOPENED",
  "REGISTRATION_CANCELLED",
  "COURSE_COVER_CHANGED",
  "COURSE_COVER_REMOVED",
  "TEAM_PHOTO_UPLOADED",
]);
export type AuditActionName = z.infer<typeof AuditActionSchema>;

export const AuditLogQuerySchema = z
  .strictObject({
    action: AuditActionSchema.optional(),
    /** Matches the actor or the target of an entry. */
    userId: UuidSchema.optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
    page,
  })
  .refine((q) => !q.from || !q.to || new Date(q.from) <= new Date(q.to));
export type AuditLogQuery = z.infer<typeof AuditLogQuerySchema>;

export const AUDIT_PAGE_SIZE = 50;

// ---------------------------------------------------------------- responses

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: ManagedRole;
  status: AccountStatus;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface DashboardResponse {
  students: { active: number; blocked: number; invited: number };
  instructors: { active: number; blocked: number; invited: number };
  /** REQ-ADM-021: draft and published courses. */
  courses: { draft: number; published: number };
  /** REQ-API-045: amounts are in the smallest unit of `currency`. */
  payments: { pending: number; incomeThisMonthMinor: number; incomeTotalMinor: number; currency: string };
  /** REQ-API-028: the last 30 calendar days, oldest first, ending today. */
  trend: DashboardDay[];
}

export const DASHBOARD_TREND_DAYS = 30;

export interface DashboardDay {
  /** "2026-12-25", in the site's time zone. */
  date: string;
  incomeMinor: number;
  newStudents: number;
}

export type ImportSkipReason = "exists" | "duplicate";
export type ImportRowError = "wrong_columns" | "invalid_name" | "invalid_email" | "too_many_rows";

export interface ImportResponse {
  created: number;
  skipped: { line: number; email: string; reason: ImportSkipReason }[];
}

/** Answer (400) when any CSV row is wrong; nothing was created. */
export interface ImportErrorResponse {
  error: "invalid_rows";
  rows: { line: number; reason: ImportRowError }[];
}

export interface AuditPerson {
  id: string;
  name: string;
  email: string;
}

export interface AuditLogEntry {
  id: string;
  action: AuditActionName;
  actor: AuditPerson | null;
  target: AuditPerson | null;
  ip: string | null;
  userAgent: string | null;
  details: Record<string, string | number | boolean> | null;
  createdAt: string;
}
