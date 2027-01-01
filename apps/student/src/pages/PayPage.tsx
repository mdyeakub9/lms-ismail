import { formatMoney, type CoursePaymentInfo } from "@lms/shared";
import { Alert, Card, Icon, PageHeader, Skeleton } from "@lms/ui";
import { useState } from "react";
import { PayForm } from "../components/PayForm.js";
import { text } from "../lib/messages.js";
import { Link, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const t = text.pay;

// REQ-STU-040, 080: how to pay for one course, with the Dakhil registration when
// the student adds it. The amount is decided by the API; this page only shows it.
export function PayPage({ id }: { id: string }) {
  const { api } = useSession();
  const { query } = useLocation();
  const { data: info, error, reload } = useLoad(`payment:${id}`, () => api.get<CoursePaymentInfo>(`/student/courses/${id}/payment`));
  const [adding, setAdding] = useState(query.get("registration") === "1");

  if (!info) return error ? <Alert>{error}</Alert> : <Skeleton label={text.common.loading} />;
  const { priceMinor, currency, registrationPriceMinor } = info;
  const extra = adding ? registrationPriceMinor : null;

  return (
    <>
      <PageHeader
        title={t.title(info.course.title)}
        back={<Link href={`/courses/${id}`}><Icon name="back" size={18} />{t.back}</Link>}
      />
      <div className="pay">
        {info.state === "enrolled" ? (
          <Card><p>{t.enrolled}</p><Link href={`/courses/${id}`} className="button primary">{t.toCourse}</Link></Card>
        ) : info.state === "pending" ? (
          <Card title={t.sentTitle}><p>{t.sent}</p><Link href="/payments" className="button">{t.seePayments}</Link></Card>
        ) : info.state === "free" ? (
          <Alert kind="info">{t.free}</Alert>
        ) : priceMinor === null ? (
          <Alert kind="info">{t.notPayable}</Alert>
        ) : (
          <PayForm
            parts={[
              { label: info.course.title, priceMinor },
              ...(extra === null ? [] : [{ label: text.registration.name, priceMinor: extra }]),
            ]}
            currency={currency}
            methods={info.methods}
            buying={{ courseId: id, registration: extra !== null }}
            onSent={reload}
          >
            {registrationPriceMinor === null ? null : (
              <label className="pay-add">
                <input type="checkbox" checked={adding} onChange={(e) => setAdding(e.target.checked)} />
                <span className="grow">
                  <strong>{text.registration.add}</strong>
                  <span className="muted">{text.registration.addHelp(formatMoney(registrationPriceMinor, currency))}</span>
                </span>
              </label>
            )}
          </PayForm>
        )}
      </div>
    </>
  );
}
