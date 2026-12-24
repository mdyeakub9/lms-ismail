import { Alert, Button, Field } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { AuthLayout } from "../components/AuthLayout.js";
import { useFragmentToken } from "../lib/fragment.js";
import { errorText, text } from "../lib/messages.js";
import { Link, navigate } from "../lib/router.js";
import { useSession } from "../lib/session.js";

// REQ-STU-010: forgot password, the reset link page and the invitation
// (set-password) page.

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
    <AuthLayout title={text.password.forgotTitle}>
      <Alert>{error}</Alert>
      {sent ? (
        <Alert kind="success">{text.password.forgotSent}</Alert>
      ) : (
        <form onSubmit={onSubmit}>
          <Field label={text.login.email} name="email" type="email" autoComplete="username" required maxLength={254} autoFocus />
          <Button type="submit" className="primary" disabled={busy}>{text.password.sendLink}</Button>
        </form>
      )}
      <p className="auth-links"><Link href="/login">{text.password.backToLogin}</Link></p>
    </AuthLayout>
  );
}

export function TokenPasswordPage({ mode }: { mode: "reset" | "set" }) {
  const { api } = useSession();
  const token = useFragmentToken();
  const [done, setDone] = useState(false);
  const [error, setError] = useState(token ? "" : text.password.incompleteLink);
  const [busy, setBusy] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) return setError(text.password.notSame);
    setBusy(true);
    setError("");
    api
      .publicPost(mode === "reset" ? "/auth/password/reset" : "/auth/password/set", { token, password })
      .then(() => setDone(true))
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <AuthLayout title={mode === "reset" ? text.password.resetTitle : text.password.setTitle}>
      <Alert>{error}</Alert>
      {done ? (
        <>
          <Alert kind="success">{text.password.saved}</Alert>
          <Button className="primary" onClick={() => navigate("/login", { replace: true })}>{text.password.goToLogin}</Button>
        </>
      ) : (
        <form onSubmit={onSubmit}>
          <Field label={text.password.newPassword} name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} hint={text.password.newPasswordHint} />
          <Field label={text.password.again} name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
          <Button type="submit" className="primary" disabled={busy || !token}>{text.password.savePassword}</Button>
        </form>
      )}
    </AuthLayout>
  );
}
