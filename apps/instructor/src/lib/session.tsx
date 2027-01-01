import type { MeResponse } from "@lms/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createApiClient, type ApiClient } from "./api.js";
import { watchIdle } from "./idle.js";

export type SessionState = { status: "loading" } | { status: "out"; reason?: "idle" } | { status: "in"; me: MeResponse };

interface SessionValue {
  api: ApiClient;
  state: SessionState;
  /** Called by the login page with a new access token. */
  startSession: (accessToken: string) => Promise<void>;
  /** Reads the user again after a change on the account page. */
  reloadMe: () => Promise<void>;
  logout: (everywhere?: boolean) => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export function SessionProvider({ children }: { children: ReactNode }) {
  const api = useMemo(() => createApiClient({ baseUrl: API_URL }), []);
  const [state, setState] = useState<SessionState>({ status: "loading" });

  const loadMe = useCallback(async () => {
    try {
      const me = await api.get<MeResponse>("/auth/me");
      setState({ status: "in", me });
    } catch {
      setState({ status: "out" });
    }
  }, [api]);

  // A page reload has no access token: try the refresh cookie once.
  useEffect(() => {
    let active = true;
    void api.refresh().then((ok) => {
      if (!active) return;
      if (ok) void loadMe();
      else setState({ status: "out" });
    });
    return () => {
      active = false;
    };
  }, [api, loadMe]);

  // The API ended the login (blocked, logged out elsewhere, refresh failed).
  useEffect(
    () =>
      api.onAuthChange((loggedIn) => {
        if (!loggedIn) setState((s) => (s.status === "out" ? s : { status: "out" }));
      }),
    [api],
  );

  const logout = useCallback(async (everywhere = false) => {
    await api.logout(everywhere);
    setState({ status: "out" });
  }, [api]);

  // REQ-INS-008: log out after 30 minutes without activity.
  useEffect(() => {
    if (state.status !== "in") return;
    return watchIdle(() => {
      void api.logout().then(() => setState({ status: "out", reason: "idle" }));
    });
  }, [api, state.status]);

  const startSession = useCallback(async (accessToken: string) => {
    api.setAccessToken(accessToken);
    await loadMe();
  }, [api, loadMe]);

  const value = useMemo(() => ({ api, state, startSession, reloadMe: loadMe, logout }), [api, state, startSession, loadMe, logout]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession outside SessionProvider");
  return value;
}

/** The logged-in user; only use inside pages shown when logged in. */
export function useMe(): MeResponse {
  const { state } = useSession();
  if (state.status !== "in") throw new Error("not logged in");
  return state.me;
}
