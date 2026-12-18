import { Router } from "express";
import type { HealthResponse } from "@lms/shared";
import { publicAccess, route } from "../../lib/access.js";
import { validate } from "../../lib/validate.js";

export const healthRouter: Router = Router();

// REQ-API-001: liveness check. Returns no version, host or dependency details.
route(healthRouter, "get", "/", publicAccess, validate({}), (_req, res) => {
  const body: HealthResponse = { status: "ok" };
  res.json(body);
});
