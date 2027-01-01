import { formatMoney, type StudentRegistrationInfo } from "@lms/shared";
import { Badge, Card, Icon, type Tone } from "@lms/ui";
import { text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const t = text.registration;

/** "Being checked" while the payment waits, else the status of the paid registration. */
export function RegistrationBadge({ info }: { info: StudentRegistrationInfo }) {
  if (info.state === "pending") return <Badge tone="warn">{t.checking}</Badge>;
  if (info.status === null) return null;
  const tone: Tone = info.status === "DONE" ? "ok" : info.status === "IN_PROGRESS" ? "info" : "neutral";
  return <Badge tone={tone}>{t.status[info.status]}</Badge>;
}

/** The Dakhil registration above the courses (REQ-STU-080). Not shown when it is closed and the student never had one. */
export function RegistrationCard() {
  const { api } = useSession();
  const { data: info } = useLoad("registration", () => api.get<StudentRegistrationInfo>("/student/registration"));
  // Not loaded: the course list works without this part.
  if (!info || (info.state === "closed" && info.status === null)) return null;
  return (
    <Card>
      <div className="registration-card">
        <div className="grow">
          <h2><Icon name="edit" size={20} />{t.name} <RegistrationBadge info={info} /></h2>
          {info.description ? <p className="plain">{info.description}</p> : null}
          {info.state === "payable" ? <p className="muted">{t.together}</p> : null}
        </div>
        {info.state === "payable" && info.priceMinor !== null ? (
          <div className="registration-buy">
            <strong className="amount">{formatMoney(info.priceMinor, info.currency)}</strong>
            <Link href="/registration" className="button primary">{t.take}</Link>
          </div>
        ) : (
          <Link href="/registration" className="button">{t.see}</Link>
        )}
      </div>
    </Card>
  );
}
