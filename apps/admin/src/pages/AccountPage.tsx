import { Button } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { Alert, Card, Field } from "../components/ui.js";
import { errorText } from "../lib/messages.js";
import { useMe, useSession } from "../lib/session.js";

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
    if (newPassword !== String(form.get("confirm") ?? "")) return setError("The two new passwords are not the same.");
    setBusy(true);
    api
      .post("/auth/password/change", { currentPassword: String(form.get("currentPassword") ?? ""), newPassword })
      .then(() => {
        formEl.reset();
        setDone("Password changed. You were logged out on your other devices.");
      })
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <>
      <h1>My account</h1>
      <Card>
        <dl className="details">
          <dt>Name</dt><dd>{me.name}</dd>
          <dt>Email</dt><dd>{me.email}</dd>
          <dt>Role</dt><dd>{me.role === "SUPER_ADMIN" ? "Super Admin" : "Admin"}</dd>
          <dt>Two-step login</dt><dd>{me.twoFactorEnabled ? "On" : "Off"}</dd>
        </dl>
      </Card>
      <Card title="Change password">
        <Alert>{error}</Alert>
        <Alert kind="success">{done}</Alert>
        <form onSubmit={onChange}>
          <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} />
          <Field label="New password" name="newPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
          <Field label="Type the new password again" name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
          <Button type="submit" className="primary" disabled={busy}>Change password</Button>
        </form>
      </Card>
      <Card title="Devices">
        <p>Log out of this portal on every computer and phone, including this one.</p>
        <Button className="danger" onClick={() => void logout(true)}>Log out on all devices</Button>
      </Card>
    </>
  );
}
