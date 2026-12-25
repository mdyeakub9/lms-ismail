import { Badge, Button, ConfirmButton, Field, FormModal, PageHeader, ProfileHeader, SettingsRow, SettingsSection, useToast } from "@lms/ui";
import { useState } from "react";
import { ApiError } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { useMe, useSession } from "../lib/session.js";

// REQ-INS-008: change password and "log out on all devices".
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
        <SettingsRow icon="shield" title={text.account.role}>{text.nav.role}</SettingsRow>
      </SettingsSection>
      <SettingsSection title={text.account.securityTitle} help={text.account.securityHelp}>
        <SettingsRow icon="lock" title={text.account.password} action={<Button onClick={() => setChanging(true)}>{text.account.change}</Button>}>{text.account.changeHelp}</SettingsRow>
        <SettingsRow icon="key" title={text.account.twoFactor} badge={<Badge tone={me.twoFactorEnabled ? "ok" : "warn"}>{me.twoFactorEnabled ? text.account.on : text.account.off}</Badge>}>{text.account.twoFactorHelp}</SettingsRow>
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
      errorText={(e) => (e instanceof ApiError && e.code === "invalid_credentials" ? text.account.wrongCurrent : errorText(e))}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <Field label={text.account.current} name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} />
      <Field label={text.account.newPassword} name="newPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
      <Field label={text.account.again} name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
    </FormModal>
  );
}
