import type { SessionResponse, TicketResponse } from "@lms/shared";
import { Alert, AuthLayout, Button, Field, useToast } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { PORTAL } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";

// REQ-ADM-012: password step, then a 2FA code or recovery code for people who switched it on.

const t = text.login;

type Step = { kind: "password" } | { kind: "code"; ticket: string };

export function LoginPage({ idle }: { idle?: boolean }) {
  const { api, startSession } = useSession();
  const toast = useToast();
  const [step, setStep] = useState<Step>({ kind: "password" });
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
      if (res.status === "ok") return startSession(res.accessToken);
      setStep({ kind: "code", ticket: res.ticket });
    });
  };

  const onCode = (ticket: string) => (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("code") ?? "").trim().toLowerCase();
    const body = /^[0-9]{6}$/.test(value) ? { ticket, code: value } : { ticket, recoveryCode: value };
    void run(async () => {
      const res = await api.publicPost<SessionResponse>("/auth/login/2fa", body);
      await startSession(res.accessToken);
    });
  };

  return (
    <AuthLayout brand={text.nav.brand} title={t.title} subtitle={step.kind === "password" ? t.help : undefined}>
      {idle && step.kind === "password" ? <Alert kind="info">{t.idle}</Alert> : null}

      {step.kind === "password" && (
        <form onSubmit={onPassword}>
          <Field icon="mail" label={t.email} name="email" type="email" autoComplete="username" required maxLength={254} autoFocus />
          <Field icon="lock" label={t.password} name="password" type="password" autoComplete="current-password" required maxLength={128} />
          <Button type="submit" className="primary" disabled={busy}>{t.submit}</Button>
          <p className="auth-links"><Link href="/forgot-password">{t.forgot}</Link></p>
        </form>
      )}

      {step.kind === "code" && (
        <form onSubmit={onCode(step.ticket)}>
          <p>{t.codeHelp}</p>
          <Field icon="shield" label={t.code} name="code" autoComplete="one-time-code" inputMode="text" required maxLength={11} autoFocus />
          <Button type="submit" className="primary" disabled={busy}>{t.continue}</Button>
        </form>
      )}
    </AuthLayout>
  );
}
