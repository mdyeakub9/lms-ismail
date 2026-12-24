import { CourseStatusSchema, type CourseListItem, type CourseStatus, type Page } from "@lms/shared";
import { Button } from "@lms/ui";
import type { FormEvent } from "react";
import { Alert, Card, CourseStatusBadge, formatDate } from "../components/ui.js";
import { courseText as t } from "../lib/messages.js";
import { Link, navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 25;

// REQ-ADM-021: every course, waiting-for-review first (the API sorts), with
// title search, status filter and pages.
export function CoursesPage() {
  const { api } = useSession();
  const { query } = useLocation();
  const q = query.get("q") ?? "";
  const statusParam = CourseStatusSchema.safeParse(query.get("status"));
  const status: CourseStatus | "" = statusParam.success ? statusParam.data : "";
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  const url = `/admin/courses?${params.toString()}`;
  const { data, error } = useLoad(url, () => api.get<Page<CourseListItem>>(url));

  const go = (next: { q?: string; status?: string; page?: number }) => {
    const p = new URLSearchParams();
    const nq = next.q ?? q;
    const ns = next.status ?? status;
    if (nq) p.set("q", nq);
    if (ns) p.set("status", ns);
    if ((next.page ?? 1) > 1) p.set("page", String(next.page));
    const search = p.toString();
    navigate(`/courses${search ? `?${search}` : ""}`);
  };

  const onSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    go({ q: String(form.get("q") ?? "").trim(), status: String(form.get("status") ?? "") });
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <h1>{t.title}</h1>
      <Card title={data ? t.count(data.total) : t.title}>
        <form className="filters" onSubmit={onSearch} key={`${q}|${status}`}>
          <input name="q" type="search" placeholder={t.searchPlaceholder} defaultValue={q} maxLength={100} aria-label={t.searchPlaceholder} />
          <select name="status" defaultValue={status} aria-label={t.colStatus}>
            <option value="">{t.allStatuses}</option>
            {CourseStatusSchema.options.map((s) => (
              <option key={s} value={s}>{t.status[s]}</option>
            ))}
          </select>
          <Button type="submit">{t.search}</Button>
        </form>
        <Alert>{error}</Alert>
        <table className="table">
          <thead>
            <tr>
              <th>{t.colTitle}</th>
              <th>{t.colInstructor}</th>
              <th>{t.colStatus}</th>
              <th>{t.colLessons}</th>
              <th>{t.colChanged}</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((course) => (
              <tr key={course.id}>
                <td><Link href={`/courses/${course.id}`}>{course.title}</Link></td>
                <td>{course.instructor?.name}</td>
                <td><CourseStatusBadge status={course.status} /></td>
                <td>{course.lessonCount}</td>
                <td>{formatDate(course.updatedAt)}</td>
              </tr>
            ))}
            {data && data.items.length === 0 ? (
              <tr><td colSpan={5} className="muted">{t.none}</td></tr>
            ) : null}
          </tbody>
        </table>
        {pages > 1 ? (
          <div className="pager">
            <Button disabled={page <= 1} onClick={() => go({ page: page - 1 })}>{t.previous}</Button>
            <span>{t.page(page, pages)}</span>
            <Button disabled={page >= pages} onClick={() => go({ page: page + 1 })}>{t.next}</Button>
          </div>
        ) : null}
      </Card>
    </>
  );
}
