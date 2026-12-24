import { AuditActionSchema, UuidSchema, type AuditLogEntry, type AuditPerson, type Page } from "@lms/shared";
import { Alert, Button, Card, PageHeader, Pager } from "@lms/ui";
import { type FormEvent } from "react";
import { formatDate } from "../components/ui.js";
import { text } from "../lib/messages.js";
import { navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

// REQ-ADM-020: read-only audit log for the Super Admin.

const t = text.audit;
const ACTIONS = AuditActionSchema.options;

function person(p: AuditPerson | null) {
  if (!p) return <span className="muted">{t.nothing}</span>;
  return (
    <span title={p.id}>
      {p.name || t.deleted} <small className="muted">{p.email}</small>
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
      <PageHeader title={t.title} help={t.help} />
      <Card flush>
        <form className="toolbar audit-filters" onSubmit={onFilter} key={url}>
          <label>{t.action}
            <select name="action" defaultValue={action}>
              <option value="">{t.allActions}</option>
              {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          <label>{t.personId}<input name="userId" defaultValue={userId} maxLength={36} /></label>
          <label>{t.from}<input name="from" type="date" defaultValue={from} /></label>
          <label>{t.to}<input name="to" type="date" defaultValue={to} /></label>
          <Button type="submit">{t.filter}</Button>
        </form>
        <Alert>{error}</Alert>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t.colWhen}</th>
                <th scope="col">{t.colWhat}</th>
                <th scope="col">{t.colWho}</th>
                <th scope="col">{t.colToWhom}</th>
                <th scope="col">{t.colIp}</th>
                <th scope="col">{t.colDetails}</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((e) => (
                <tr key={e.id}>
                  <td className="nowrap">{formatDate(e.createdAt)}</td>
                  <td><code>{e.action}</code></td>
                  <td>{person(e.actor)}</td>
                  <td>{person(e.target)}</td>
                  <td>{e.ip ?? t.nothing}</td>
                  <td>{e.details ? Object.entries(e.details).map(([k, v]) => `${k}: ${String(v)}`).join(", ") : ""}</td>
                </tr>
              ))}
              {data && data.items.length === 0 ? <tr><td colSpan={6} className="empty">{t.none}</td></tr> : null}
            </tbody>
          </table>
        </div>
        <Pager
          page={page}
          pages={pages}
          label={text.common.page(page, pages)}
          previousLabel={text.common.newer}
          nextLabel={text.common.older}
          onPage={(next) => go({ ...current, page: String(next) })}
        />
      </Card>
    </>
  );
}
