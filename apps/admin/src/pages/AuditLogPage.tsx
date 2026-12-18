import { AuditActionSchema, UuidSchema, type AuditLogEntry, type AuditPerson, type Page } from "@lms/shared";
import { Button } from "@lms/ui";
import { type FormEvent } from "react";
import { Alert, Card, formatDate } from "../components/ui.js";
import { navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

// REQ-ADM-020: read-only audit log for the Super Admin.

const ACTIONS = AuditActionSchema.options;

function person(p: AuditPerson | null) {
  if (!p) return <span className="muted">—</span>;
  return (
    <span title={p.id}>
      {p.name || "(deleted)"} <small className="muted">{p.email}</small>
    </span>
  );
}

/** "2026-12-18" from a date input, as the start or end of that day in local time. */
function dayBound(value: string, end: boolean): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T${end ? "23:59:59.999" : "00:00:00"}`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function AuditLogPage() {
  const { api } = useSession();
  const { query } = useLocation();
  const actionParam = AuditActionSchema.safeParse(query.get("action"));
  const userParam = UuidSchema.safeParse(query.get("userId"));
  const action = actionParam.success ? actionParam.data : "";
  const userId = userParam.success ? userParam.data : "";
  const from = query.get("from") ?? "";
  const to = query.get("to") ?? "";
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);

  const params = new URLSearchParams({ page: String(page) });
  if (action) params.set("action", action);
  if (userId) params.set("userId", userId);
  const fromIso = dayBound(from, false);
  const toIso = dayBound(to, true);
  if (fromIso) params.set("from", fromIso);
  if (toIso) params.set("to", toIso);
  const url = `/admin/audit-logs?${params.toString()}`;
  const { data, error } = useLoad(url, () => api.get<Page<AuditLogEntry>>(url));
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const go = (next: Record<string, string>) => {
    const p = new URLSearchParams(next);
    for (const [k, v] of [...p.entries()]) if (!v || (k === "page" && v === "1")) p.delete(k);
    const search = p.toString();
    navigate(`/audit-log${search ? `?${search}` : ""}`);
  };
  const current = { action, userId, from, to };

  const onFilter = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    go({
      action: String(form.get("action") ?? ""),
      userId: String(form.get("userId") ?? "").trim(),
      from: String(form.get("from") ?? ""),
      to: String(form.get("to") ?? ""),
    });
  };

  return (
    <>
      <h1>Audit log</h1>
      <Card>
        <form className="filters" onSubmit={onFilter} key={url}>
          <select name="action" defaultValue={action} aria-label="Action">
            <option value="">All actions</option>
            {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <input name="userId" placeholder="Person ID" defaultValue={userId} maxLength={36} aria-label="Person ID" />
          <input name="from" type="date" defaultValue={from} aria-label="From" />
          <input name="to" type="date" defaultValue={to} aria-label="To" />
          <Button type="submit">Filter</Button>
        </form>
        <Alert>{error}</Alert>
        <table className="table">
          <thead>
            <tr><th>When</th><th>What</th><th>Who</th><th>To whom</th><th>IP</th><th>Details</th></tr>
          </thead>
          <tbody>
            {data?.items.map((e) => (
              <tr key={e.id}>
                <td>{formatDate(e.createdAt)}</td>
                <td><code>{e.action}</code></td>
                <td>{person(e.actor)}</td>
                <td>{person(e.target)}</td>
                <td>{e.ip ?? "—"}</td>
                <td>{e.details ? Object.entries(e.details).map(([k, v]) => `${k}: ${String(v)}`).join(", ") : ""}</td>
              </tr>
            ))}
            {data && data.items.length === 0 ? <tr><td colSpan={6} className="muted">No entries.</td></tr> : null}
          </tbody>
        </table>
        {pages > 1 ? (
          <div className="pager">
            <Button disabled={page <= 1} onClick={() => go({ ...current, page: String(page - 1) })}>Newer</Button>
            <span>Page {page} of {pages}</span>
            <Button disabled={page >= pages} onClick={() => go({ ...current, page: String(page + 1) })}>Older</Button>
          </div>
        ) : null}
      </Card>
    </>
  );
}
