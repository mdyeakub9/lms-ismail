import cors from "cors";
import express, { type ErrorRequestHandler, type Express } from "express";
import helmet from "helmet";
import type { Env } from "./config/env.js";
import { healthRouter } from "./modules/health/index.js";

export function createApp(env: Env): Express {
  const app = express();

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

  // REQ-GLB-SEC-006: small body limit; every route validates its own input.
  app.use(express.json({ limit: "100kb" }));

  app.use("/health", healthRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "not_found" });
  });

  // Never leak stack traces or internal messages to clients.
  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    const status =
      typeof err === "object" && err !== null && "status" in err && typeof err.status === "number"
        ? err.status
        : 500;
    if (status >= 500) console.error(err);
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error: status >= 500 ? "internal_error" : "bad_request",
    });
  };
  app.use(errorHandler);

  return app;
}
