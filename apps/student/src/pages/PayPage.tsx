import { formatMoney, PAYMENT_TEXT_LIMITS, type CoursePaymentInfo, type StudentPayment } from "@lms/shared";
import { Alert, Button, Card, Field, Icon, PageHeader } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { errorText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const t = text.pay;

// REQ-STU-040: how to pay for one course, and sending the transaction ID.
// The amount is decided by the API; this page only shows it.
export function PayPage({ id }: { id: string }) {
  const { api } = useSession();
  const { data: info, error, reload } = useLoad(`payment:${id}`, () => api.get<CoursePaymentInfo>(`/student/courses/${id}/payment`));
  const [sendError, setSendError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!info) return error ? <Alert>{error}</Alert> : <p className="muted">{text.common.loading}</p>;
  const { priceMinor, currency } = info;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setSendError("");
    api
      .post<StudentPayment>("/student/payments", {
        courseId: id,
        methodId: String(form.get("methodId") ?? ""),
        transactionId: String(form.get("transactionId") ?? "").trim(),
        seenPriceMinor: priceMinor,
        seenCurrency: currency,
      })
      .catch((e: unknown) => setSendError(errorText(e)))
      .finally(() => {
        // Shows the new state: being checked, a new price, or other methods.
        reload();
        setBusy(false);
      });
  };

  return (
    <>
      <PageHeader
        title={t.title(info.course.title)}
        back={<Link href={`/courses/${id}`}><Icon name="back" size={18} />{t.back}</Link>}
      />
      <Alert>{sendError}</Alert>
      <div className="pay">
        {info.state === "enrolled" ? (
          <Card><p>{t.enrolled}</p><Link href={`/courses/${id}`} className="button primary">{t.toCourse}</Link></Card>
        ) : info.state === "pending" ? (
          <Card title={t.sentTitle}><p>{t.sent}</p><Link href="/payments" className="button">{t.seePayments}</Link></Card>
        ) : info.state === "free" ? (
          <Alert kind="info">{t.free}</Alert>
        ) : priceMinor === null ? (
          <Alert kind="info">{t.notPayable}</Alert>
        ) : info.methods.length === 0 ? (
          <Alert kind="info">{t.noMethods}</Alert>
        ) : (
          <form className="pay" onSubmit={onSubmit}>
            <Card title={t.how}>
              <p className="price">{formatMoney(priceMinor, currency)}</p>
              <p>{t.howHelp(formatMoney(priceMinor, currency))}</p>
              <fieldset className="pay-methods">
                <legend className="sr-only">{t.method}</legend>
                {info.methods.map((method, index) => (
                  <label key={method.id}>
                    <input type="radio" name="methodId" value={method.id} defaultChecked={index === 0} required />
                    <span className="grow">
                      <strong>{method.name}</strong>
                      <span className="plain">{method.instructions}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            </Card>
            <Card title={t.then}>
              <Field
                label={t.transactionId}
                hint={t.transactionIdHint}
                name="transactionId"
                required
                autoComplete="off"
                minLength={PAYMENT_TEXT_LIMITS.transactionId.min}
                maxLength={PAYMENT_TEXT_LIMITS.transactionId.max}
              />
              <p className="muted">{t.never}</p>
              <Button type="submit" className="primary" disabled={busy}>{t.submit}</Button>
            </Card>
          </form>
        )}
      </div>
    </>
  );
}
