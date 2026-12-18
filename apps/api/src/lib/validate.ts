import type { RequestHandler } from "express";
import type { z } from "zod";
import { badRequest } from "./errors.js";

type Check = { ok: true; value: unknown } | { ok: false };

/** Parses with the schema, or, when there is no schema, requires the part to be empty. */
function check(schema: z.ZodType | undefined, value: unknown): Check {
  if (!schema) {
    const empty = value === undefined || value === null || (typeof value === "object" && Object.keys(value).length === 0);
    return empty ? { ok: true, value: undefined } : { ok: false };
  }
  const parsed = schema.safeParse(value ?? {});
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false };
}

/**
 * Validates body, params and query with Zod (REQ-GLB-SEC-006). Parts that are
 * not given a schema must be empty, so unknown input is always rejected.
 * Parsed values are put on `res.locals.body`, `res.locals.params`, `res.locals.query`.
 */
export function validate(schemas: {
  body?: z.ZodType;
  params?: z.ZodType;
  query?: z.ZodType;
}): RequestHandler {
  return (req, res, next) => {
    const body = check(schemas.body, req.body);
    const params = check(schemas.params, req.params);
    const query = check(schemas.query, req.query);
    if (!body.ok || !params.ok || !query.ok) return next(badRequest());
    res.locals.body = body.value;
    res.locals.params = params.value;
    res.locals.query = query.value;
    next();
  };
}
