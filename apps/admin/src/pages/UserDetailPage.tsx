import type { ManagedUser } from "@lms/shared";
import { Alert, Button, Card, FormModal, Icon, PageHeader, TextArea, useToast } from "@lms/ui";
import { useState } from "react";
import { StatusBadge, formatDate } from "../components/ui.js";
import { errorText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { InstructorSubjects } from "./InstructorSubjects.js";
import { StudentEnrollments } from "./EnrollmentCards.js";
import { ROLE_PAGES, type RolePage } from "./roles.js";

const t = text.person;

// REQ-ADM-015, 016, 019, 092: one person's details, block / unblock with
// confirmation and an optional reason, and re-send invitation.
export function UserDetailPage({ page: rolePage, id }: { page: RolePage; id: string }) {
  const { api } = useSession();
  const toast = useToast();
  const info = ROLE_PAGES[rolePage];
  const { data: user, error, setData } = useLoad(`user:${id}`, () => api.get<ManagedUser>(`/admin/users/${encodeURIComponent(id)}`));
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const wrongPage = user && user.role !== info.role;

  const onBlock = async (form: FormData) => {
    if (!user) return;
    const reason = String(form.get("reason") ?? "").trim();
    const action = user.status === "blocked" ? "unblock" : "block";
    setData(await api.post<ManagedUser>(`/admin/users/${user.id}/${action}`, reason ? { reason } : {}));
    setConfirming(false);
    toast.success(action === "block" ? t.blocked : t.unblocked);
  };

  const onResend = () => {
    if (!user) return;
    setBusy(true);
    toast.clear();
    api
      .post(`/admin/users/${user.id}/resend-invite`)
      .then(() => toast.success(t.resent(user.email)))
      .catch((e: unknown) => toast.error(errorText(e)))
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
              <Button className={user.status === "blocked" ? "primary" : "danger"} onClick={() => setConfirming(true)}>
                {user.status === "blocked" ? t.unblock : t.block}
              </Button>
            </div>
          </Card>
          {confirming ? (
            <FormModal
              title={user.status === "blocked" ? t.unblockTitle(user.name) : t.blockTitle(user.name)}
              closeLabel={text.common.close}
              cancelLabel={text.common.cancel}
              submitLabel={user.status === "blocked" ? t.confirmUnblock : t.confirmBlock}
              submitClassName={user.status === "blocked" ? "primary" : "danger"}
              errorText={errorText}
              onSubmit={onBlock}
              onClose={() => setConfirming(false)}
            >
              <p>{user.status === "blocked" ? t.unblockHelp : t.blockHelp}</p>
              <TextArea label={t.reason} name="reason" maxLength={500} rows={3} />
            </FormModal>
          ) : null}
          {user.role === "STUDENT" ? <StudentEnrollments studentId={user.id} studentName={user.name} /> : null}
          {user.role === "INSTRUCTOR" ? <InstructorSubjects instructorId={user.id} /> : null}
        </>
      ) : null}
    </>
  );
}
