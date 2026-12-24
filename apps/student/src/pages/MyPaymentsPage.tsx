import { formatMoney, type Page, type PaymentStatus, type StudentPayment } from "@lms/shared";
import { Alert, Badge, Card, ConfirmButton, PageHeader, type Tone } from "@lms/ui";
import { useState } from "react";
import { ListPager } from "../components/ui.js";
import { errorText, text } from "../lib/messages.js";
import { Link, navigate, pageOf, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 25;
const t = text.payments;

const TONE = {
  PENDING: "warn",
  CONFIRMED: "ok",
  REJECTED: "bad",
  CANCELLED: "neutral",
  REFUNDED: "info",
} as const satisfies Record<PaymentStatus, Tone>;

// REQ-STU-041: the student's own payments, newest first.
export function MyPaymentsPage() {
  const { api } = useSession();
  const { query } = useLocation();
  const page = pageOf(query);
  const url = `/student/payments?page=${page}&pageSize=${PAGE_SIZE}`;
  const { data, error, reload } = useLoad(url, () => api.get<Page<StudentPayment>>(url));
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  const cancel = (id: string) => {
    setBusy(true);
    setMessage("");
    setActionError("");
    api
      .post<StudentPayment>(`/student/payments/${id}/cancel`)
      .then(() => setMessage(t.cancelled))
      .catch((e: unknown) => setActionError(errorText(e)))
      .finally(() => {
        reload();
        setBusy(false);
      });
  };

  return (
    <>
      <PageHeader title={t.title} count={data?.total} help={t.help} />
      <Alert>{error}</Alert>
      <Alert kind="success">{message}</Alert>
      <Alert>{actionError}</Alert>
      {data?.items.length === 0 ? <p className="muted">{t.empty}</p> : null}
      {data && data.items.length > 0 ? (
        <Card flush>
          <ul className="payment-list">
            {data.items.map((p) => (
              <li key={p.id}>
                <div className="grow">
                  <strong>{p.course.title}</strong>
                  <p className="muted">
                    {t.details(p.methodName, p.transactionId)} · {new Date(p.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                  {p.reason ? <p className="plain">{t.reason(p.reason)}</p> : null}
                </div>
                <span className="amount">{formatMoney(p.amountMinor, p.currency)}</span>
                <Badge tone={TONE[p.status]}>{t.status[p.status]}</Badge>
                {p.status === "PENDING" ? (
                  <ConfirmButton label={t.cancel} question={t.cancelQuestion} cancelLabel={t.keep} disabled={busy} onConfirm={() => cancel(p.id)} />
                ) : null}
                {p.status === "REJECTED" || p.status === "CANCELLED" ? (
                  <Link href={`/courses/${p.course.id}/pay`} className="button">{t.again}</Link>
                ) : null}
              </li>
            ))}
          </ul>
          <ListPager page={page} pageSize={PAGE_SIZE} total={data.total} onPage={(p) => navigate(p > 1 ? `/payments?page=${p}` : "/payments")} />
        </Card>
      ) : null}
    </>
  );
}
