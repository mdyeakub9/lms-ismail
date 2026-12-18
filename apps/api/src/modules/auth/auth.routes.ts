import { Router, type Response } from "express";
import {
  ChangePasswordRequestSchema,
  CodeRequestSchema,
  DisableTwoFactorRequestSchema,
  ForgotPasswordRequestSchema,
  LoginRequestSchema,
  LoginTwoFactorRequestSchema,
  PortalRequestSchema,
  RegisterRequestSchema,
  ResendVerificationRequestSchema,
  ResetPasswordRequestSchema,
  SetPasswordRequestSchema,
  TicketCodeRequestSchema,
  TicketOnlyRequestSchema,
  VerifyEmailRequestSchema,
  type LoginRequest,
  type Portal as SharedPortal,
  type RegisterRequest,
  type SessionResponse,
  type TicketResponse,
} from "@lms/shared";
import type { z } from "zod";
import { handler, publicAccess, route } from "../../lib/access.js";
import { requestMeta } from "../../lib/request-meta.js";
import { validate } from "../../lib/validate.js";
import { ALL_ROLES, authOf, type RequireRoles } from "./auth.middleware.js";
import * as auth from "./auth.service.js";
import { checkCsrf, clearSessionCookies, readRefreshCookie, setSessionCookies } from "./cookies.js";
import { toPortal } from "./portals.js";

const ACCEPTED = { status: "ok" } as const;

