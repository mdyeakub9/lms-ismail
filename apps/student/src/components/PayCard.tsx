import { formatMoney, type CoursePaymentInfo } from "@lms/shared";
import { Card } from "@lms/ui";
import { text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const t = text.pay;

/** Price of a course the student does not have yet, with the way to pay for it (REQ-STU-040). */
export function PayCard({ courseId }: { courseId: string }) {
  const { api } = useSession();
  const { data: info } = useLoad(`payment:${courseId}`, () => api.get<CoursePaymentInfo>(`/student/courses/${courseId}/payment`));
  // Nothing to buy (no price, free) or not loaded: the page works without this card.
  if (!info || info.priceMinor === null || (info.state !== "payable" && info.state !== "pending")) return null;
  return (
    <Card title={t.priceTitle}>
      <p className="price">{formatMoney(info.priceMinor, info.currency)}</p>
      {info.state === "payable" ? (
        <Link href={`/courses/${courseId}/pay`} className="button primary">{t.payButton}</Link>
      ) : (
        <>
          <p>{t.sentTitle}</p>
          <Link href="/payments" className="button">{t.seePayments}</Link>
        </>
      )}
    </Card>
  );
}
