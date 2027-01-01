import { RegistrationStatusSchema, type AdminRegistration, type Page, type RegistrationStatus } from "@lms/shared";
import { Alert, Button, Card, PageHeader, Pager, Person, SearchInput, Tabs } from "@lms/ui";
import type { FormEvent } from "react";
import { RegistrationSettings } from "../components/RegistrationSettings.js";
import { formatDate, RegistrationStatusBadge } from "../components/ui.js";
import { registrationText as t, text } from "../lib/messages.js";
import { Link, navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 25;

const STATUS_TABS: readonly { value: RegistrationStatus | ""; label: string }[] = [
  { value: "", label: t.all },
  ...RegistrationStatusSchema.options.map((value) => ({ value, label: t.status[value] })),
];

// REQ-ADM-080, 081: the service itself, and the paid registrations. The API
// sorts them: in progress first, oldest first.
export function RegistrationsPage() {
  const { api } = useSession();
  const { query } = useLocation();
  const q = query.get("q") ?? "";
  const parsed = RegistrationStatusSchema.safeParse(query.get("status"));
  const status: RegistrationStatus | "" = parsed.success ? parsed.data : "";
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  const url = `/admin/registrations?${params.toString()}`;
  const { data, error } = useLoad(url, () => api.get<Page<AdminRegistration>>(url));

  const go = (next: { q?: string; status?: string; page?: number }) => {
    const p = new URLSearchParams();
    const nq = next.q ?? q;
    const ns = next.status ?? status;
    if (nq) p.set("q", nq);
    if (ns) p.set("status", ns);
    if ((next.page ?? 1) > 1) p.set("page", String(next.page));
    navigate(p.size ? `/registrations?${p.toString()}` : "/registrations");
  };
  const onSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    go({ q: String(new FormData(event.currentTarget).get("q") ?? "").trim() });
  };
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader title={t.title} count={data?.total} help={t.help} />
      <div className="with-aside">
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
                  <th scope="col">{t.colPaid}</th>
                  <th scope="col">{t.statusLabel}</th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">
                      <Person name={r.student.name} detail={r.student.email}>
                        <Link href={`/registrations/${r.id}`} aria-label={t.openOf(r.student.name)}>{r.student.name}</Link>
                      </Person>
                    </th>
                    <td className="nowrap muted">{formatDate(r.payment.paidAt ?? r.createdAt)}</td>
                    <td><RegistrationStatusBadge status={r.status} /></td>
                  </tr>
                ))}
                {data && data.items.length === 0 ? <tr><td colSpan={3} className="empty">{t.none}</td></tr> : null}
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
        <div className="stack aside"><RegistrationSettings /></div>
      </div>
    </>
  );
}
