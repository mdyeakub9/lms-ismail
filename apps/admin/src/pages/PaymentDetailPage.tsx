import { COURSE_TEXT_LIMITS, formatMoney, type AdminPayment } from "@lms/shared";
import { Alert, Button, Card, Icon, PageHeader, TextArea } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { formatDate, PaymentStatusBadge } from "../components/ui.js";
import { ApiError } from "../lib/api.js";
import { errorText, paymentText as t } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

type Step = "confirm" | "reject" | "refund";
const DONE = { confirm: t.confirmed, reject: t.rejected, refund: t.refunded } as const;

// REQ-ADM-041, 042: one payment, with confirm, reject and refund.
export function PaymentDetailPage({ id }: { id: string }) {
  const { api } = useSession();
  const path = `/admin/payments/${encodeURIComponent(id)}`;
  const { data: payment, error, setData, reload } = useLoad(path, () => api.get<AdminPayment>(path));
  const [asking, setAsking] = useState<Step | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = (step: Step, reason?: string) => {
    setBusy(true);
    setActionError("");
    setMessage("");
    api
      .post<AdminPayment>(`${path}/${step}`, reason === undefined ? {} : { reason })
      .then((updated) => {
        setData(updated);
        setAsking(null);
        setMessage(step === "confirm" ? DONE.confirm : step === "reject" ? DONE.reject : DONE.refund);
      })
      .catch((e: unknown) => {
        // Another admin was faster: show what the payment is now.
        const changed = e instanceof ApiError && e.code === "invalid_status";
        setActionError(changed ? t.statusChanged : errorText(e));
        if (changed) {
          setAsking(null);
          reload();
        }
      })
      .finally(() => setBusy(false));
  };

  const back = <Link href="/payments"><Icon name="back" size={16} />{t.back}</Link>;
  if (error) return <><div className="back">{back}</div><Alert>{error}</Alert></>;
  if (!payment) return null;

  const { student, course, decidedBy, decidedAt, refundedBy, refundedAt } = payment;
  return (
    <>
      <PageHeader
        title={t.detailTitle(formatMoney(payment.amountMinor, payment.currency))}
        badge={<PaymentStatusBadge status={payment.status} />}
        back={back}
      />
      <Alert kind="success">{message}</Alert>
      <Alert>{actionError}</Alert>
      <div className="with-aside">
        <Card title={t.detailsTitle}>
          <dl className="details">
            <dt>{t.colStudent}</dt><dd><Link href={`/students/${student.id}`}>{student.name}</Link><span className="sub">{student.email}</span></dd>
            <dt>{t.colCourse}</dt><dd><Link href={`/courses/${course.id}`}>{course.title}</Link></dd>
            <dt>{t.colAmount}</dt><dd className="amount">{formatMoney(payment.amountMinor, payment.currency)}</dd>
            <dt>{t.colMethod}</dt><dd>{payment.methodName}</dd>
            <dt>{t.transactionId}</dt><dd>{payment.transactionId ?? t.noTransactionId}</dd>
            <dt>{t.colDate}</dt><dd>{formatDate(payment.createdAt)}</dd>
            {decidedBy && decidedAt ? (
              <><dt>{payment.status === "REJECTED" ? t.rejectedBy : t.confirmedBy}</dt><dd>{t.byAt(decidedBy.name, formatDate(decidedAt))}</dd></>
            ) : null}
            {refundedBy && refundedAt ? <><dt>{t.refundedBy}</dt><dd>{t.byAt(refundedBy.name, formatDate(refundedAt))}</dd></> : null}
            {payment.reason ? <><dt>{t.reason}</dt><dd className="plain">{payment.reason}</dd></> : null}
          </dl>
        </Card>
        <div className="stack aside">
          <Card title={t.decisionTitle}>
            {asking === "confirm" ? (
              <>
                <p>{t.confirmQuestion}</p>
                <div className="actions">
                  <Button className="primary" disabled={busy} autoFocus onClick={() => run("confirm")}>{t.confirmYes}</Button>
                  <Button onClick={() => setAsking(null)}>{t.cancel}</Button>
                </div>
              </>
            ) : asking ? (
              <ReasonForm key={asking} step={asking} busy={busy} onCancel={() => setAsking(null)} onSubmit={(reason) => run(asking, reason)} />
            ) : payment.status === "PENDING" ? (
              <div className="decision">
                <p className="muted">{t.checkHelp}</p>
                <Button className="primary" icon="check" disabled={busy} onClick={() => setAsking("confirm")}>{t.confirm}</Button>
                <Button disabled={busy} onClick={() => setAsking("reject")}>{t.reject}</Button>
              </div>
            ) : payment.status === "CONFIRMED" ? (
              <div className="decision">
                <Button className="danger" disabled={busy} onClick={() => setAsking("refund")}>{t.refund}</Button>
              </div>
            ) : (
              <p className="muted">{t.noDecision}</p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function ReasonForm({ step, busy, onSubmit, onCancel }: { step: "reject" | "refund"; busy: boolean; onSubmit: (reason: string) => void; onCancel: () => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(String(new FormData(event.currentTarget).get("reason") ?? "").trim());
  };
  return (
    <form onSubmit={submit}>
      <p>{step === "reject" ? t.rejectQuestion : t.refundQuestion}</p>
      <TextArea label={t.reasonLabel} hint={t.reasonHint} name="reason" required maxLength={COURSE_TEXT_LIMITS.reason} rows={4} autoFocus />
      <div className="actions">
        <Button type="submit" className="danger" disabled={busy}>{step === "reject" ? t.reject : t.refundYes}</Button>
        <Button onClick={onCancel}>{t.cancel}</Button>
      </div>
    </form>
  );
}
