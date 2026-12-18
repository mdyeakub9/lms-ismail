import express, { Router } from "express";
import {
  AuditLogQuerySchema,
  BlockRequestSchema,
  CreateUserRequestSchema,
  ImportStudentsRequestSchema,
  ListUsersQuerySchema,
  UserIdParamsSchema,
  type AuditLogQuery,
  type BlockRequest,
  type CreateUserRequest,
  type ListUsersQuery,
} from "@lms/shared";
import type { z } from "zod";
import { handler, route } from "../../lib/access.js";
import { requestMeta } from "../../lib/request-meta.js";
import { validate } from "../../lib/validate.js";
import { authOf, type AuthContext, type RequireRoles } from "../auth/index.js";
import * as users from "./users.service.js";

/** Path of the one route allowed a larger body (REQ-API-018); app.ts skips the 100 KB parser for it. */
export const IMPORT_PATH = "/admin/students/import";

type IdParams = z.infer<typeof UserIdParamsSchema>;

// Admin API (REQ-API-016). Mounted at /admin. Every route needs an access
// token of the Admin portal with role SUPER_ADMIN or ADMIN; admin accounts are
// managed only by a SUPER_ADMIN (checked in the service per role), and the
// audit log only by a SUPER_ADMIN.
export function createUsersRouter(ctx: AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const staff = requireRoles(["SUPER_ADMIN", "ADMIN"]);
  const superAdmin = requireRoles(["SUPER_ADMIN"]);

  route(router, "get", "/dashboard", staff, validate({}), handler(async (_req, res) => {
    res.status(200).json(await users.dashboard(ctx));
  }));

  route(router, "get", "/users", staff, validate({ query: ListUsersQuerySchema }), handler(async (req, res) => {
    res.status(200).json(await users.listUsers(ctx, authOf(req), res.locals.query as ListUsersQuery));
  }));

  route(router, "post", "/users", staff, validate({ body: CreateUserRequestSchema }), handler(async (req, res) => {
    const user = await users.createUser(ctx, authOf(req), res.locals.body as CreateUserRequest, requestMeta(req));
    res.status(201).json(user);
  }));

  route(router, "get", "/users/:id", staff, validate({ params: UserIdParamsSchema }), handler(async (req, res) => {
    const { id } = res.locals.params as IdParams;
    res.status(200).json(await users.getUser(ctx, authOf(req), id));
  }));

  route(router, "post", "/users/:id/resend-invite", staff, validate({ params: UserIdParamsSchema }), handler(async (req, res) => {
    const { id } = res.locals.params as IdParams;
    await users.resendInvite(ctx, authOf(req), id, requestMeta(req));
    res.status(202).json({ status: "ok" });
  }));

  for (const [path, blocked] of [["block", true], ["unblock", false]] as const) {
    route(router, "post", `/users/:id/${path}`, staff, validate({ params: UserIdParamsSchema, body: BlockRequestSchema }), handler(async (req, res) => {
      const { id } = res.locals.params as IdParams;
      const { reason } = res.locals.body as BlockRequest;
      res.status(200).json(await users.setBlocked(ctx, authOf(req), id, blocked, reason, requestMeta(req)));
    }));
  }

  // The body is parsed only after the access check, with its own 1 MB limit.
  route(
    router,
    "post",
    "/students/import",
    staff,
    express.json({ limit: "1mb" }),
    validate({ body: ImportStudentsRequestSchema }),
    handler(async (req, res) => {
      const { csv } = res.locals.body as z.infer<typeof ImportStudentsRequestSchema>;
      const outcome = await users.importStudents(ctx, authOf(req), csv, requestMeta(req));
      if (outcome.ok) res.status(200).json(outcome.result);
      else res.status(400).json(outcome.error);
    }),
  );

  route(router, "get", "/audit-logs", superAdmin, validate({ query: AuditLogQuerySchema }), handler(async (_req, res) => {
    res.status(200).json(await users.listAuditLogs(ctx, res.locals.query as AuditLogQuery));
  }));

  return router;
}
