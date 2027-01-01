import { formatMoney, PaymentStatusSchema, type AdminPayment, type Page, type PaymentStatus } from "@lms/shared";
import { Alert, Button, Card, PageHeader, Pager, Person, SearchInput, Tabs } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { RecordPayment } from "../components/RecordPayment.js";
import { boughtNames, formatDate, PaymentStatusBadge } from "../components/ui.js";
import { paymentText as t, text } from "../lib/messages.js";
import { Link, navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 25;

const STATUS_TABS: readonly { value: PaymentStatus | ""; label: string }[] = [
  { value: "", label: t.all },
  ...PaymentStatusSchema.options.map((value) => ({ value, label: t.status[value] })),
];

// REQ-ADM-041: all payments, waiting ones first (the API sorts), with search,
// status filter and pages.
export function PaymentsPage() {
  const { api } = useSession();
  const { query } = useLocation();
  const [recording, setRecording] = useState(false);
  const q = query.get("q") ?? "";
  const statusParam = PaymentStatusSchema.safeParse(query.get("status"));
  const status: PaymentStatus | "" = statusParam.success ? statusParam.data : "";
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  const url = `/admin/payments?${params.toString()}`;
  const { data, error } = useLoad(url, () => api.get<Page<AdminPayment>>(url));

  const go = (next: { q?: string; status?: string; page?: number }) => {
    const p = new URLSearchParams();
    const nq = next.q ?? q;
    const ns = next.status ?? status;
    if (nq) p.set("q", nq);
    if (ns) p.set("status", ns);
    if ((next.page ?? 1) > 1) p.set("page", String(next.page));
    const search = p.toString();
    navigate(`/payments${search ? `?${search}` : ""}`);
  };

  const onSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    go({ q: String(new FormData(event.currentTarget).get("q") ?? "").trim() });
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader
        title={t.title}
        count={data?.total}
        help={t.help}
        actions={
          <>
            <Link href="/payments/methods" className="button">{t.methods}</Link>
            <Button className="primary" icon="plus" onClick={() => setRecording(true)}>{t.record}</Button>
          </>
        }
      />
      {recording ? <RecordPayment onClose={() => setRecording(false)} /> : null}
      <Card flush>
        <div className="toolbar">
          <form className="search-form" onSubmit={onSearch} key={q}>
            <SearchInput label={t.search} name="q" defaultValue={q} maxLength={100} />
            <Button type="submit">{text.common.search}</Button>
          </form>
          <Tabs label={t.statusLabel} value={status} options={STATUS_TABS} onChange={(next) => go({ status: next })} />
        </div>
        <Alert>{error}</Alert>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t.colStudent}</th>
                <th scope="col">{t.colBought}</th>
                <th scope="col">{t.colAmount}</th>
                <th scope="col">{t.colMethod}</th>
                <th scope="col">{t.colStatus}</th>
                <th scope="col">{t.colDate}</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((payment) => (
                <tr key={payment.id}>
                  <th scope="row">
                    <Person name={payment.student.name} detail={payment.student.email}>
                      <Link href={`/payments/${payment.id}`} aria-label={t.open(payment.student.name)}>{payment.student.name}</Link>
                    </Person>
                  </th>
                  <td>{boughtNames(payment).map((name) => <div key={name}>{name}</div>)}</td>
                  <td className="amount">{formatMoney(payment.amountMinor, payment.currency)}</td>
                  <td>{payment.methodName}<span className="sub">{payment.transactionId ?? t.noTransactionId}</span></td>
                  <td><PaymentStatusBadge status={payment.status} /></td>
                  <td className="nowrap muted">{formatDate(payment.createdAt)}</td>
                </tr>
              ))}
              {data && data.items.length === 0 ? (
                <tr><td colSpan={6} className="empty">{t.none}</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <Pager
          page={page}
          pages={pages}
          label={text.common.page(page, pages)}
          previousLabel={text.common.previous}
          nextLabel={text.common.next}
          onPage={(next) => go({ page: next })}
        />
      </Card>
    </>
  );
}
