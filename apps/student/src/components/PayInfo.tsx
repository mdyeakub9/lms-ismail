import { formatMoney, type CoursePaymentInfo } from "@lms/shared";
import { text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const t = text.pay;

/** Price of a course the student does not have yet, with the way to pay for it (REQ-STU-040). */
export function PayInfo({ courseId }: { courseId: string }) {
  const { api } = useSession();
  const { data: info } = useLoad(`payment:${courseId}`, () => api.get<CoursePaymentInfo>(`/student/courses/${courseId}/payment`));
  // Nothing to buy (no price, free) or not loaded: the page works without this part.
  if (!info || info.priceMinor === null || (info.state !== "payable" && info.state !== "pending")) return null;
  return (
    <div className="pay-info">
      <h2>{t.priceTitle}</h2>
      <p className="price">{formatMoney(info.priceMinor, info.currency)}</p>
      {info.state === "payable" ? (
        <div className="main-action"><Link href={`/courses/${courseId}/pay`} className="button primary">{t.payButton}</Link></div>
      ) : (
        <>
          <p>{t.sentTitle}</p>
          <Link href="/payments" className="button">{t.seePayments}</Link>
        </>
      )}
    </div>
  );
}
