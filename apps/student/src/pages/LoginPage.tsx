import type { SessionResponse, TicketResponse } from "@lms/shared";
import { Button, Field, useToast } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { AuthLayout } from "../components/AuthLayout.js";
import { PORTAL } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";

// REQ-STU-010: password step, then a 2FA code or recovery code for students who switched it on.
export function LoginPage() {
  const { api, startSession } = useSession();
  const toast = useToast();
  const [ticket, setTicket] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    toast.clear();
    try {
      await work();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const onPassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const res = await api.publicPost<SessionResponse | TicketResponse>("/auth/login", {
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
        portal: PORTAL,
      });
      if (res.status === "ok") await startSession(res.accessToken);
      else setTicket(res.ticket);
    });
  };

  const onCode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("code") ?? "").trim().toLowerCase();
    const body = /^[0-9]{6}$/.test(value) ? { ticket, code: value } : { ticket, recoveryCode: value };
    void run(async () => {
      const res = await api.publicPost<SessionResponse>("/auth/login/2fa", body);
      await startSession(res.accessToken);
    });
  };

  if (ticket !== null) {
    return (
      <AuthLayout title={text.login.codeTitle} subtitle={text.login.codeHelp}>
        <form onSubmit={onCode}>
          <Field icon="shield" label={text.login.code} name="code" autoComplete="one-time-code" inputMode="text" required maxLength={11} autoFocus />
          <Button type="submit" className="primary" disabled={busy}>{text.login.continue}</Button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={text.login.title} subtitle={text.login.subtitle}>
      <form onSubmit={onPassword}>
        <Field icon="mail" label={text.login.email} name="email" type="email" autoComplete="username" required maxLength={254} autoFocus />
        <Field icon="lock" label={text.login.password} name="password" type="password" autoComplete="current-password" required maxLength={128} />
        <Button type="submit" className="primary" disabled={busy}>{text.login.submit}</Button>
      </form>
      <ul className="auth-links">
        <li><Link href="/forgot-password">{text.login.forgot}</Link></li>
        <li><Link href="/resend-confirmation">{text.login.resend}</Link></li>
        <li>{text.login.noAccount} <Link href="/register">{text.login.register}</Link></li>
      </ul>
    </AuthLayout>
  );
}
