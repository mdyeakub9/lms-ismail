import type { ManagedUser } from "@lms/shared";
import { Button } from "@lms/ui";
import { useId, useState, type FormEvent } from "react";
import { Alert, Card, StatusBadge, formatDate } from "../components/ui.js";
import { errorText } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { ROLE_PAGES, type RolePage } from "./roles.js";

// REQ-ADM-015, 016, 019: one person's details, block / unblock with
// confirmation and an optional reason, and re-send invitation.
export function UserDetailPage({ page: rolePage, id }: { page: RolePage; id: string }) {
  const { api } = useSession();
  const info = ROLE_PAGES[rolePage];
  const { data: user, error, setData } = useLoad(`user:${id}`, () => api.get<ManagedUser>(`/admin/users/${encodeURIComponent(id)}`));
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const reasonId = useId();

  const wrongPage = user && user.role !== info.role;

  const onBlock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    const action = user.status === "blocked" ? "unblock" : "block";
    setBusy(true);
    setActionError("");
    setMessage("");
    api
      .post<ManagedUser>(`/admin/users/${user.id}/${action}`, reason ? { reason } : {})
      .then((updated) => {
        setData(updated);
        setConfirming(false);
        setMessage(action === "block" ? "Blocked. They were logged out everywhere." : "Unblocked. They can log in again.");
      })
      .catch((e: unknown) => setActionError(errorText(e)))
      .finally(() => setBusy(false));
  };

  const onResend = () => {
    if (!user) return;
    setBusy(true);
    setActionError("");
    setMessage("");
    api
      .post(`/admin/users/${user.id}/resend-invite`)
      .then(() => setMessage(`A new invitation was sent to ${user.email}. Older links no longer work.`))
      .catch((e: unknown) => setActionError(errorText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <>
      <p><Link href={`/${rolePage}`}>← {info.title}</Link></p>
      <Alert>{error || (wrongPage ? "Not found, or you are not allowed to see it." : "")}</Alert>
      {user && !wrongPage ? (
        <>
          <h1>{user.name}</h1>
          <Alert kind="success">{message}</Alert>
          <Alert>{actionError}</Alert>
          <Card>
            <dl className="details">
              <dt>Email</dt><dd>{user.email}</dd>
              <dt>Status</dt><dd><StatusBadge status={user.status} /></dd>
              <dt>Email confirmed</dt><dd>{user.emailVerified ? "Yes" : "No"}</dd>
              <dt>Two-step login</dt><dd>{user.twoFactorEnabled ? "On" : "Off"}</dd>
              <dt>Created</dt><dd>{formatDate(user.createdAt)}</dd>
            </dl>
            <div className="actions">
              {user.status === "invited" ? <Button disabled={busy} onClick={onResend}>Re-send invitation</Button> : null}
              {!confirming ? (
                <Button className={user.status === "blocked" ? "primary" : "danger"} onClick={() => setConfirming(true)}>
                  {user.status === "blocked" ? "Unblock" : "Block"}
                </Button>
              ) : null}
            </div>
          </Card>
          {confirming ? (
            <Card title={user.status === "blocked" ? `Unblock ${user.name}?` : `Block ${user.name}?`}>
              <form onSubmit={onBlock}>
                <p>
                  {user.status === "blocked"
                    ? "They will be able to log in again."
                    : "They will be logged out on every device at once and cannot log in until unblocked."}
                </p>
                <div className="field">
                  <label htmlFor={reasonId}>Reason (optional, kept in the audit log)</label>
                  <textarea id={reasonId} name="reason" maxLength={500} rows={3} />
                </div>
                <div className="actions">
                  <Button type="submit" className={user.status === "blocked" ? "primary" : "danger"} disabled={busy}>
                    {user.status === "blocked" ? "Yes, unblock" : "Yes, block"}
                  </Button>
                  <Button onClick={() => setConfirming(false)}>Cancel</Button>
                </div>
              </form>
            </Card>
          ) : null}
        </>
      ) : null}
    </>
  );
}
