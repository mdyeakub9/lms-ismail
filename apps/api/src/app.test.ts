import type { Express } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { isAccessPolicy } from "./lib/access.js";
import { loadEnv } from "./config/env.js";
import { setupTestApp, testEnvVars } from "./test/helpers.js";

const t = setupTestApp();

interface Layer {
  route?: { path: string; stack: { handle: unknown }[] };
  handle?: { stack?: Layer[] };
}

/** Every registered route, with its first handler. */
function routesOf(app: Express): { path: string; first: unknown }[] {
  const out: { path: string; first: unknown }[] = [];
  const walk = (stack: Layer[]) => {
    for (const layer of stack) {
      if (layer.route) out.push({ path: layer.route.path, first: layer.route.stack[0]?.handle });
      else if (layer.handle?.stack) walk(layer.handle.stack);
    }
  };
  walk((app as unknown as { router: { stack: Layer[] } }).router.stack);
  return out;
}

describe("api core security (REQ-API-006)", () => {
  it("GET /health returns ok and nothing else (REQ-API-001)", async () => {
    const res = await request(t.app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("deny by default: every route starts with an access policy", () => {
    const routes = routesOf(t.app);
    expect(routes.length).toBeGreaterThan(10);
    for (const r of routes) expect(isAccessPolicy(r.first), r.path).toBe(true);
  });

  it("sends security headers and hides the framework (REQ-GLB-SEC-002)", async () => {
    const res = await request(t.app).get("/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["strict-transport-security"]).toBeDefined();
    expect(res.headers["content-security-policy"]).toBeDefined();
  });

  it("allows CORS only for listed origins (REQ-GLB-SEC-002)", async () => {
    const allowed = await request(t.app).get("/health").set("Origin", "https://admin.example.com");
    expect(allowed.headers["access-control-allow-origin"]).toBe("https://admin.example.com");

    const blocked = await request(t.app).get("/health").set("Origin", "https://evil.example.com");
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("returns a generic 404 for unknown routes", async () => {
    const res = await request(t.app).get("/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "not_found" });
  });

  it("rejects oversized JSON bodies without leaking details (REQ-GLB-SEC-006)", async () => {
    const res = await request(t.app)
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ data: "x".repeat(200 * 1024) }));
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: "bad_request" });
  });

  it("rejects malformed JSON generically", async () => {
    const res = await request(t.app).post("/auth/login").set("Content-Type", "application/json").send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "bad_request" });
  });

  it("not allowed: query parameters a route does not accept", async () => {
    const res = await request(t.app).get("/health?debug=1");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "invalid_input" });
  });

  it("refuses to start with an invalid CORS origin or a short signing key", () => {
    expect(() => loadEnv({ ...process.env, CORS_ORIGINS: "not-a-url" })).toThrow(/CORS_ORIGINS/);
    expect(() => loadEnv({ JWT_KEYS: "k1:short" })).toThrow(/JWT_KEYS/);
    expect(() => loadEnv({ JWT_KEYS: "k1:short" })).not.toThrow(/short/);
  });

  it("treats blank optional settings as not set, and blank required ones as missing", () => {
    const env = loadEnv(testEnvVars({ COOKIE_DOMAIN: "", STUDENT_MAX_DEVICES: " " }));
    expect(env.COOKIE_DOMAIN).toBeUndefined();
    expect(env.STUDENT_MAX_DEVICES).toBe(2);
    expect(() => loadEnv(testEnvVars({ DATABASE_URL: "" }))).toThrow(/DATABASE_URL/);
  });
});

describe("global rate limit (REQ-GLB-SEC-003)", () => {
  const limited = setupTestApp({ RATE_LIMIT_PER_MINUTE: "3" });
  it("limits every route per client IP", async () => {
    for (let i = 0; i < 3; i++) expect((await request(limited.app).get("/health")).status).toBe(200);
    const res = await request(limited.app).get("/health");
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ error: "too_many_requests" });
  });

});

describe("client IP comes only from trusted proxies (REQ-API-006)", () => {
  const untrusted = setupTestApp({ RATE_LIMIT_PER_MINUTE: "3", TRUSTED_PROXIES: "10.9.9.9" });
  it("ignores X-Forwarded-For sent by a client that is not a trusted proxy", async () => {
    for (let i = 0; i < 3; i++) await request(untrusted.app).get("/health").set("X-Forwarded-For", `10.0.0.${i}`);
    expect((await request(untrusted.app).get("/health").set("X-Forwarded-For", "10.0.0.99")).status).toBe(429);
  });
});
