import type { Request, RequestHandler } from "express";
import { markPolicy, type AccessPolicy } from "../../lib/access.js";
import { forbidden, unauthorized } from "../../lib/errors.js";
import type { Portal, Role } from "../../generated/prisma/enums.js";
import type { AuthContext } from "./auth.service.js";
import { roleAllowedInPortal } from "./portals.js";
import { verifyAccessToken } from "./tokens.js";

export interface AuthInfo {
  userId: string;
  role: Role;
  sessionId: string;
  portal: Portal;
}

// Set only by the access policy below, so route code cannot fake it.
const authByRequest = new WeakMap<Request, AuthInfo>();

/** The logged-in user of a request that passed `requireRoles`. */
export function authOf(req: Request): AuthInfo {
  const auth = authByRequest.get(req);
  if (!auth) throw unauthorized();
  return auth;
}

export interface RoleOptions {
  /**
   * Ownership check for the record the route touches (REQ-GLB-SEC-005, no IDOR).
   * Return false to refuse with 403.
   */
  owns?: (req: Request, auth: AuthInfo) => Promise<boolean>;
}

export const ALL_ROLES: readonly Role[] = ["SUPER_ADMIN", "ADMIN", "INSTRUCTOR", "STUDENT"];

/**
 * Access policy for protected routes (REQ-API-013): a valid access token, a
 * live session (checked in the database on every request, so blocking or
 * logging out takes effect at once), one of the listed roles, and optionally
 * an ownership check.
 */
export function createRequireRoles(ctx: AuthContext) {
  return function requireRoles(roles: readonly Role[], options: RoleOptions = {}): AccessPolicy {
    const policy: RequestHandler = (req, _res, next) => {
      (async () => {
        const header = req.get("authorization");
        const match = header ? /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(header) : null;
        if (!match?.[1]) throw unauthorized();
        const claims = await verifyAccessToken(ctx.env.JWT_KEYS, match[1], ctx.now());
        if (!claims) throw unauthorized();

        const session = await ctx.db.userSession.findUnique({
          where: { id: claims.sessionId },
          select: {
            userId: true,
            portal: true,
            revokedAt: true,
            expiresAt: true,
            user: { select: { role: true, status: true, deletedAt: true } },
          },
        });
        const now = ctx.now();
        if (
          !session ||
          session.userId !== claims.userId ||
          session.portal !== claims.portal ||
          session.revokedAt !== null ||
          session.expiresAt <= now ||
          session.user.deletedAt !== null ||
          session.user.status !== "ACTIVE" ||
          session.user.role !== claims.role ||
          !roleAllowedInPortal(session.user.role, session.portal)
        ) {
          throw unauthorized();
        }

        const auth: AuthInfo = claims;
        if (!roles.includes(auth.role)) throw forbidden();
        if (options.owns && !(await options.owns(req, auth))) throw forbidden();
        authByRequest.set(req, auth);
      })().then(() => next(), next);
    };
    return markPolicy("roles", policy);
  };
}

export type RequireRoles = ReturnType<typeof createRequireRoles>;
