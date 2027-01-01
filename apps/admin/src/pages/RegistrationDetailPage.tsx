import { formatMoney, type AdminRegistration } from "@lms/shared";
import { Alert, Card, ConfirmButton, Icon, PageHeader, useToast } from "@lms/ui";
import { useState } from "react";
import { formatDate, RegistrationStatusBadge } from "../components/ui.js";
import { ApiError } from "../lib/api.js";
import { errorText, paymentText, registrationText as t } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

// REQ-ADM-081: one paid registration, with "done" and "back to in progress".
export function RegistrationDetailPage({ id }: { id: string }) {
  const { api } = useSession();
  const toast = useToast();
  const path = `/admin/registrations/${encodeURIComponent(id)}`;
  const { data: registration, error, setData, reload } = useLoad(path, () => api.get<AdminRegistration>(path));
  const [busy, setBusy] = useState(false);

  const change = (step: "done" | "reopen") => {
    setBusy(true);
    toast.clear();
    api
      .post<AdminRegistration>(`${path}/${step}`, {})
      .then((saved) => {
        setData(saved);
        toast.success(t.saved);
      })
      .catch((e: unknown) => {
        const faster = e instanceof ApiError && e.code === "invalid_status";
        toast.error(faster ? t.statusChanged : errorText(e));
        if (faster) reload();
      })
      .finally(() => setBusy(false));
  };

  const back = <Link href="/registrations"><Icon name="back" size={16} />{t.title}</Link>;
  if (error) return <><div className="back">{back}</div><Alert>{error}</Alert></>;
  if (!registration) return null;
  const { student, payment, status } = registration;

  return (
    <>
      <PageHeader title={t.detailTitle(student.name)} badge={<RegistrationStatusBadge status={status} />} back={back} />
      <div className="with-aside">
        <Card title={paymentText.detailsTitle}>
          <dl className="details">
            <dt>{t.colStudent}</dt><dd><Link href={`/students/${student.id}`}>{student.name}</Link><span className="sub">{student.email}</span></dd>
            <dt>{t.payment}</dt><dd><Link href={`/payments/${payment.id}`}>{formatMoney(payment.amountMinor, payment.currency)}</Link></dd>
            {payment.paidAt ? <><dt>{t.colPaid}</dt><dd>{formatDate(payment.paidAt)}</dd></> : null}
          </dl>
        </Card>
        <div className="stack aside">
          <Card title={t.work}>
            {status === "IN_PROGRESS" ? (
              <ConfirmButton label={t.markDone} question={t.markDoneQuestion} cancelLabel={paymentText.cancel} className="primary" disabled={busy} onConfirm={() => change("done")} />
            ) : status === "DONE" ? (
              <ConfirmButton label={t.reopen} question={t.reopenQuestion} cancelLabel={paymentText.cancel} className="" disabled={busy} onConfirm={() => change("reopen")} />
            ) : (
              <p className="muted">{t.cancelledHelp}</p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
