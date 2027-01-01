import { Button, Card, ConfirmButton, Field, FormModal, PageHeader, useToast } from "@lms/ui";
import { useState } from "react";
import { TwoFactorCard } from "../components/TwoFactorCard.js";
import { ApiError } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { useMe, useSession } from "../lib/session.js";

// REQ-INS-008: change password, optional two-step login and "log out on all devices".
export function AccountPage() {
  const me = useMe();
  const { logout } = useSession();
  const [changing, setChanging] = useState(false);

  return (
    <>
      <PageHeader title={text.account.title} />
      <Card>
        <dl className="details">
          <dt>{text.account.name}</dt><dd>{me.name}</dd>
          <dt>{text.account.email}</dt><dd>{me.email}</dd>
          <dt>{text.account.role}</dt><dd>{text.nav.role}</dd>
          <dt>{text.account.twoFactor}</dt><dd>{me.twoFactorEnabled ? text.account.on : text.account.off}</dd>
        </dl>
      </Card>
      <Card title={text.account.changeTitle}>
        <p>{text.account.changeHelp}</p>
        <Button onClick={() => setChanging(true)}>{text.account.change}</Button>
      </Card>
      <TwoFactorCard />
      <Card title={text.account.devicesTitle}>
        <p>{text.account.devicesHelp}</p>
        <ConfirmButton
          label={text.account.logoutAll}
          question={text.account.logoutAllQuestion}
          cancelLabel={text.common.cancel}
          onConfirm={() => void logout(true)}
        />
      </Card>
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
