import type { RequestHandler } from "express";
import type { Redis } from "./redis.js";
import { HttpError, tooManyRequests } from "./errors.js";

// Fixed-window counter in Redis, so every API server shares the same count
// (REQ-GLB-SEC-003, REQ-GLB-007).
const INCR_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return {count, redis.call('PTTL', KEYS[1])}
`;

export interface Limit {
  /** Name of the counter, e.g. "login:ip". */
  name: string;
  max: number;
  windowMs: number;
}

export class RateLimiter {
  constructor(private readonly redis: Redis) {}

  /** Counts one hit; throws 429 when over the limit. `subject` is hashed by callers if personal. */
  async hit(limit: Limit, subject: string): Promise<void> {
    const key = `rl:${limit.name}:${subject}`;
    const [count, ttl] = (await this.redis.eval(INCR_SCRIPT, 1, key, String(limit.windowMs))) as [number, number];
    if (count > limit.max) {
      const error = tooManyRequests() as HttpError & { retryAfterSeconds?: number };
      error.retryAfterSeconds = Math.max(1, Math.ceil(ttl / 1000));
      throw error;
    }
  }

  /** Express middleware limiting by client IP. */
  byIp(limit: Limit): RequestHandler {
    return async (req, _res, next) => {
      try {
        await this.hit(limit, req.ip ?? "unknown");
        next();
      } catch (error) {
        next(error);
      }
    };
  }
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