export function createAuthRouter(ctx: auth.AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const anyRole = requireRoles(ALL_ROLES);

  const sendSession = (res: Response, session: auth.IssuedSession, extra: Record<string, unknown> = {}) => {
    setSessionCookies(res, ctx.env, session.portal, session.refreshToken);
    const body: SessionResponse = { status: "ok", accessToken: session.accessToken, expiresIn: auth.ACCESS_TOKEN_SECONDS };
    res.status(200).json({ ...body, ...extra });
  };

  // REQ-API-008
  route(router, "post", "/register", publicAccess, validate({ body: RegisterRequestSchema }), handler(async (req, res) => {
    await auth.register(ctx, res.locals.body as RegisterRequest, requestMeta(req));
    res.status(202).json(ACCEPTED);
  }));

  route(router, "post", "/verify-email", publicAccess, validate({ body: VerifyEmailRequestSchema }), handler(async (req, res) => {
    const { token } = res.locals.body as z.infer<typeof VerifyEmailRequestSchema>;
    await auth.verifyEmail(ctx, token, requestMeta(req));
    res.status(200).json(ACCEPTED);
  }));

  route(router, "post", "/verify-email/resend", publicAccess, validate({ body: ResendVerificationRequestSchema }), handler(async (req, res) => {
    const { email } = res.locals.body as z.infer<typeof ResendVerificationRequestSchema>;
    await auth.resendVerification(ctx, email, requestMeta(req));
    res.status(202).json(ACCEPTED);
  }));

  // REQ-API-009
  route(router, "post", "/login", publicAccess, validate({ body: LoginRequestSchema }), handler(async (req, res) => {
    const input = res.locals.body as LoginRequest;
    const result = await auth.login(ctx, { ...input, portal: toPortal(input.portal) }, requestMeta(req));
    if (result.kind === "session") return sendSession(res, result.session);
    const body: TicketResponse = {
      status: result.purpose === "two_factor" ? "two_factor_required" : "two_factor_setup_required",
      ticket: result.ticket,
      expiresIn: auth.TICKET_SECONDS,
    };
    res.status(200).json(body);
  }));

  // REQ-API-012: second login step and first-time 2FA setup for staff.
  route(router, "post", "/login/2fa", publicAccess, validate({ body: LoginTwoFactorRequestSchema }), handler(async (req, res) => {
    const input = res.locals.body as z.infer<typeof LoginTwoFactorRequestSchema>;
    sendSession(res, await auth.loginTwoFactor(ctx, input, requestMeta(req)));
  }));

  route(router, "post", "/login/2fa-setup", publicAccess, validate({ body: TicketOnlyRequestSchema }), handler(async (_req, res) => {
    const { ticket } = res.locals.body as z.infer<typeof TicketOnlyRequestSchema>;
    res.status(200).json(await auth.loginTwoFactorSetup(ctx, ticket));
  }));

  route(router, "post", "/login/2fa-setup/confirm", publicAccess, validate({ body: TicketCodeRequestSchema }), handler(async (req, res) => {
    const input = res.locals.body as z.infer<typeof TicketCodeRequestSchema>;
    const { session, recoveryCodes } = await auth.loginTwoFactorSetupConfirm(ctx, input, requestMeta(req));
    sendSession(res, session, { recoveryCodes });
  }));

  // REQ-API-010: cookie-based, so CSRF-checked.
  route(router, "post", "/refresh", publicAccess, validate({ body: PortalRequestSchema }), handler(async (req, res) => {
    const portal = toPortal((res.locals.body as { portal: SharedPortal }).portal);
    checkCsrf(req, ctx.env, portal);
    const token = readRefreshCookie(req, portal);
    if (!token) {
      clearSessionCookies(res, ctx.env, portal);
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    try {
      sendSession(res, await auth.refresh(ctx, token, portal, requestMeta(req)));
    } catch (error) {
      clearSessionCookies(res, ctx.env, portal);
      throw error;
    }
  }));

  route(router, "post", "/logout", publicAccess, validate({ body: PortalRequestSchema }), handler(async (req, res) => {
    const portal = toPortal((res.locals.body as { portal: SharedPortal }).portal);
    checkCsrf(req, ctx.env, portal);
    await auth.logout(ctx, readRefreshCookie(req, portal), requestMeta(req));
    clearSessionCookies(res, ctx.env, portal);
    res.status(204).end();
  }));

  route(router, "post", "/logout-all", anyRole, validate({}), handler(async (req, res) => {
    const { userId, portal } = authOf(req);
    await auth.logoutAll(ctx, userId, requestMeta(req));
    clearSessionCookies(res, ctx.env, portal);
    res.status(204).end();
  }));

  // REQ-API-011
  route(router, "post", "/password/forgot", publicAccess, validate({ body: ForgotPasswordRequestSchema }), handler(async (req, res) => {
    const { email } = res.locals.body as z.infer<typeof ForgotPasswordRequestSchema>;
    await auth.forgotPassword(ctx, email, requestMeta(req));
    res.status(202).json(ACCEPTED);
  }));

  route(router, "post", "/password/reset", publicAccess, validate({ body: ResetPasswordRequestSchema }), handler(async (req, res) => {
    const input = res.locals.body as z.infer<typeof ResetPasswordRequestSchema>;
    await auth.resetPassword(ctx, input, requestMeta(req));
    res.status(200).json(ACCEPTED);
  }));

  // REQ-API-017: first password of an account made by an admin.
  route(router, "post", "/password/set", publicAccess, validate({ body: SetPasswordRequestSchema }), handler(async (req, res) => {
    const input = res.locals.body as z.infer<typeof SetPasswordRequestSchema>;
    await auth.setPassword(ctx, input, requestMeta(req));
    res.status(200).json(ACCEPTED);
  }));

  route(router, "post", "/password/change", anyRole, validate({ body: ChangePasswordRequestSchema }), handler(async (req, res) => {
    const input = res.locals.body as z.infer<typeof ChangePasswordRequestSchema>;
    await auth.changePassword(ctx, authOf(req), input, requestMeta(req));
    res.status(200).json(ACCEPTED);
  }));

  // REQ-API-012: optional 2FA for students. Staff set it up at login and can never switch it off.
  const studentOnly = requireRoles(["STUDENT"]);
  route(router, "post", "/2fa/setup", studentOnly, validate({}), handler(async (req, res) => {
    res.status(200).json(await auth.setupTwoFactor(ctx, authOf(req).userId));
  }));

  route(router, "post", "/2fa/confirm", studentOnly, validate({ body: CodeRequestSchema }), handler(async (req, res) => {
    const { code } = res.locals.body as z.infer<typeof CodeRequestSchema>;
    const recoveryCodes = await auth.confirmTwoFactor(ctx, authOf(req).userId, code, requestMeta(req));
    res.status(200).json({ recoveryCodes });
  }));

  route(router, "post", "/2fa/disable", studentOnly, validate({ body: DisableTwoFactorRequestSchema }), handler(async (req, res) => {
    const input = res.locals.body as z.infer<typeof DisableTwoFactorRequestSchema>;
    await auth.disableTwoFactor(ctx, authOf(req).userId, input, requestMeta(req));
    res.status(200).json(ACCEPTED);
  }));

  // REQ-API-013
  route(router, "get", "/me", anyRole, validate({}), handler(async (req, res) => {
    res.status(200).json(await auth.me(ctx, authOf(req).userId));
  }));

  return router;
}
