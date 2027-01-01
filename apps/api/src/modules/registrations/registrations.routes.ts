import { Router, type Response } from "express";
import { RegistrationIdParamsSchema, RegistrationListQuerySchema, UpdateRegistrationServiceRequestSchema } from "@lms/shared";
import type { z } from "zod";
import { handler, route } from "../../lib/access.js";
import { requestMeta } from "../../lib/request-meta.js";
import { validate } from "../../lib/validate.js";
import { authOf, type AuthContext, type RequireRoles } from "../auth/index.js";
import * as admin from "./admin.service.js";
import * as settings from "./settings.service.js";

// Admin API of the Dakhil registration (REQ-API-080, 083). Mounted at /admin.
// Every route needs an access token of the Admin portal.
export function createAdminRegistrationsRouter(ctx: AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const staff = requireRoles(["SUPER_ADMIN", "ADMIN"]);
  // `validate()` has already parsed this with the schema.
  const idOf = (res: Response) => (res.locals.params as z.infer<typeof RegistrationIdParamsSchema>).registrationId;

  route(router, "get", "/registration-service", staff, validate({}), handler(async (_req, res) => {
    res.status(200).json(await settings.getService(ctx));
  }));

  route(router, "put", "/registration-service", staff, validate({ body: UpdateRegistrationServiceRequestSchema }), handler(async (req, res) => {
    const body = res.locals.body as z.infer<typeof UpdateRegistrationServiceRequestSchema>;
    res.status(200).json(await settings.updateService(ctx, authOf(req), body, requestMeta(req)));
  }));

  route(router, "get", "/registrations", staff, validate({ query: RegistrationListQuerySchema }), handler(async (_req, res) => {
    res.status(200).json(await admin.listRegistrations(ctx, res.locals.query as z.infer<typeof RegistrationListQuerySchema>));
  }));

  route(router, "get", "/registrations/:registrationId", staff, validate({ params: RegistrationIdParamsSchema }), handler(async (_req, res) => {
    res.status(200).json(await admin.getRegistration(ctx, idOf(res)));
  }));

  for (const step of ["done", "reopen"] as const) {
    route(router, "post", `/registrations/:registrationId/${step}`, staff, validate({ params: RegistrationIdParamsSchema }), handler(async (req, res) => {
      res.status(200).json(await admin.changeStatus(ctx, authOf(req), idOf(res), step, requestMeta(req)));
    }));
  }

  return router;
}
