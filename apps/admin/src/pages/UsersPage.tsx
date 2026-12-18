import { AccountStatusSchema, type ManagedUser, type Page } from "@lms/shared";
import { Button } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { Alert, Card, Field, StatusBadge, formatDate } from "../components/ui.js";
import { errorText } from "../lib/messages.js";
import { Link, navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { ROLE_PAGES, type RolePage } from "./roles.js";

const PAGE_SIZE = 25;

// REQ-ADM-015, 016, 018: list with search, status filter and pages, and
// "add by invitation".
export function UsersPage({ page: rolePage }: { page: RolePage }) {
  const { api } = useSession();
  const { query } = useLocation();
  const info = ROLE_PAGES[rolePage];
  const q = query.get("q") ?? "";
  const statusParam = AccountStatusSchema.safeParse(query.get("status"));
  const status = statusParam.success ? statusParam.data : "";
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);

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
    const form = new FormData(event.currentTarget);
    go({ q: String(form.get("q") ?? "").trim(), status: String(form.get("status") ?? "") });
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <h1>{info.title}</h1>
      <AddPerson rolePage={rolePage} onAdded={reload} />
      <Card
        title={data ? `${data.total} ${info.title.toLowerCase()}` : info.title}
        actions={rolePage === "students" ? <Link href="/students/import" className="button">Import from CSV</Link> : undefined}
      >
        <form className="filters" onSubmit={onSearch} key={`${q}|${status}`}>
          <input name="q" type="search" placeholder="Search name or email" defaultValue={q} maxLength={100} aria-label="Search" />
          <select name="status" defaultValue={status} aria-label="Status">
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
            <option value="invited">Waiting for password</option>
          </select>
          <Button type="submit">Search</Button>
        </form>
        <Alert>{error}</Alert>
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Status</th>
              <th>Email confirmed</th>
              <th>2FA</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((user) => (
              <tr key={user.id}>
                <td><Link href={`/${rolePage}/${user.id}`}>{user.name}</Link></td>
                <td>{user.email}</td>
                <td><StatusBadge status={user.status} /></td>
                <td>{user.emailVerified ? "Yes" : "No"}</td>
                <td>{user.twoFactorEnabled ? "On" : "Off"}</td>
                <td>{formatDate(user.createdAt)}</td>
              </tr>
            ))}
            {data && data.items.length === 0 ? (
              <tr><td colSpan={6} className="muted">Nobody found.</td></tr>
            ) : null}
          </tbody>
        </table>
        {pages > 1 ? (
          <div className="pager">
            <Button disabled={page <= 1} onClick={() => go({ page: page - 1 })}>Previous</Button>
            <span>Page {page} of {pages}</span>
            <Button disabled={page >= pages} onClick={() => go({ page: page + 1 })}>Next</Button>
          </div>
        ) : null}
      </Card>
    </>
  );
}

function AddPerson({ rolePage, onAdded }: { rolePage: RolePage; onAdded: () => void }) {
  const { api } = useSession();
  const info = ROLE_PAGES[rolePage];
  const [open, setOpen] = useState(false);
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
        setDone(`${user.name} was added. An email with a "set your password" link was sent to ${user.email}.`);
        onAdded();
      })
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setBusy(false));
  };

  if (!open) {
    return (
      <p>
        <Button className="primary" onClick={() => setOpen(true)}>Add {info.one}</Button>
      </p>
    );
  }
  return (
    <Card title={`Add ${info.one}`} actions={<Button onClick={() => setOpen(false)}>Close</Button>}>
      <p className="muted">The new {info.one} gets an email with a link to choose a password. You never see or set their password.</p>
      {rolePage !== "admins" ? (
        <p className="muted">Note: the page where a {info.one} sets the password is part of the {info.one} portal, which is built in a later phase. Until then you can re-send the invitation.</p>
      ) : null}
      <Alert>{error}</Alert>
      <Alert kind="success">{done}</Alert>
      <form onSubmit={onSubmit} className="inline-form">
        <Field label="Full name" name="name" required maxLength={120} />
        <Field label="Email" name="email" type="email" required maxLength={254} />
        <Button type="submit" className="primary" disabled={busy}>Send invitation</Button>
      </form>
    </Card>
  );
}
