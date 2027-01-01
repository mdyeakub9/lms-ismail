import { randomBytes, randomUUID } from "node:crypto";
import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeEach } from "vitest";
import { createApp } from "../app.js";
import { loadEnv, type Env } from "../config/env.js";
import { createDb, type Db } from "../lib/db.js";
import type { FileStore } from "../lib/file-store.js";
import type { Mail } from "../lib/mailer.js";
import type { MalwareScanner } from "../lib/malware-scan.js";
import { createRedis, type Redis } from "../lib/redis.js";
import { TEST_DATABASE_URL, TEST_REDIS_URL } from "./urls.js";

export const ORIGIN = "https://app.example.com";

export function testEnv(overrides: Record<string, string> = {}): Env {
  return loadEnv(testEnvVars(overrides));
}

/** The raw environment variables the tests run with. */
export function testEnvVars(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    NODE_ENV: "test",
    CORS_ORIGINS: `${ORIGIN},https://admin.example.com`,
    DATABASE_URL: TEST_DATABASE_URL,
    REDIS_URL: TEST_REDIS_URL,
    JWT_KEYS: `k1:${"a".repeat(40)}`,
    DATA_ENCRYPTION_KEYS: `e1:${randomBytes(32).toString("base64")}`,
    SMTP_URL: "smtp://127.0.0.1:1025",
    MAIL_FROM: "LMS <no-reply@example.com>",
    ADMIN_PORTAL_URL: "https://admin.example.com",
    INSTRUCTOR_PORTAL_URL: "https://teach.example.com",
    STUDENT_PORTAL_URL: ORIGIN,
    // Generous by default so tests about one limit are not hit by another.
    RATE_LIMIT_PER_MINUTE: "100000",
    REGISTER_PER_HOUR_PER_IP: "100000",
    LOGIN_PER_15MIN: "100000",
    FORGOT_PER_HOUR_PER_IP: "100000",
    ...overrides,
  };
}

export interface TestApp {
  app: Express;
  env: Env;
  db: Db;
  redis: Redis;
  mails: Mail[];
  clock: { now: Date };
}

/** A real app on the test database and Redis, with a captured mailbox and a movable clock. */
export function setupTestApp(
  overrides: Record<string, string> = {},
  uploads: { files?: FileStore; scanner?: MalwareScanner } = {},
): TestApp {
  const env = testEnv(overrides);
  const db = createDb(env.DATABASE_URL);
  const redis = createRedis(env.REDIS_URL);
  const mails: Mail[] = [];
  const clock = { now: new Date() };
  const app = createApp({
    env,
    db,
    redis,
    mailer: { send: async (mail) => void mails.push(mail) },
    ...uploads,
    now: () => clock.now,
  });
  beforeEach(async () => {
    mails.length = 0;
    clock.now = new Date();
    await redis.flushdb();
  });
  afterAll(async () => {
    await db.$disconnect();
    redis.disconnect();
  });
  return { app, env, db, redis, mails, clock };
}

export const uniqueEmail = (prefix = "user") => `${prefix}-${randomUUID()}@example.com`;
export const PASSWORD = "Correct-Horse-42";

/** Pulls the token from the "#token=..." link in the last email to `to`. */
export function tokenFromMail(mails: Mail[], to: string): string {
  const mail = [...mails].reverse().find((m) => m.to === to);
  const match = mail?.text.match(/#token=([A-Za-z0-9_-]+)/);
  if (!match?.[1]) throw new Error("no token mail");
  return match[1];
}

/** Cookies from a response, as "name=value" pairs and a lookup. */
export function cookiesOf(res: request.Response): { header: string[]; get: (name: string) => string | undefined } {
  const raw = res.headers["set-cookie"] as unknown as string[] | undefined;
  const pairs = (raw ?? []).map((c) => c.split(";")[0] ?? "").filter((c) => !c.endsWith("="));
  return {
    header: pairs,
    get: (name) => pairs.find((p) => p.startsWith(`${name}=`))?.slice(name.length + 1),
  };
}
