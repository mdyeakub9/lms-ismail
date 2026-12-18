import { Button } from "@lms/ui";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, Field } from "../components/ui.js";
import { errorText } from "../lib/messages.js";
import { Link, navigate } from "../lib/router.js";
import { useSession } from "../lib/session.js";

// REQ-ADM-012: forgot password, the reset link page and the invitation
// (set-password) page. Tokens come in the URL fragment, which browsers never
// send to any server; it is removed from the address bar at once.

function useFragmentToken(): string {
  const [token] = useState(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    return /^[A-Za-z0-9_-]{20,200}$/.test(value) ? value : "";
  });
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  return token;
}

export function ForgotPasswordPage() {
  const { api } = useSession();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    setBusy(true);
    setError("");
    api
      .publicPost("/auth/password/forgot", { email })
      .then(() => setSent(true))
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <main className="auth-page">
      <div className="auth-box">
        <h1>Forgot password</h1>
        <Alert>{error}</Alert>
        {sent ? (
          <Alert kind="success">If an account with this email exists, a reset link is on its way. It works for 30 minutes.</Alert>
        ) : (
          <form onSubmit={onSubmit}>
            <Field label="Email" name="email" type="email" autoComplete="username" required maxLength={254} autoFocus />
            <Button type="submit" className="primary" disabled={busy}>Send reset link</Button>
          </form>
        )}
        <p className="muted"><Link href="/">Back to login</Link></p>
      </div>
    </main>
  );
}

export function TokenPasswordPage({ mode }: { mode: "reset" | "set" }) {
  const { api } = useSession();
  const token = useFragmentToken();
  const [done, setDone] = useState(false);
  const [error, setError] = useState(token ? "" : "This link is not complete. Open it again from the email.");
  const [busy, setBusy] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) return setError("The two passwords are not the same.");
    setBusy(true);
    setError("");
    api
      .publicPost(mode === "reset" ? "/auth/password/reset" : "/auth/password/set", { token, password })
      .then(() => setDone(true))
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <main className="auth-page">
      <div className="auth-box">
        <h1>{mode === "reset" ? "Choose a new password" : "Set your password"}</h1>
        <Alert>{error}</Alert>
        {done ? (
          <>
            <Alert kind="success">Your password is saved. You can log in now.</Alert>
            <Button className="primary" onClick={() => navigate("/", { replace: true })}>Go to login</Button>
          </>
        ) : (
          <form onSubmit={onSubmit}>
            <Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} hint="At least 10 characters, not easy to guess." />
            <Field label="Type it again" name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
            <Button type="submit" className="primary" disabled={busy || !token}>Save password</Button>
          </form>
        )}
      </div>
    </main>
  );
}
