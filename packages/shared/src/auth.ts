import { z } from "zod";

// Request and response shapes for the auth API (REQ-API-008 to REQ-API-013).
// All request objects are strict: unknown fields are rejected (REQ-GLB-SEC-006).

/** Which portal a login is for (REQ-GLB-001, REQ-API-009). */
export const PortalSchema = z.enum(["admin", "instructor", "student"]);
export type Portal = z.infer<typeof PortalSchema>;

export const EmailSchema = z
  .string()
  .trim()
  .max(254)
  .pipe(z.email())
  .transform((email) => email.toLowerCase());

/** Length rules only; the API also rejects common passwords (REQ-API-008). */
export const PasswordSchema = z.string().min(10).max(128);

export const NameSchema = z.string().trim().min(1).max(120);

/** Opaque random tokens from emails and cookies. */
export const OpaqueTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{20,200}$/);

export const TotpCodeSchema = z.string().regex(/^[0-9]{6}$/);
export const RecoveryCodeSchema = z.string().regex(/^[a-z0-9]{5}-[a-z0-9]{5}$/);

export const RegisterRequestSchema = z.strictObject({
  name: NameSchema,
  email: EmailSchema,
  password: PasswordSchema,
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const VerifyEmailRequestSchema = z.strictObject({ token: OpaqueTokenSchema });
export const ResendVerificationRequestSchema = z.strictObject({ email: EmailSchema });

export const LoginRequestSchema = z.strictObject({
  email: EmailSchema,
  // Login never applies the password rules, so old passwords still work; only a size cap.
  password: z.string().min(1).max(128),
  portal: PortalSchema,
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const TicketSchema = z.string().min(20).max(2000);

export const LoginTwoFactorRequestSchema = z.union([
  z.strictObject({ ticket: TicketSchema, code: TotpCodeSchema }),
  z.strictObject({ ticket: TicketSchema, recoveryCode: RecoveryCodeSchema }),
]);
export const TicketOnlyRequestSchema = z.strictObject({ ticket: TicketSchema });
export const TicketCodeRequestSchema = z.strictObject({ ticket: TicketSchema, code: TotpCodeSchema });
export const CodeRequestSchema = z.strictObject({ code: TotpCodeSchema });
export const DisableTwoFactorRequestSchema = z.strictObject({
  password: z.string().min(1).max(128),
  code: TotpCodeSchema,
});

export const PortalRequestSchema = z.strictObject({ portal: PortalSchema });

export const ForgotPasswordRequestSchema = z.strictObject({ email: EmailSchema });
export const ResetPasswordRequestSchema = z.strictObject({
  token: OpaqueTokenSchema,
  password: PasswordSchema,
});
/** First password of an invited account (REQ-API-017); same shape as a reset. */
export const SetPasswordRequestSchema = ResetPasswordRequestSchema;

export const ChangePasswordRequestSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: PasswordSchema,
});

export const EmptyObjectSchema = z.strictObject({});

/** Answer of a successful login or refresh. */
export interface SessionResponse {
  status: "ok";
  accessToken: string;
  expiresIn: number;
}

/** Answer of the password step when a second step is needed (REQ-API-012). */
export interface TicketResponse {
  status: "two_factor_required" | "two_factor_setup_required";
  ticket: string;
  expiresIn: number;
}

export interface TwoFactorSetupResponse {
  secret: string;
  otpauthUri: string;
}

export interface RecoveryCodesResponse {
  recoveryCodes: string[];
}

/** GET /auth/me (REQ-API-013). */
export interface MeResponse {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "INSTRUCTOR" | "STUDENT";
  twoFactorEnabled: boolean;
}
