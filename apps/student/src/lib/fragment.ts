import { useEffect, useState } from "react";

/**
 * The token of an email link. It comes in the URL fragment, which browsers
 * never send to any server, and is removed from the address bar at once.
 */
export function useFragmentToken(): string {
  const [token] = useState(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    return /^[A-Za-z0-9_-]{20,200}$/.test(value) ? value : "";
  });
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  return token;
}
