import type { StudentRegistrationInfo } from "@lms/shared";
import { Alert, Card, Icon, PageHeader, Skeleton } from "@lms/ui";
import { PayForm } from "../components/PayForm.js";
import { RegistrationBadge } from "../components/RegistrationCard.js";
import { PlainText } from "../components/ui.js";
import { text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const t = text.registration;

// REQ-STU-080: the Dakhil registration, its status, and how to pay for it alone.
// Together with a course it is paid on the payment page of that course.
export function RegistrationPage() {
  const { api } = useSession();
  const { data: info, error, reload } = useLoad("registration", () => api.get<StudentRegistrationInfo>("/student/registration"));

  if (!info) return error ? <Alert>{error}</Alert> : <Skeleton label={text.common.loading} />;
  return (
    <>
      <PageHeader
        title={t.name}
        badge={<RegistrationBadge info={info} />}
        back={<Link href="/catalog"><Icon name="back" size={18} />{t.back}</Link>}
      />
      <div className="pay">
        {info.description ? <Card title={t.about}><PlainText value={info.description} /></Card> : null}
        {info.state === "registered" ? (
          <Card title={t.statusTitle}><p>{info.status === "DONE" ? t.done : t.inProgress}</p></Card>
        ) : info.state === "pending" ? (
          <Card title={text.pay.sentTitle}><p>{t.sent}</p><Link href="/payments" className="button">{text.pay.seePayments}</Link></Card>
        ) : info.state === "closed" || info.priceMinor === null ? (
          <Alert kind="info">{t.closed}</Alert>
        ) : (
          <>
            <Card title={t.courseToo}><p>{t.courseTooHelp}</p><Link href="/catalog" className="button">{t.chooseCourse}</Link></Card>
            <PayForm
              parts={[{ label: t.name, priceMinor: info.priceMinor }]}
              currency={info.currency}
              methods={info.methods}
              buying={{ registration: true }}
              onSent={reload}
            />
          </>
        )}
      </div>
    </>
  );
}
