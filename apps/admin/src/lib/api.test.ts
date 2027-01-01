import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient, readCookie } from "./api.js";

type Call = { url: string; init: RequestInit };

function fakeServer(handler: (url: string, init: RequestInit) => { status: number; body?: unknown }) {
  const calls: Call[] = [];
  const fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const call = { url: String(url), init: init ?? {} };
    calls.push(call);
    const { status, body } = handler(call.url, call.init);
    return new Response(body === undefined ? null : JSON.stringify(body), { status });
  }) as unknown as typeof globalThis.fetch;
  return { fetch, calls };
}

const header = (call: Call | undefined, name: string) => (call?.init.headers as Record<string, string> | undefined)?.[name];

describe("API client (REQ-ADM-012)", () => {
  it("keeps the access token in memory only and sends it as a Bearer header", async () => {
    const server = fakeServer(() => ({ status: 200, body: { ok: true } }));
    const api = createApiClient({ baseUrl: "https://api.test", fetch: server.fetch, readCookies: () => "" });
    api.setAccessToken("token-1");
    await api.get("/admin/dashboard");
    expect(header(server.calls[0], "Authorization")).toBe("Bearer token-1");
    expect(server.calls[0]?.init.credentials).toBe("omit");
  });

  it("no code in the portal uses localStorage, sessionStorage or IndexedDB", () => {
    const root = join(import.meta.dirname, "..");
    const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"));
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      expect(readFileSync(join(root, file), "utf8"), file).not.toMatch(/\b(localStorage|sessionStorage|indexedDB)\s*[.[]/);
    }
  });

  it("refreshes once with the CSRF header on 401, then retries", async () => {
    let refreshed = false;
    const server = fakeServer((url, init) => {
      if (url.endsWith("/auth/refresh")) {
        refreshed = true;
        return { status: 200, body: { status: "ok", accessToken: "token-2", expiresIn: 900 } };
      }
      const auth = header({ url, init }, "Authorization");
      return auth === "Bearer token-2" ? { status: 200, body: { n: 1 } } : { status: 401, body: { error: "unauthorized" } };
    });
    const api = createApiClient({ baseUrl: "https://api.test", fetch: server.fetch, readCookies: () => "a=b; lms_csrf_admin=csrf123" });
    api.setAccessToken("old");
    // Two calls at once share one refresh (a second refresh would look like token reuse).
    const [a, b] = await Promise.all([api.get<{ n: number }>("/x"), api.get<{ n: number }>("/y")]);
    expect(a.n + b.n).toBe(2);
    expect(refreshed).toBe(true);
    const refreshCalls = server.calls.filter((c) => c.url.endsWith("/auth/refresh"));
    expect(refreshCalls).toHaveLength(1);
    expect(header(refreshCalls[0], "X-CSRF-Token")).toBe("csrf123");
    expect(refreshCalls[0]?.init.credentials).toBe("include");
    expect(refreshCalls[0]?.init.body).toBe(JSON.stringify({ portal: "admin" }));
  });

  it("a wrong password or 2FA code on the account page does not end the login", async () => {
    const server = fakeServer(() => ({ status: 401, body: { error: "invalid_code" } }));
    const api = createApiClient({ baseUrl: "https://api.test", fetch: server.fetch, readCookies: () => "" });
    api.setAccessToken("t");
    await expect(api.post("/auth/2fa/confirm", { code: "000000" })).rejects.toMatchObject({ code: "invalid_code" });
    expect(api.isLoggedIn()).toBe(true);
    // The try is sent once: no refresh, no second guess counted by the server.
    expect(server.calls).toHaveLength(1);
  });

  it("not allowed: when the refresh fails the client is logged out and tells listeners", async () => {
    const server = fakeServer(() => ({ status: 401, body: { error: "unauthorized" } }));
    const api = createApiClient({ baseUrl: "https://api.test", fetch: server.fetch, readCookies: () => "" });
    const changes: boolean[] = [];
    api.onAuthChange((v) => changes.push(v));
    api.setAccessToken("t");
    await expect(api.get("/admin/dashboard")).rejects.toMatchObject({ status: 401, code: "unauthorized" });
    expect(api.isLoggedIn()).toBe(false);
    expect(changes).toEqual([true, false]);
  });

  it("turns error answers into ApiError with the server's code and body", async () => {
    const body = { error: "invalid_rows", rows: [{ line: 2, reason: "invalid_email" }] };
    const server = fakeServer(() => ({ status: 400, body }));
    const api = createApiClient({ baseUrl: "https://api.test", fetch: server.fetch, readCookies: () => "" });
    const error = await api.post("/admin/students/import", { csv: "x" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: "invalid_rows", body });
  });

  it("logout forgets the token even if the server cannot be reached", async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError("network");
    }) as unknown as typeof globalThis.fetch;
    const api = createApiClient({ baseUrl: "https://api.test", fetch, readCookies: () => "" });
    api.setAccessToken("t");
    await api.logout();
    expect(api.isLoggedIn()).toBe(false);
  });

  it("login calls include cookies, so the refresh cookie the API sets is kept", async () => {
    const server = fakeServer(() => ({ status: 200, body: { status: "ok", accessToken: "t", expiresIn: 900 } }));
    const api = createApiClient({ baseUrl: "https://api.test", fetch: server.fetch, readCookies: () => "" });
    await api.publicPost("/auth/login", { email: "a@b.co", password: "x", portal: "admin" });
    expect(server.calls[0]?.init.credentials).toBe("include");
    expect(header(server.calls[0], "Authorization")).toBeUndefined();
  });

  it("reads one cookie by name", () => {
    expect(readCookie("x=1; lms_csrf_admin=a%3Db; y=2", "lms_csrf_admin")).toBe("a=b");
    expect(readCookie("x=1", "lms_csrf_admin")).toBeUndefined();
  });
});

describe("sending a file (REQ-ADM-070)", () => {
  it("sends the file itself with its type and the access token", async () => {
    const server = fakeServer(() => ({ status: 200, body: { id: "1" } }));
    const api = createApiClient({ baseUrl: "https://api.test", fetch: server.fetch, readCookies: () => "" });
    api.setAccessToken("token-1");
    const file = new Blob(["picture"], { type: "image/png" });
    await api.putFile("/admin/courses/1/cover", file);
    expect(server.calls[0]?.init).toMatchObject({ method: "PUT", body: file, credentials: "omit" });
    expect(header(server.calls[0], "Content-Type")).toBe("image/png");
    expect(header(server.calls[0], "Authorization")).toBe("Bearer token-1");
  });
});
