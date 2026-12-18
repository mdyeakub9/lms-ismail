import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";

const env = loadEnv({ NODE_ENV: "test", CORS_ORIGINS: "https://admin.example.com" });
const app = createApp(env);

describe("api skeleton", () => {
  it("GET /health returns ok and nothing else (REQ-API-001)", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("sends security headers and hides the framework (REQ-GLB-SEC-002)", async () => {
    const res = await request(app).get("/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["strict-transport-security"]).toBeDefined();
    expect(res.headers["content-security-policy"]).toBeDefined();
  });

  it("allows CORS only for listed origins (REQ-GLB-SEC-002)", async () => {
    const allowed = await request(app).get("/health").set("Origin", "https://admin.example.com");
    expect(allowed.headers["access-control-allow-origin"]).toBe("https://admin.example.com");

    const blocked = await request(app).get("/health").set("Origin", "https://evil.example.com");
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("returns a generic 404 for unknown routes", async () => {
    const res = await request(app).get("/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "not_found" });
  });

  it("rejects oversized JSON bodies without leaking details (REQ-GLB-SEC-006)", async () => {
    const res = await request(app)
      .post("/health")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ data: "x".repeat(200 * 1024) }));
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: "bad_request" });
  });

  it("refuses to start with an invalid CORS origin", () => {
    expect(() => loadEnv({ CORS_ORIGINS: "not-a-url" })).toThrow(/CORS_ORIGINS/);
  });
});
