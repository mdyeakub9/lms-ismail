import type { RequestHandler, Router } from "express";

// Deny by default (REQ-GLB-SEC-005, REQ-API-006): every route must start with
// an access policy. `route()` refuses to register a route without one, and a
// test walks every registered route to check the same.

export const ACCESS_POLICY = Symbol("accessPolicy");

export type AccessPolicy = RequestHandler & { [ACCESS_POLICY]: "public" | "roles" };

export function markPolicy(kind: "public" | "roles", handler: RequestHandler): AccessPolicy {
  return Object.assign(handler, { [ACCESS_POLICY]: kind }) as AccessPolicy;
}

/** For routes anyone may call (login, register, health). */
export const publicAccess: AccessPolicy = markPolicy("public", (_req, _res, next) => next());

export function isAccessPolicy(handler: unknown): handler is AccessPolicy {
  return typeof handler === "function" && ACCESS_POLICY in handler;
}

type Method = "get" | "post" | "put" | "patch" | "delete";

/** Registers a route whose first handler must be an access policy. */
export function route(
  router: Router,
  method: Method,
  path: string,
  policy: AccessPolicy,
  ...handlers: RequestHandler[]
): void {
  if (!isAccessPolicy(policy)) throw new Error(`route ${method.toUpperCase()} ${path} has no access policy`);
  switch (method) {
    case "get":
      router.get(path, policy, ...handlers);
      break;
    case "post":
      router.post(path, policy, ...handlers);
      break;
    case "put":
      router.put(path, policy, ...handlers);
      break;
    case "patch":
      router.patch(path, policy, ...handlers);
      break;
    case "delete":
      router.delete(path, policy, ...handlers);
      break;
  }
}

/** Wraps an async handler so errors reach the error handler. */
export function handler(fn: (...args: Parameters<RequestHandler>) => Promise<void>): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}
