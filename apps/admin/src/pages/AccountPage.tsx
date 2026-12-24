import { Alert, Button, Card, ConfirmButton, Field, Modal, PageHeader, useToast } from "@lms/ui";
import { useState, type FormEvent } from "react";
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
      <PageHeader title={t.title} />
      <Card>
        <dl className="details">
          <dt>{t.name}</dt><dd>{me.name}</dd>
          <dt>{t.email}</dt><dd>{me.email}</dd>
          <dt>{t.role}</dt><dd>{me.role === "SUPER_ADMIN" ? text.nav.superAdmin : text.nav.admin}</dd>
          <dt>{t.twoFactor}</dt><dd>{me.twoFactorEnabled ? text.common.on : text.common.off}</dd>
        </dl>
      </Card>
      <Card title={t.changeTitle}>
        <p>{t.changeHelp}</p>
        <Button onClick={() => setChanging(true)}>{t.change}</Button>
      </Card>
      <Card title={t.devicesTitle}>
        <p>{t.devicesHelp}</p>
        <ConfirmButton
          label={t.logoutAll}
          question={t.logoutAllQuestion}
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
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onChange = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("newPassword") ?? "");
    if (newPassword !== String(form.get("confirm") ?? "")) return setError(t.notSame);
    setError("");
    setBusy(true);
    api
      .post("/auth/password/change", { currentPassword: String(form.get("currentPassword") ?? ""), newPassword })
      .then(() => {
        toast.success(t.changed);
        onClose();
      })
      .catch((e: unknown) => {
        setError(e instanceof ApiError && e.code === "invalid_credentials" ? t.wrongCurrent : errorText(e));
        setBusy(false);
      });
  };

  return (
    <Modal title={t.changeTitle} closeLabel={text.common.close} onClose={onClose}>
      <form onSubmit={onChange}>
        <Alert>{error}</Alert>
        <Field label={t.current} name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} />
        <Field label={t.newPassword} name="newPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
        <Field label={t.again} name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
        <div className="modal-actions">
          <Button type="submit" className="primary" disabled={busy}>{t.change}</Button>
          <Button onClick={onClose}>{text.common.cancel}</Button>
        </div>
      </form>
    </Modal>
  );
}
