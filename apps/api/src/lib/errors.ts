/**
 * An error with a status and a short, generic code that is safe to show to
 * clients (REQ-GLB-SEC-006). Never put user data or internal details in it.
 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
    this.name = "HttpError";
  }
}

export const badRequest = () => new HttpError(400, "invalid_input");
export const unauthorized = () => new HttpError(401, "unauthorized");
export const forbidden = () => new HttpError(403, "forbidden");
export const tooManyRequests = () => new HttpError(429, "too_many_requests");
/** The one answer for every failed login, whatever the reason (REQ-API-009). */
export const invalidCredentials = () => new HttpError(401, "invalid_credentials");
