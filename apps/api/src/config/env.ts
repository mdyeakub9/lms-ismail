import { z } from "zod";

// All configuration comes from the environment and is validated at startup.
// The process refuses to start with missing or invalid config (fail closed).

const csv = z
  .string()
  .default("")
  .transform((value) =>
    value
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
  );

/**
 * A key ring: "keyId:secret,keyId2:secret2". The first key signs/encrypts;
 * the others are still accepted, so keys can be rotated without code changes
 * (REQ-GLB-SEC-010).
 */
function keyRing(minBytes: number, encoding: "utf8" | "base64") {
  return z
    .string()
    .min(1)
    .transform((value, ctx) => {
      const keys: { id: string; key: Buffer }[] = [];
      for (const part of value.split(",")) {
        const sep = part.indexOf(":");
        const id = part.slice(0, sep).trim();
        const key = Buffer.from(part.slice(sep + 1).trim(), encoding);
        if (sep <= 0 || !/^[A-Za-z0-9_-]{1,32}$/.test(id) || key.length < minBytes) {
          ctx.addIssue({ code: "custom", message: "invalid key ring" });
          return z.NEVER;
        }
        keys.push({ id, key });
      }
      return keys;
    });
}

const int = (fallback: number) => z.coerce.number().int().positive().default(fallback);

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** File storage and malware scanner (REQ-API-070): all set, or none and uploads are refused. */
const UPLOAD_KEYS = ["STORAGE_BUCKET_URL", "STORAGE_REGION", "STORAGE_KEY_ID", "STORAGE_SECRET", "CLAMAV_HOST"] as const;

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGINS: csv.pipe(z.array(z.url())),
  /** Express "trust proxy": only these proxies may tell us the client IP. */
  TRUSTED_PROXIES: csv.pipe(z.array(z.string().min(1))).default(["loopback"]),

  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),

  /** HMAC keys for access tokens and login tickets (at least 32 bytes each). */
  JWT_KEYS: keyRing(32, "utf8"),
  /** AES-256 keys (32 bytes, base64) for encrypting TOTP secrets at rest. */
  DATA_ENCRYPTION_KEYS: keyRing(32, "base64"),
  /** Optional parent domain for the CSRF cookie so portals can read it, e.g. ".example.com". */
  COOKIE_DOMAIN: z.string().regex(/^\.?[a-z0-9.-]+$/).optional(),

  SMTP_URL: z.url(),
  MAIL_FROM: z.string().min(3),
  ADMIN_PORTAL_URL: z.url(),
  INSTRUCTOR_PORTAL_URL: z.url(),
  STUDENT_PORTAL_URL: z.url(),
  TOTP_ISSUER: z.string().min(1).default("LMS"),

  // Settings marked "(setting)" in docs/requirements/05-api.md.
  RATE_LIMIT_PER_MINUTE: int(300),
  REGISTER_PER_HOUR_PER_IP: int(5),
  LOGIN_PER_15MIN: int(10),
  LOGIN_MAX_FAILURES: int(5),
  LOCKOUT_MINUTES: int(15),
  FORGOT_PER_HOUR_PER_IP: int(5),
  FORGOT_PER_HOUR_PER_EMAIL: int(3),
  TWO_FACTOR_TRIES_PER_TICKET: int(5),
  TWO_FACTOR_TRIES_PER_15MIN: int(10),
  EMAIL_VERIFY_HOURS: int(24),
  PASSWORD_RESET_MINUTES: int(30),
  REFRESH_TOKEN_DAYS: int(30),
  STUDENT_MAX_DEVICES: int(2),
  // Phase 2 settings (REQ-API-016 to 018).
  INVITE_HOURS: int(72),
  ADMIN_WRITES_PER_MINUTE: int(60),
  IMPORT_PER_HOUR: int(10),
  IMPORT_MAX_ROWS: int(500),
  // Course settings (REQ-ADM-090, 092, REQ-INS-011, REQ-API-020).
  COURSE_MAX_SUBJECTS: int(20),
  SUBJECT_MAX_INSTRUCTORS: int(10),
  SUBJECT_MAX_SECTIONS: int(30),
  SUBJECT_MAX_LESSONS: int(300),
  INSTRUCTOR_WRITES_PER_MINUTE: int(120),
  // Phase 4 settings (REQ-API-025).
  STUDENT_WRITES_PER_MINUTE: int(120),
  LESSON_PICTURES_PER_MINUTE: int(600), // REQ-API-027
  // Payment settings (REQ-API-040, 041, 044, 045).
  PAYMENT_CURRENCY: z.string().regex(/^[A-Z]{3}$/).default("BDT"),
  PAYMENT_TIME_ZONE: z.string().refine(isTimeZone).default("Asia/Dhaka"),
  PAYMENTS_PER_HOUR: int(10),
  PAYMENT_MAX_METHODS: int(20),
  // Uploads (REQ-API-070, 071).
  STORAGE_BUCKET_URL: z.url({ protocol: /^https?$/ }).optional(),
  STORAGE_REGION: z.string().regex(/^[a-z0-9-]+$/).optional(),
  STORAGE_KEY_ID: z.string().optional(),
  STORAGE_SECRET: z.string().optional(),
  CLAMAV_HOST: z.string().optional(),
  CLAMAV_PORT: z.coerce.number().int().min(1).max(65535).default(3310),
  COVER_UPLOADS_PER_HOUR: int(30),
}).superRefine((env, ctx) => {
  const missing = UPLOAD_KEYS.filter((key) => env[key] === undefined);
  if (missing.length === 0 || missing.length === UPLOAD_KEYS.length) return;
  for (const key of missing) ctx.addIssue({ code: "custom", path: [key], message: "required for uploads" });
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // A blank value (e.g. "COOKIE_DOMAIN=" copied from .env.example) means "not set":
  // optional settings use their default, required ones are reported as missing.
  const given = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== ""));
  const parsed = EnvSchema.safeParse(given);
  if (!parsed.success) {
    // Print only which keys are wrong, never their values.
    const keys = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Invalid environment configuration: ${keys}`);
  }
  return parsed.data;
}
