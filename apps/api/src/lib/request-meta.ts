import type { Request } from "express";

export interface RequestMeta {
  ip: string | null;
  userAgent: string | null;
}

/** Client IP (trusted proxies only, see TRUSTED_PROXIES) and a trimmed user agent. */
export function requestMeta(req: Request): RequestMeta {
  const agent = req.get("user-agent");
  return { ip: req.ip ?? null, userAgent: agent ? agent.slice(0, 255) : null };
}
