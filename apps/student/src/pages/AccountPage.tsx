import type { RecoveryCodesResponse, TwoFactorSetupResponse } from "@lms/shared";
import { Alert, Button, Card, Field, PageHeader } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { QrCode } from "../components/QrCode.js";
import { ApiError } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { useMe, useSession } from "../lib/session.js";

// REQ-STU-010: name and email, change password, optional 2FA, log out everywhere.
export function AccountPage() {
  const me = useMe();
  const { logout } = useSession();
  return (
    <>
      <PageHeader title={text.account.title} />
      <Card>
        <dl className="details">
          <dt>{text.account.name}</dt><dd>{me.name}</dd>
          <dt>{text.account.email}</dt><dd>{me.email}</dd>
        </dl>
      </Card>
      <ChangePassword />
      <TwoFactor />
      <Card title={text.account.devicesTitle}>
        <p>{text.account.devicesHelp}</p>
        <Button className="danger" onClick={() => void logout(true)}>{text.account.logoutAll}</Button>
      </Card>
    </>
  );
}

function ChangePassword() {
  const { api } = useSession();
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const newPassword = String(form.get("newPassword") ?? "");
    setError("");
    setDone("");
    if (newPassword !== String(form.get("confirm") ?? "")) return setError(text.account.notSame);
    setBusy(true);
    api
      .post("/auth/password/change", { currentPassword: String(form.get("currentPassword") ?? ""), newPassword })
      .then(() => {
        formEl.reset();
        setDone(text.account.changed);
      })
      .catch((e: unknown) => setError(accountError(e, text.account.wrongPassword)))
      .finally(() => setBusy(false));
  };

  return (
    <Card title={text.account.changeTitle}>
      <Alert>{error}</Alert>
      <Alert kind="success">{done}</Alert>
      <form className="narrow" onSubmit={onSubmit}>
        <Field label={text.account.current} name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} />
        <Field label={text.account.newPassword} name="newPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={128} hint={text.password.newPasswordHint} />
        <Field label={text.account.again} name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
        <Button type="submit" className="primary" disabled={busy}>{text.account.change}</Button>
      </form>
    </Card>
  );
}

/** The API's "invalid_credentials" means something more precise on this page. */
function accountError(error: unknown, wrong: string): string {
  return error instanceof ApiError && error.code === "invalid_credentials" ? wrong : errorText(error);
}

type Setup = { kind: "idle" } | { kind: "scan"; setup: TwoFactorSetupResponse } | { kind: "codes"; codes: string[] };

// REQ-API-012: a student may switch two-step login on, and off with password and code.
function TwoFactor() {
  const { api, reloadMe } = useSession();
  const me = useMe();
  const [step, setStep] = useState<Setup>({ kind: "idle" });
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  const run = (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setDone("");
    work()
      .catch((e: unknown) => setError(accountError(e, text.account.twoFactorError)))
      .finally(() => setBusy(false));
  };

  const onStart = () => run(async () => setStep({ kind: "scan", setup: await api.post<TwoFactorSetupResponse>("/auth/2fa/setup") }));

  const onConfirm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    run(async () => {
      const { recoveryCodes } = await api.post<RecoveryCodesResponse>("/auth/2fa/confirm", { code });
      setStep({ kind: "codes", codes: recoveryCodes });
    });
  };

  const onDisable = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run(async () => {
      await api.post("/auth/2fa/disable", { password: String(form.get("password") ?? ""), code: String(form.get("code") ?? "").trim() });
      await reloadMe();
      setDone(text.account.turnedOff);
    });
  };

  const codeField = (
    <Field label={text.account.code} name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required maxLength={6} />
  );

  return (
    <Card title={text.account.twoFactorTitle}>
      <Alert>{error}</Alert>
      <Alert kind="success">{done}</Alert>
      {step.kind === "codes" ? (
        <>
          <Alert kind="info">{text.account.saveCodes}</Alert>
          <ol className="codes">{step.codes.map((code) => <li key={code}><code>{code}</code></li>)}</ol>
          <Button
            className="primary"
            disabled={busy}
            onClick={() => run(async () => {
              await reloadMe();
              setStep({ kind: "idle" });
            })}
          >
            {text.account.savedCodes}
          </Button>
        </>
      ) : step.kind === "scan" ? (
        <form className="narrow" onSubmit={onConfirm}>
          <p>{text.account.scanHelp}</p>
          <div className="qr-box"><QrCode value={step.setup.otpauthUri} /></div>
          <p className="muted">{text.account.cannotScan}</p>
          <code className="secret">{step.setup.secret}</code>
          {codeField}
          <div className="actions">
            <Button type="submit" className="primary" disabled={busy}>{text.account.confirmCode}</Button>
            <Button onClick={() => setStep({ kind: "idle" })}>{text.common.cancel}</Button>
          </div>
        </form>
      ) : me.twoFactorEnabled ? (
        <form className="narrow" onSubmit={onDisable}>
          <p>{text.account.twoFactorOnHelp}</p>
          <Field label={text.account.password} name="password" type="password" autoComplete="current-password" required maxLength={128} />
          {codeField}
          <Button type="submit" className="danger" disabled={busy}>{text.account.turnOff}</Button>
        </form>
      ) : (
        <>
          <p>{text.account.twoFactorOffHelp}</p>
          <Button className="primary" disabled={busy} onClick={onStart}>{text.account.turnOn}</Button>
        </>
      )}
    </Card>
  );
}
