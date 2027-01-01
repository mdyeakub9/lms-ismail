import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy } from "./lib/csp";

const HEADER = "Content-Security-Policy";

// Runs before every page: Next.js reads the nonce from the request header and
// puts it on its own scripts.
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce, process.env.NODE_ENV === "development", process.env.STORAGE_BUCKET_URL?.trim());
  const headers = new Headers(request.headers);
  headers.set(HEADER, csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(HEADER, csp);
  return response;
}

export const config = { matcher: "/((?!_next/static|_next/image).*)" };
