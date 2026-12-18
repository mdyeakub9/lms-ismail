import { ApiError } from "./api.js";

// Short, user-facing texts for API error codes. The API's answers are generic
// on purpose (REQ-API-009), so these never say more than the server did.
const TEXTS: Record<string, string> = {
  invalid_credentials: "Email or password is wrong, or this account cannot log in here.",
  invalid_code: "That code is not right. Check the time on your phone and try again.",
  weak_password: "This password is too weak. Use at least 10 characters that are not easy to guess.",
  invalid_token: "This link is not valid any more. Ask for a new one.",
  too_many_requests: "Too many tries. Please wait a few minutes and try again.",
  email_taken: "An account with this email already exists.",
  not_invited: "This person has already set a password.",
  not_found: "Not found, or you are not allowed to see it.",
  forbidden: "You are not allowed to do this.",
  unauthorized: "Your login has ended. Please log in again.",
  invalid_input: "Some of the information is not valid. Please check it.",
};

export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return TEXTS.too_many_requests ?? "";
    return Object.hasOwn(TEXTS, error.code) ? (TEXTS[error.code] ?? "") : "Something went wrong. Please try again.";
  }
  return "Cannot reach the server. Check your connection and try again.";
}
