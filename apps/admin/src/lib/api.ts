// HTTP client for the API (REQ-GLB-002: frontends talk to the API over HTTP only).
//
// REQ-ADM-012: the access token lives only in this module's memory, never in
// browser storage. The refresh token is an httpOnly cookie the
// browser sends to the API; cookie requests carry the CSRF token header.

export const PORTAL = "admin";
const CSRF_COOKIE = "lms_csrf_admin";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly body: unknown,
  ) {
    super(code);
    this.name = "ApiError";
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  fetch?: typeof fetch;
  /** Reads document.cookie (injectable for tests). */
  readCookies?: () => string;
}

type Json = Record<string, unknown> | unknown[];

export function readCookie(cookies: string, name: string): string | undefined {
  for (const part of cookies.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export function createApiClient(options: ApiClientOptions) {
  const doFetch = options.fetch ?? ((input, init) => fetch(input, init));
  const readCookies = options.readCookies ?? (() => document.cookie);
  let accessToken: string | null = null;
  let refreshing: Promise<boolean> | null = null;
  const listeners = new Set<(loggedIn: boolean) => void>();

  const setToken = (token: string | null) => {
    const changed = (token === null) !== (accessToken === null);
    accessToken = token;
    if (changed) for (const listener of listeners) listener(token !== null);
  };

  async function send(method: string, path: string, body: Json | Blob | undefined, withCookies: boolean): Promise<Response> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = body instanceof Blob ? body.type : "application/json";
    if (accessToken && !withCookies) headers.Authorization = `Bearer ${accessToken}`;
    if (withCookies) {
      const csrf = readCookie(readCookies(), CSRF_COOKIE);
      if (csrf) headers["X-CSRF-Token"] = csrf;
    }
    return doFetch(`${options.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? null : body instanceof Blob ? body : JSON.stringify(body),
      credentials: withCookies ? "include" : "omit",
      cache: "no-store",
      redirect: "error",
    });
  }

  async function parse<T>(res: Response): Promise<T> {
    const text = await res.text();
    let data: unknown;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!res.ok) {
      const code =
        data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : "error";
      throw new ApiError(res.status, code, data);
    }
    return data as T;
  }

  /** Gets a new access token with the refresh cookie. One refresh at a time. */
  function refresh(): Promise<boolean> {
    refreshing ??= (async () => {
      try {
        const res = await send("POST", "/auth/refresh", { portal: PORTAL }, true);
        const data = await parse<{ accessToken: string }>(res);
        setToken(data.accessToken);
        return true;
      } catch {
        setToken(null);
        return false;
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  }

  /**
   * True when the login itself is over. Other 401 answers (a wrong current
   * password or 2FA code on the account page) must not log the person out.
   */
  async function loginEnded(res: Response): Promise<boolean> {
    if (res.status !== 401) return false;
    const body: unknown = await res.clone().json().catch(() => null);
    return !(body && typeof body === "object" && "error" in body && typeof body.error === "string" && body.error !== "unauthorized");
  }

  /** A call with the access token; when the login ended it refreshes once and tries again. */
  async function answer(method: string, path: string, body?: Json | Blob): Promise<Response> {
    let res = await send(method, path, body, false);
    if ((await loginEnded(res)) && accessToken !== null) {
      if (await refresh()) res = await send(method, path, body, false);
    }
    if (await loginEnded(res)) setToken(null);
    return res;
  }

  const call = async <T>(method: string, path: string, body?: Json | Blob): Promise<T> => parse<T>(await answer(method, path, body));

  /** A picture behind the login, as a data: address: an <img> cannot send the access token. */
  async function picture(path: string): Promise<string> {
    const res = await answer("GET", path);
    if (!res.ok) return parse<string>(res);
    const bytes = new Uint8Array(await res.arrayBuffer());
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return `data:image/jpeg;base64,${btoa(binary)}`;
  }

  /**
   * A call that needs no login (login, password pages). Cookies are included
   * so the browser keeps the refresh cookie a successful login sets.
   */
  async function publicCall<T>(path: string, body: Json): Promise<T> {
    return parse<T>(await send("POST", path, body, true));
  }

  return {
    get: <T>(path: string) => call<T>("GET", path),
    post: <T>(path: string, body: Json = {}) => call<T>("POST", path, body),
    put: <T>(path: string, body: Json) => call<T>("PUT", path, body),
    patch: <T>(path: string, body: Json) => call<T>("PATCH", path, body),
    /** Sends the file itself as the body, with its type. */
    putFile: <T>(path: string, file: Blob) => call<T>("PUT", path, file),
    postFile: <T>(path: string, file: Blob) => call<T>("POST", path, file),
    delete: <T = null>(path: string) => call<T>("DELETE", path),
    publicPost: publicCall,
    picture,
    refresh,
    setAccessToken: (token: string) => setToken(token),
    isLoggedIn: () => accessToken !== null,
    onAuthChange(listener: (loggedIn: boolean) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async logout(everywhere = false): Promise<void> {
      try {
        if (everywhere) await call("POST", "/auth/logout-all");
        else await parse(await send("POST", "/auth/logout", { portal: PORTAL }, true));
      } catch {
        // Logging out locally still happens.
      } finally {
        setToken(null);
      }
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
