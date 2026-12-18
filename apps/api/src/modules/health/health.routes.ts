import { Router } from "express";
import type { HealthResponse } from "@lms/shared";

export const healthRouter: Router = Router();

// REQ-API-001: liveness check. Returns no version, host or dependency details.
healthRouter.get("/", (_req, res) => {
  const body: HealthResponse = { status: "ok" };
  res.json(body);
});
