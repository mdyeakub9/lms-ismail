import { Badge, Button, ConfirmButton, Field, FormModal, PageHeader, ProfileHeader, SettingsRow, SettingsSection, useToast } from "@lms/ui";
import { useState } from "react";
import { ApiError } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { useMe, useSession } from "../lib/session.js";

const t = text.account;

// REQ-ADM-012: change password and "log out on all devices".
export function AccountPage() {
  const me = useMe();
  const { logout } = useSession();
  const [changing, setChanging] = useState(false);

  return (
    <>
      <PageHeader title={t.title} help={t.help} />
      <ProfileHeader name={me.name} detail={me.email}>
        <Badge tone="neutral">{me.role === "SUPER_ADMIN" ? text.nav.superAdmin : text.nav.admin}</Badge>
        <Badge tone={me.twoFactorEnabled ? "ok" : "neutral"}>{me.twoFactorEnabled ? t.twoFactorIsOn : t.twoFactorIsOff}</Badge>
      </ProfileHeader>
      <SettingsSection title={t.profileTitle} help={t.profileHelp}>
        <SettingsRow icon="user" title={t.name}>{me.name}</SettingsRow>
        <SettingsRow icon="mail" title={t.email}>{me.email}</SettingsRow>
        <SettingsRow icon="shield" title={t.role}>{me.role === "SUPER_ADMIN" ? text.nav.superAdmin : text.nav.admin}</SettingsRow>
      </SettingsSection>
      <SettingsSection title={t.securityTitle} help={t.securityHelp}>
        <SettingsRow icon="lock" title={t.password} action={<Button onClick={() => setChanging(true)}>{t.change}</Button>}>{t.changeHelp}</SettingsRow>
        <SettingsRow icon="key" title={t.twoFactor} badge={<Badge tone={me.twoFactorEnabled ? "ok" : "warn"}>{me.twoFactorEnabled ? text.common.on : text.common.off}</Badge>}>{t.twoFactorHelp}</SettingsRow>
      </SettingsSection>
      <SettingsSection title={t.devicesTitle} help={t.devicesNote}>
        <SettingsRow icon="logout" title={t.logoutTitle} action={<Button onClick={() => void logout()}>{text.nav.logout}</Button>}>{t.logoutHelp}</SettingsRow>
        <SettingsRow
          icon="devices"
          title={t.everywhereTitle}
          action={
            <ConfirmButton
              label={t.logoutAll}
              question={t.logoutAllQuestion}
              cancelLabel={text.common.cancel}
              onConfirm={() => void logout(true)}
            />
          }
        >
          {t.devicesHelp}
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
    if (newPassword !== String(form.get("confirm") ?? "")) return t.notSame;
    return api.post("/auth/password/change", { currentPassword: String(form.get("currentPassword") ?? ""), newPassword }).then(() => {
      toast.success(t.changed);
      onClose();
    });
  };

  return (
    <FormModal
      title={t.changeTitle}
      closeLabel={text.common.close}
      cancelLabel={text.common.cancel}
      submitLabel={t.change}
      errorText={(e) => (e instanceof ApiError && e.code === "invalid_credentials" ? t.wrongCurrent : errorText(e))}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <Field label={t.current} name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} />
      <Field label={t.newPassword} name="newPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
      <Field label={t.again} name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
    </FormModal>
  );
}
