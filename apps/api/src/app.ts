import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type ErrorRequestHandler, type Express } from "express";
import helmet from "helmet";
import type { Env } from "./config/env.js";
import type { Db } from "./lib/db.js";
import { HttpError } from "./lib/errors.js";
import type { FileStore } from "./lib/file-store.js";
import type { Mailer } from "./lib/mailer.js";
import type { MalwareScanner } from "./lib/malware-scan.js";
import { MINUTE, RateLimiter } from "./lib/rate-limit.js";
import type { Redis } from "./lib/redis.js";
import { createAuthRouter, createRequireRoles, type AuthContext } from "./modules/auth/index.js";
import { createAdminCoursesRouter, createInstructorCoursesRouter, createPublicCoursesRouter } from "./modules/courses/index.js";
import { createAdminEnrollmentsRouter, createStudentCoursesRouter } from "./modules/enrollments/index.js";
import { createFilesRouter } from "./modules/files/index.js";
import { healthRouter } from "./modules/health/index.js";
import { createAdminPaymentsRouter, createStudentPaymentsRouter } from "./modules/payments/index.js";
import { createAdminRegistrationsRouter } from "./modules/registrations/index.js";
import { createAdminLandingRouter, createPublicLandingRouter } from "./modules/landing/index.js";
import { IMPORT_PATH, createUsersRouter } from "./modules/users/index.js";

export interface AppDeps {
  env: Env;
  db: Db;
  redis: Redis;
  mailer: Mailer;
  /** Without both of these, uploads are refused (REQ-API-070). */
  files?: FileStore | null;
  scanner?: MalwareScanner | null;
  now?: () => Date;
}

export function createApp(deps: AppDeps): Express {
  const { env } = deps;
  const app = express();
  const limiter = new RateLimiter(deps.redis);
  const ctx: AuthContext = { ...deps, limiter, now: deps.now ?? (() => new Date()) };

  // REQ-API-006: the client IP comes only from the configured proxies (Cloudflare / load balancer).
  app.set("trust proxy", env.TRUSTED_PROXIES);

  // REQ-GLB-SEC-002: secure HTTP headers, no framework fingerprint.
  app.disable("x-powered-by");
  app.use(helmet());

  // REQ-GLB-SEC-002: CORS only for our own exact origins, never "*".
  const allowedOrigins = new Set(env.CORS_ORIGINS);
  app.use(
    cors({
      origin: (origin, callback) => {
        callback(null, origin !== undefined && allowedOrigins.has(origin));
      },
      credentials: true,
    }),
  );

  // Pictures have a limit of their own, because one page can show many of them (REQ-API-070).
  app.use("/files", limiter.byIp({ name: "files:ip", max: env.PICTURES_PER_MINUTE, windowMs: MINUTE }), createFilesRouter(ctx));

  // REQ-GLB-SEC-003: Redis-backed rate limit on every other route, shared by all API servers.
  app.use(limiter.byIp({ name: "global:ip", max: env.RATE_LIMIT_PER_MINUTE, windowMs: MINUTE }));

  // REQ-GLB-SEC-006: small body limit; every route validates its own input.
  // The CSV import route alone parses its body itself, after its access check,
  // with a 1 MB limit (REQ-API-018).
  const jsonBody = express.json({ limit: "100kb" });
  app.use((req, res, next) => (req.path === IMPORT_PATH ? next() : jsonBody(req, res, next)));
  app.use(cookieParser());

  const requireRoles = createRequireRoles(ctx);
  app.use("/health", healthRouter);
  app.use("/public", createPublicLandingRouter(ctx));
  app.use("/public", createPublicCoursesRouter(ctx));
  app.use("/admin", createAdminLandingRouter(ctx, requireRoles));
  app.use("/auth", createAuthRouter(ctx, requireRoles));
  app.use("/admin", createUsersRouter(ctx, requireRoles));
  app.use("/admin", createAdminCoursesRouter(ctx, requireRoles));
  app.use("/admin", createAdminEnrollmentsRouter(ctx, requireRoles));
  app.use("/admin", createAdminPaymentsRouter(ctx, requireRoles));
  app.use("/admin", createAdminRegistrationsRouter(ctx, requireRoles));
  app.use("/student", createStudentPaymentsRouter(ctx, requireRoles));
  app.use("/instructor", createInstructorCoursesRouter(ctx, requireRoles));
  app.use("/student", createStudentCoursesRouter(ctx, requireRoles));

  app.use((_req, res) => {
    res.status(404).json({ error: "not_found" });
  });

  // Generic errors only: no stack traces, SQL or internal messages (REQ-GLB-SEC-006).
  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof HttpError) {
      const retryAfter = (err as HttpError & { retryAfterSeconds?: number }).retryAfterSeconds;
      if (retryAfter) res.set("Retry-After", String(retryAfter));
      res.status(err.status).json({ error: err.code });
      return;
    }
    const status =
      typeof err === "object" && err !== null && "status" in err && typeof err.status === "number"
        ? err.status
        : 500;
    if (status >= 500 || status < 400) {
      // Log the error type and stack only; never request data (REQ-API-006).
      console.error(err instanceof Error ? (err.stack ?? err.name) : "unknown error");
    }
    res.status(status >= 400 && status < 500 ? status : 500).json({
      error: status >= 400 && status < 500 ? "bad_request" : "internal_error",
    });
  };
  app.use(errorHandler);

  return app;
}
