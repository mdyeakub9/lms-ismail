import type { Request, Response } from "express";
import { randomToken, safeEqual } from "../../lib/crypto.js";
import { forbidden } from "../../lib/errors.js";
import type { Env } from "../../config/env.js";
import type { Portal } from "../../generated/prisma/enums.js";

// Refresh token: httpOnly, Secure, SameSite=Strict, host-only (__Host- prefix),
// one cookie per portal (REQ-API-010).
// CSRF: double-submit token. The CSRF cookie is readable by our portals (it may
// be set on the parent domain), and cookie-based requests must echo it in the
// X-CSRF-Token header and come from an allowed Origin (REQ-GLB-SEC-006).

const refreshCookie = (portal: Portal) => `__Host-lms_rt_${portal.toLowerCase()}`;
const csrfCookie = (portal: Portal) => `lms_csrf_${portal.toLowerCase()}`;

export function readRefreshCookie(req: Request, portal: Portal): string | undefined {
  const value: unknown = req.cookies?.[refreshCookie(portal)];
  return typeof value === "string" && /^[A-Za-z0-9_-]{20,200}$/.test(value) ? value : undefined;
}

export function setSessionCookies(res: Response, env: Env, portal: Portal, refreshToken: string): void {
  const maxAge = env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000;
  res.cookie(refreshCookie(portal), refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge,
  });
  res.cookie(csrfCookie(portal), randomToken(24), {
    httpOnly: false,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
}

export function clearSessionCookies(res: Response, env: Env, portal: Portal): void {
  res.clearCookie(refreshCookie(portal), { httpOnly: true, secure: true, sameSite: "strict", path: "/" });
  res.clearCookie(csrfCookie(portal), {
    secure: true,
    sameSite: "strict",
    path: "/",
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
}

/** Throws 403 unless the request carries a matching CSRF token and an allowed Origin. */
export function checkCsrf(req: Request, env: Env, portal: Portal): void {
  const origin = req.get("origin");
  if (!origin || !env.CORS_ORIGINS.includes(origin)) throw forbidden();
  const header = req.get("x-csrf-token");
  const cookie: unknown = req.cookies?.[csrfCookie(portal)];
  if (!header || typeof cookie !== "string" || cookie.length < 20 || !safeEqual(header, cookie)) throw forbidden();
}
