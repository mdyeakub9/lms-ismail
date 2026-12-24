import type { ManagedUser } from "@lms/shared";
import { Alert, Button, Card, Icon, PageHeader } from "@lms/ui";
import { useId, useState, type FormEvent } from "react";
import { StatusBadge, formatDate } from "../components/ui.js";
import { errorText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { StudentEnrollments } from "./EnrollmentCards.js";
import { ROLE_PAGES, type RolePage } from "./roles.js";

const t = text.person;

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
        setMessage(action === "block" ? t.blocked : t.unblocked);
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
      .then(() => setMessage(t.resent(user.email)))
      .catch((e: unknown) => setActionError(errorText(e)))
      .finally(() => setBusy(false));
  };

  const back = <Link href={`/${rolePage}`}><Icon name="back" size={16} />{info.title}</Link>;

  return (
    <>
      {user && !wrongPage ? null : <div className="back">{back}</div>}
      <Alert>{error || (wrongPage ? text.common.notFound : "")}</Alert>
      {user && !wrongPage ? (
        <>
          <PageHeader title={user.name} badge={<StatusBadge status={user.status} />} back={back} />
          <Alert kind="success">{message}</Alert>
          <Alert>{actionError}</Alert>
          <Card title={t.detailsTitle}>
            <dl className="details">
              <dt>{t.email}</dt><dd>{user.email}</dd>
              <dt>{t.status}</dt><dd><StatusBadge status={user.status} /></dd>
              <dt>{t.verified}</dt><dd>{user.emailVerified ? text.common.yes : text.common.no}</dd>
              <dt>{t.twoFactor}</dt><dd>{user.twoFactorEnabled ? text.common.on : text.common.off}</dd>
              <dt>{t.created}</dt><dd>{formatDate(user.createdAt)}</dd>
            </dl>
            <div className="actions">
              {user.status === "invited" ? <Button disabled={busy} onClick={onResend}>{t.resend}</Button> : null}
              {!confirming ? (
                <Button className={user.status === "blocked" ? "primary" : "danger"} onClick={() => setConfirming(true)}>
                  {user.status === "blocked" ? t.unblock : t.block}
                </Button>
              ) : null}
            </div>
          </Card>
          {confirming ? (
            <Card title={user.status === "blocked" ? t.unblockTitle(user.name) : t.blockTitle(user.name)}>
              <form onSubmit={onBlock}>
                <p>
                  {user.status === "blocked"
                    ? t.unblockHelp
                    : t.blockHelp}
                </p>
                <div className="field">
                  <label htmlFor={reasonId}>{t.reason}</label>
                  <textarea id={reasonId} name="reason" maxLength={500} rows={3} />
                </div>
                <div className="actions">
                  <Button type="submit" className={user.status === "blocked" ? "primary" : "danger"} disabled={busy}>
                    {user.status === "blocked" ? t.confirmUnblock : t.confirmBlock}
                  </Button>
                  <Button onClick={() => setConfirming(false)}>{text.common.cancel}</Button>
                </div>
              </form>
            </Card>
          ) : null}
          {user.role === "STUDENT" ? <StudentEnrollments studentId={user.id} studentName={user.name} /> : null}
        </>
      ) : null}
    </>
  );
}
