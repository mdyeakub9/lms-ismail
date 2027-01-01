import type { RecoveryCodesResponse, TwoFactorSetupResponse } from "@lms/shared";
import { Alert, Badge, Button, Field, FormModal, SettingsRow, useToast } from "@lms/ui";
import { useState } from "react";
import { ApiError } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { useMe, useSession } from "../lib/session.js";
import { QrCode } from "./QrCode.js";

type Step = { kind: "idle" | "off" } | { kind: "scan"; setup: TwoFactorSetupResponse } | { kind: "codes"; codes: string[] };

// REQ-INS-008, REQ-API-012: two-step login is optional; on with a code, off with password and code.
export function TwoFactorCard() {
  const { api, reloadMe } = useSession();
  const toast = useToast();
  const me = useMe();
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [busy, setBusy] = useState(false);
  const close = () => setStep({ kind: "idle" });
  // It is on from the moment the codes appear, also before the account is loaded again.
  const on = me.twoFactorEnabled || step.kind === "codes";

  const run = (work: () => Promise<void>) => {
    setBusy(true);
    toast.clear();
    work()
      .catch((e: unknown) => toast.error(errorText(e)))
      .finally(() => setBusy(false));
  };

  const onStart = () => run(async () => setStep({ kind: "scan", setup: await api.post<TwoFactorSetupResponse>("/auth/2fa/setup") }));

  const onConfirm = async (form: FormData) => {
    const { recoveryCodes } = await api.post<RecoveryCodesResponse>("/auth/2fa/confirm", { code: String(form.get("code") ?? "").trim() });
    setStep({ kind: "codes", codes: recoveryCodes });
  };

  const onDisable = async (form: FormData) => {
    await api.post("/auth/2fa/disable", { password: String(form.get("password") ?? ""), code: String(form.get("code") ?? "").trim() });
    await reloadMe();
    toast.success(text.account.turnedOff);
    close();
  };

  const codeField = (
    <Field label={text.account.code} name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required maxLength={6} />
  );

  return (
    <>
      <SettingsRow
        icon="key"
        title={text.account.twoFactor}
        badge={<Badge tone={on ? "ok" : "neutral"}>{on ? text.account.on : text.account.off}</Badge>}
        action={
          step.kind === "codes" ? null : me.twoFactorEnabled ? (
            <Button className="danger" onClick={() => setStep({ kind: "off" })}>{text.account.turnOffShort}</Button>
          ) : (
            <Button className="primary" disabled={busy} onClick={onStart}>{text.account.turnOn}</Button>
          )
        }
      >
        {on ? text.account.twoFactorOnHelp : text.account.twoFactorOffHelp}
      </SettingsRow>
      {step.kind === "codes" ? (
        // These codes are shown only once, so they stay in the page until the person says they are saved.
        <div className="settings-more">
          <Alert kind="info">{text.account.saveCodes}</Alert>
          <ol className="codes">{step.codes.map((code) => <li key={code}><code>{code}</code></li>)}</ol>
          <Button
            className="primary"
            disabled={busy}
            onClick={() => run(async () => {
              await reloadMe();
              close();
            })}
          >
            {text.account.savedCodes}
          </Button>
        </div>
      ) : null}
      {step.kind === "scan" ? (
        <FormModal
          title={text.account.turnOnTitle}
          closeLabel={text.common.close}
          cancelLabel={text.common.cancel}
          submitLabel={text.account.confirmCode}
          errorText={errorText}
          onSubmit={onConfirm}
          onClose={close}
        >
          <p>{text.account.scanHelp}</p>
          <div className="qr-box"><QrCode value={step.setup.otpauthUri} /></div>
          <p className="muted">{text.account.cannotScan}</p>
          <code className="secret">{step.setup.secret}</code>
          {codeField}
        </FormModal>
      ) : step.kind === "off" ? (
        <FormModal
          title={text.account.turnOff}
          closeLabel={text.common.close}
          cancelLabel={text.common.cancel}
          submitLabel={text.account.turnOff}
          submitClassName="danger"
          errorText={(e) => (e instanceof ApiError && e.code === "invalid_credentials" ? text.account.twoFactorError : errorText(e))}
          onSubmit={onDisable}
          onClose={close}
        >
          <Field label={text.account.password} name="password" type="password" autoComplete="current-password" required maxLength={128} />
          {codeField}
        </FormModal>
      ) : null}
    </>
  );
}
