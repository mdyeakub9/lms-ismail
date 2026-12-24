import { Alert, Button, Card, Field, PageHeader } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { ApiError } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { useMe, useSession } from "../lib/session.js";

// REQ-INS-008: change password and "log out on all devices".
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
    if (newPassword !== String(form.get("confirm") ?? "")) return setError(text.account.notSame);
    setBusy(true);
    api
      .post("/auth/password/change", { currentPassword: String(form.get("currentPassword") ?? ""), newPassword })
      .then(() => {
        formEl.reset();
        setDone(text.account.changed);
      })
      .catch((e: unknown) =>
        setError(e instanceof ApiError && e.code === "invalid_credentials" ? text.account.wrongCurrent : errorText(e)),
      )
      .finally(() => setBusy(false));
  };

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
        <div className="messages">
          <Alert>{error}</Alert>
          <Alert kind="success">{done}</Alert>
        </div>
        <form className="narrow" onSubmit={onChange}>
          <Field label={text.account.current} name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} />
          <Field label={text.account.newPassword} name="newPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
          <Field label={text.account.again} name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
          <Button type="submit" className="primary" disabled={busy}>{text.account.change}</Button>
        </form>
      </Card>
      <Card title={text.account.devicesTitle}>
        <p>{text.account.devicesHelp}</p>
        <Button className="danger" onClick={() => void logout(true)}>{text.account.logoutAll}</Button>
      </Card>
    </>
  );
}
