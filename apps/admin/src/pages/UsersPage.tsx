import { AccountStatusSchema, type AccountStatus, type ManagedUser, type Page } from "@lms/shared";
import { Alert, Button, Card, Field, Icon, PageHeader, Pager, Person, SearchInput, Tabs } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { StatusBadge, formatDate } from "../components/ui.js";
import { errorText, text } from "../lib/messages.js";
import { Link, navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { ROLE_PAGES, type RolePage } from "./roles.js";

const PAGE_SIZE = 25;
const t = text.people;

const STATUS_TABS: readonly { value: AccountStatus | ""; label: string }[] = [
  { value: "", label: t.all },
  { value: "active", label: text.status.active },
  { value: "blocked", label: text.status.blocked },
  { value: "invited", label: text.status.invited },
];

// REQ-ADM-015, 016, 018, 023: list with search, status filter and pages, and
// "add by invitation".
export function UsersPage({ page: rolePage }: { page: RolePage }) {
  const { api } = useSession();
  const { query } = useLocation();
  const info = ROLE_PAGES[rolePage];
  const q = query.get("q") ?? "";
  const statusParam = AccountStatusSchema.safeParse(query.get("status"));
  const status = statusParam.success ? statusParam.data : "";
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);
  // The dashboard shortcut opens the page with the form already open.
  const [adding, setAdding] = useState(query.get("add") === "1");

  const params = new URLSearchParams({ role: info.role, page: String(page), pageSize: String(PAGE_SIZE) });
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  const url = `/admin/users?${params.toString()}`;
  const { data, error, reload } = useLoad(url, () => api.get<Page<ManagedUser>>(url));

  const go = (next: { q?: string; status?: string; page?: number }) => {
    const p = new URLSearchParams();
    const nq = next.q ?? q;
    const ns = next.status ?? status;
    if (nq) p.set("q", nq);
    if (ns) p.set("status", ns);
    if ((next.page ?? 1) > 1) p.set("page", String(next.page));
    const search = p.toString();
    navigate(`/${rolePage}${search ? `?${search}` : ""}`);
  };

  const onSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    go({ q: String(new FormData(event.currentTarget).get("q") ?? "").trim() });
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader
        title={info.title}
        count={data?.total}
        help={t.help[rolePage]}
        actions={
          <>
            {rolePage === "students" ? (
              <Link href="/students/import" className="button"><Icon name="upload" size={18} />{t.import}</Link>
            ) : null}
            {adding ? null : <Button className="primary" icon="plus" onClick={() => setAdding(true)}>{t.add(info.one)}</Button>}
          </>
        }
      />
      {adding ? <AddPerson rolePage={rolePage} onAdded={reload} onClose={() => setAdding(false)} /> : null}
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
                <th scope="col">{t.colName}</th>
                <th scope="col">{t.colStatus}</th>
                <th scope="col">{t.colVerified}</th>
                <th scope="col">{t.colTwoFactor}</th>
                <th scope="col">{t.colCreated}</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((user) => (
                <tr key={user.id}>
                  <th scope="row">
                    <Person name={user.name} detail={user.email}>
                      <Link href={`/${rolePage}/${user.id}`}>{user.name}</Link>
                    </Person>
                  </th>
                  <td><StatusBadge status={user.status} /></td>
                  <td><Mark on={user.emailVerified} yes={text.common.yes} no={text.common.no} /></td>
                  <td><Mark on={user.twoFactorEnabled} yes={text.common.on} no={text.common.off} /></td>
                  <td className="nowrap muted">{formatDate(user.createdAt)}</td>
                </tr>
              ))}
              {data && data.items.length === 0 ? (
                <tr><td colSpan={5} className="empty">{t.none}</td></tr>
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

function Mark({ on, yes, no }: { on: boolean; yes: string; no: string }) {
  return on ? <span className="mark mark-on"><Icon name="check" size={16} />{yes}</span> : <span className="mark">{no}</span>;
}

function AddPerson({ rolePage, onAdded, onClose }: { rolePage: RolePage; onAdded: () => void; onClose: () => void }) {
  const { api } = useSession();
  const info = ROLE_PAGES[rolePage];
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const email = String(form.get("email") ?? "");
    setBusy(true);
    setError("");
    setDone("");
    api
      .post<ManagedUser>("/admin/users", { role: info.role, name: String(form.get("name") ?? ""), email })
      .then((user) => {
        formEl.reset();
        setDone(t.added(user.name, user.email));
        onAdded();
      })
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <Card title={t.add(info.one)} actions={<Button onClick={onClose}>{text.common.close}</Button>}>
      <p className="muted">{t.addHelp(info.one)}</p>
      {rolePage === "students" ? <p className="muted">{t.studentNote}</p> : null}
      <div className="messages">
        <Alert>{error}</Alert>
        <Alert kind="success">{done}</Alert>
      </div>
      <form onSubmit={onSubmit} className="inline-form">
        <Field label={t.fullName} name="name" required maxLength={120} autoFocus />
        <Field label={t.email} name="email" type="email" required maxLength={254} />
        <Button type="submit" className="primary" disabled={busy}>{t.send}</Button>
      </form>
    </Card>
  );
}
