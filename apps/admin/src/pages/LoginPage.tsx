import type { RecoveryCodesResponse, SessionResponse, TicketResponse, TwoFactorSetupResponse } from "@lms/shared";
import { Button } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { QrCode } from "../components/QrCode.js";
import { Alert, Field } from "../components/ui.js";
import { PORTAL } from "../lib/api.js";
import { errorText } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";

// REQ-ADM-012: password step, then a 2FA code (or recovery code), or the
// first-time 2FA setup that ends by showing the recovery codes once.

type Step =
  | { kind: "password" }
  | { kind: "code"; ticket: string }
  | { kind: "setup"; ticket: string; setup: TwoFactorSetupResponse }
  | { kind: "recovery"; accessToken: string; codes: string[] };

export function LoginPage({ idle }: { idle?: boolean }) {
  const { api, startSession } = useSession();
  const [step, setStep] = useState<Step>({ kind: "password" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(errorText(e));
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
      if (res.status === "two_factor_required") return setStep({ kind: "code", ticket: res.ticket });
      const setup = await api.publicPost<TwoFactorSetupResponse>("/auth/login/2fa-setup", { ticket: res.ticket });
      setStep({ kind: "setup", ticket: res.ticket, setup });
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

  const onSetup = (ticket: string) => (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    void run(async () => {
      const res = await api.publicPost<SessionResponse & RecoveryCodesResponse>("/auth/login/2fa-setup/confirm", { ticket, code });
      setStep({ kind: "recovery", accessToken: res.accessToken, codes: res.recoveryCodes });
    });
  };

  return (
    <main className="auth-page">
      <div className="auth-box">
        <h1>Admin portal</h1>
        {idle && step.kind === "password" ? <Alert kind="info">You were logged out after 30 minutes without activity.</Alert> : null}
        <Alert>{error}</Alert>

        {step.kind === "password" && (
          <form onSubmit={onPassword}>
            <Field label="Email" name="email" type="email" autoComplete="username" required maxLength={254} autoFocus />
            <Field label="Password" name="password" type="password" autoComplete="current-password" required maxLength={128} />
            <Button type="submit" className="primary" disabled={busy}>Log in</Button>
            <p className="muted"><Link href="/forgot-password">Forgot password?</Link></p>
          </form>
        )}

        {step.kind === "code" && (
          <form onSubmit={onCode(step.ticket)}>
            <p>Enter the 6-digit code from your authenticator app. If you lost your phone, enter one of your recovery codes.</p>
            <Field label="Code" name="code" autoComplete="one-time-code" inputMode="text" required maxLength={11} autoFocus />
            <Button type="submit" className="primary" disabled={busy}>Continue</Button>
          </form>
        )}

        {step.kind === "setup" && (
          <form onSubmit={onSetup(step.ticket)}>
            <p>
              Two-step login is required for staff. Scan this QR code with an authenticator app (Google Authenticator,
              Microsoft Authenticator, Authy), then enter the 6-digit code it shows.
            </p>
            <div className="qr-box">
              <QrCode value={step.setup.otpauthUri} />
            </div>
            <p className="muted">Cannot scan? Type this key into the app:</p>
            <code className="secret">{step.setup.secret}</code>
            <Field label="Code" name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required maxLength={6} />
            <Button type="submit" className="primary" disabled={busy}>Turn on two-step login</Button>
          </form>
        )}

        {step.kind === "recovery" && (
          <div>
            <Alert kind="info">Save these recovery codes now. They are shown only once. Each one works once if you lose your phone.</Alert>
            <ol className="codes">
              {step.codes.map((code) => (
                <li key={code}><code>{code}</code></li>
              ))}
            </ol>
            <Button className="primary" disabled={busy} onClick={() => void run(() => startSession(step.accessToken))}>
              I saved them, continue
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
