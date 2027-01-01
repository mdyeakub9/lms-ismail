import { COURSE_TEXT_LIMITS, formatMoney, type AdminPayment } from "@lms/shared";
import { Alert, Button, Card, FormModal, Icon, PageHeader, TextArea, useToast } from "@lms/ui";
import { useState } from "react";
import { boughtNames, formatDate, PaymentStatusBadge } from "../components/ui.js";
import { ApiError } from "../lib/api.js";
import { errorText, paymentText as t, registrationText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

type Step = "confirm" | "reject" | "refund";

// REQ-ADM-041, 042: one payment, with confirm, reject and refund.
export function PaymentDetailPage({ id }: { id: string }) {
  const { api } = useSession();
  const toast = useToast();
  const path = `/admin/payments/${encodeURIComponent(id)}`;
  const { data: payment, error, setData, reload } = useLoad(path, () => api.get<AdminPayment>(path));
  const [asking, setAsking] = useState<Step | null>(null);

  const decide = async (step: Step, form: FormData) => {
    const reason = String(form.get("reason") ?? "").trim();
    try {
      setData(await api.post<AdminPayment>(`${path}/${step}`, step === "confirm" ? {} : { reason }));
      toast.success(step === "confirm" ? t.confirmed : step === "reject" ? t.rejected : t.refunded);
    } catch (e) {
      if (!(e instanceof ApiError && e.code === "invalid_status")) throw e;
      // Another admin was faster: show what the payment is now.
      toast.error(t.statusChanged);
      reload();
    }
    setAsking(null);
  };

  const back = <Link href="/payments"><Icon name="back" size={16} />{t.back}</Link>;
  if (error) return <><div className="back">{back}</div><Alert>{error}</Alert></>;
  if (!payment) return null;

  const bought = boughtNames(payment);
  const { student, course, decidedBy, decidedAt, refundedBy, refundedAt } = payment;
  return (
    <>
      <PageHeader
        title={t.detailTitle(formatMoney(payment.amountMinor, payment.currency))}
        badge={<PaymentStatusBadge status={payment.status} />}
        back={back}
      />
      <div className="with-aside">
        <Card title={t.detailsTitle}>
          <dl className="details">
            <dt>{t.colStudent}</dt><dd><Link href={`/students/${student.id}`}>{student.name}</Link><span className="sub">{student.email}</span></dd>
            {course && payment.courseAmountMinor !== null ? (
              <><dt>{t.colCourse}</dt><dd><Link href={`/courses/${course.id}`}>{course.title}</Link><span className="sub">{formatMoney(payment.courseAmountMinor, payment.currency)}</span></dd></>
            ) : null}
            {payment.registrationAmountMinor !== null ? (
              <><dt>{t.service}</dt><dd><Link href={`/registrations?q=${encodeURIComponent(student.email)}`}>{registrationText.name}</Link><span className="sub">{formatMoney(payment.registrationAmountMinor, payment.currency)}</span></dd></>
            ) : null}
            <dt>{t.total}</dt><dd className="amount">{formatMoney(payment.amountMinor, payment.currency)}</dd>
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
            {payment.status === "PENDING" ? (
              <div className="decision">
                <p className="muted">{t.checkHelp}</p>
                <Button className="primary" icon="check" onClick={() => setAsking("confirm")}>{t.confirm}</Button>
                <Button onClick={() => setAsking("reject")}>{t.reject}</Button>
              </div>
            ) : payment.status === "CONFIRMED" ? (
              <div className="decision">
                <Button className="danger" onClick={() => setAsking("refund")}>{t.refund}</Button>
              </div>
            ) : (
              <p className="muted">{t.noDecision}</p>
            )}
          </Card>
        </div>
      </div>
      {asking ? (
        <FormModal
          title={asking === "confirm" ? t.confirm : asking === "reject" ? t.rejectTitle : t.refundTitle}
          closeLabel={text.common.close}
          cancelLabel={t.cancel}
          submitLabel={asking === "confirm" ? t.confirmYes : asking === "reject" ? t.reject : t.refundYes}
          submitClassName={asking === "confirm" ? "primary" : "danger"}
          errorText={errorText}
          onSubmit={(form) => decide(asking, form)}
          onClose={() => setAsking(null)}
        >
          <p>{asking === "confirm" ? t.confirmQuestion(bought) : asking === "reject" ? t.rejectQuestion : t.refundQuestion(bought)}</p>
          {asking === "confirm" ? null : (
            <TextArea label={t.reasonLabel} hint={t.reasonHint} name="reason" required maxLength={COURSE_TEXT_LIMITS.reason} rows={4} />
          )}
        </FormModal>
      ) : null}
    </>
  );
}
