import { Alert, Button, Card, Field, PageHeader } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { errorText, text } from "../lib/messages.js";
import { useMe, useSession } from "../lib/session.js";

const t = text.account;

// REQ-ADM-012: change password and "log out on all devices".
export function AccountPage() {
  const me = useMe();
  const { api, logout } = useSession();
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  const onChange = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const newPassword = String(form.get("newPassword") ?? "");
    setError("");
    setDone("");
    if (newPassword !== String(form.get("confirm") ?? "")) return setError(t.notSame);
    setBusy(true);
    api
      .post("/auth/password/change", { currentPassword: String(form.get("currentPassword") ?? ""), newPassword })
      .then(() => {
        formEl.reset();
        setDone(t.changed);
      })
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setBusy(false));
  };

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
        <div className="messages">
          <Alert>{error}</Alert>
          <Alert kind="success">{done}</Alert>
        </div>
        <form className="narrow" onSubmit={onChange}>
          <Field label={t.current} name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} />
          <Field label={t.newPassword} name="newPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
          <Field label={t.again} name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
          <Button type="submit" className="primary" disabled={busy}>{t.change}</Button>
        </form>
      </Card>
      <Card title={t.devicesTitle}>
        <p>{t.devicesHelp}</p>
        <Button className="danger" onClick={() => void logout(true)}>{t.logoutAll}</Button>
      </Card>
    </>
  );
}
