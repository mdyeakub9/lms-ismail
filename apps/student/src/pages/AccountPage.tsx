import type { RecoveryCodesResponse, TwoFactorSetupResponse } from "@lms/shared";
import { Alert, Badge, Button, ConfirmButton, Field, FormModal, PageHeader, ProfileHeader, SettingsRow, SettingsSection, useToast } from "@lms/ui";
import { useState } from "react";
import { QrCode } from "../components/QrCode.js";
import { ApiError } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { useMe, useSession } from "../lib/session.js";

// REQ-STU-010: name and email, change password, optional 2FA, log out everywhere.
export function AccountPage() {
  const me = useMe();
  const { logout } = useSession();
  const [changing, setChanging] = useState(false);
  return (
    <>
      <PageHeader title={text.account.title} help={text.account.help} />
      <ProfileHeader name={me.name} detail={me.email}>
        <Badge tone="neutral">{text.nav.role}</Badge>
        <Badge tone={me.twoFactorEnabled ? "ok" : "neutral"}>{me.twoFactorEnabled ? text.account.twoFactorIsOn : text.account.twoFactorIsOff}</Badge>
      </ProfileHeader>
      <SettingsSection title={text.account.profileTitle} help={text.account.profileHelp}>
        <SettingsRow icon="user" title={text.account.name}>{me.name}</SettingsRow>
        <SettingsRow icon="mail" title={text.account.email}>{me.email}</SettingsRow>
      </SettingsSection>
      <SettingsSection title={text.account.securityTitle} help={text.account.securityHelp}>
        <SettingsRow icon="lock" title={text.account.password} action={<Button onClick={() => setChanging(true)}>{text.account.change}</Button>}>{text.account.changeHelp}</SettingsRow>
        <TwoFactor />
      </SettingsSection>
      <SettingsSection title={text.account.devicesTitle} help={text.account.devicesNote}>
        <SettingsRow icon="logout" title={text.account.logoutTitle} action={<Button onClick={() => void logout()}>{text.nav.logout}</Button>}>{text.account.logoutHelp}</SettingsRow>
        <SettingsRow
          icon="devices"
          title={text.account.everywhereTitle}
          action={
            <ConfirmButton
              label={text.account.logoutAll}
              question={text.account.logoutAllQuestion}
              cancelLabel={text.common.cancel}
              onConfirm={() => void logout(true)}
            />
          }
        >
          {text.account.devicesHelp}
        </SettingsRow>
      </SettingsSection>
      {changing ? <ChangePassword onClose={() => setChanging(false)} /> : null}
    </>
  );
}

function ChangePassword({ onClose }: { onClose: () => void }) {
  const { api } = useSession();
  const toast = useToast();

  const onSubmit = (form: FormData) => {
    const newPassword = String(form.get("newPassword") ?? "");
    if (newPassword !== String(form.get("confirm") ?? "")) return text.account.notSame;
    return api.post("/auth/password/change", { currentPassword: String(form.get("currentPassword") ?? ""), newPassword }).then(() => {
      toast.success(text.account.changed);
      onClose();
    });
  };

  return (
    <FormModal
      title={text.account.changeTitle}
      closeLabel={text.common.close}
      cancelLabel={text.common.cancel}
      submitLabel={text.account.change}
      errorText={(e) => accountError(e, text.account.wrongPassword)}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <Field label={text.account.current} name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} />
      <Field label={text.account.newPassword} name="newPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={128} hint={text.password.newPasswordHint} />
      <Field label={text.account.again} name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
    </FormModal>
  );
}

/** The API's "invalid_credentials" means something more precise on this page. */
function accountError(error: unknown, wrong: string): string {
  return error instanceof ApiError && error.code === "invalid_credentials" ? wrong : errorText(error);
}

type Step = { kind: "idle" | "off" } | { kind: "scan"; setup: TwoFactorSetupResponse } | { kind: "codes"; codes: string[] };

// REQ-API-012: a student may switch two-step login on, and off with password and code.
function TwoFactor() {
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
        title={text.account.twoFactorTitle}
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
        // These codes are shown only once, so they stay in the page until the student says they are saved.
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
          errorText={(e) => accountError(e, text.account.twoFactorError)}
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
