import { CourseStatusSchema, COURSE_TEXT_LIMITS, type CourseDetail, type CourseListItem, type CourseStatus, type Page } from "@lms/shared";
import { Button } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { Alert, Card, Field, formatDate, StatusBadge, TextArea } from "../components/ui.js";
import { errorText, text } from "../lib/messages.js";
import { Link, navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 25;

// REQ-INS-010: the instructor's own courses (the API returns only those),
// newest change first, with a status filter and a "new course" form.
export function CoursesPage() {
  const { api } = useSession();
  const { query } = useLocation();
  const statusParam = CourseStatusSchema.safeParse(query.get("status"));
  const status: CourseStatus | undefined = statusParam.success ? statusParam.data : undefined;
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (status) params.set("status", status);
  const { data, error } = useLoad(params.toString(), () => api.get<Page<CourseListItem>>(`/instructor/courses?${params}`));

  const go = (next: { status?: CourseStatus | undefined; page?: number }) => {
    const q = new URLSearchParams();
    const s = "status" in next ? next.status : status;
    if (s) q.set("status", s);
    if ((next.page ?? 1) > 1) q.set("page", String(next.page));
    navigate(q.size ? `/?${q}` : "/");
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const [showForm, setShowForm] = useState(false);

  return (
    <>
      <h1>{text.courses.title}</h1>
      {showForm ? (
        <NewCourseForm onCancel={() => setShowForm(false)} />
      ) : (
        <p>
          <Button className="primary" onClick={() => setShowForm(true)}>{text.courses.newCourse}</Button>
        </p>
      )}
      <Card>
        <div className="filters">
          <label className="sr-only" htmlFor="status-filter">{text.courses.filterLabel}</label>
          <select
            id="status-filter"
            value={status ?? ""}
            onChange={(e) => {
              const parsed = CourseStatusSchema.safeParse(e.target.value);
              go({ status: parsed.success ? parsed.data : undefined });
            }}
          >
            <option value="">{text.courses.filterAll}</option>
            {CourseStatusSchema.options.map((s) => (
              <option key={s} value={s}>{text.status[s]}</option>
            ))}
          </select>
        </div>
        <Alert>{error}</Alert>
        {data && data.items.length === 0 ? <p className="muted">{text.courses.empty}</p> : null}
        {data && data.items.length > 0 ? (
          <table className="table">
            <thead>
              <tr>
                <th>{text.courses.colTitle}</th>
                <th>{text.courses.colStatus}</th>
                <th>{text.courses.colLessons}</th>
                <th>{text.courses.colChanged}</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/courses/${c.id}`}>{c.title}</Link></td>
                  <td><StatusBadge status={c.status} /></td>
                  <td>{c.lessonCount}</td>
                  <td>{formatDate(c.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {data ? (
          <div className="pager">
            <Button disabled={page <= 1} onClick={() => go({ page: page - 1 })}>{text.common.previous}</Button>
            <span className="muted">{text.common.page(page, pages)} · {text.common.total(data.total)}</span>
            <Button disabled={page >= pages} onClick={() => go({ page: page + 1 })}>{text.common.next}</Button>
          </div>
        ) : null}
      </Card>
    </>
  );
}

function NewCourseForm({ onCancel }: { onCancel: () => void }) {
  const { api } = useSession();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    api
      .post<CourseDetail>("/instructor/courses", {
        title: String(form.get("title") ?? ""),
        summary: String(form.get("summary") ?? ""),
        description: String(form.get("description") ?? ""),
      })
      .then((course) => navigate(`/courses/${course.id}`))
      .catch((e: unknown) => {
        setError(errorText(e));
        setBusy(false);
      });
  };

  return (
    <Card title={text.courses.newCourse}>
      <Alert>{error}</Alert>
      <form onSubmit={onSubmit}>
        <CourseFields />
        <div className="actions">
          <Button type="submit" className="primary" disabled={busy}>{text.courses.create}</Button>
          <Button type="button" onClick={onCancel}>{text.common.cancel}</Button>
        </div>
      </form>
    </Card>
  );
}

/** Title, summary and description inputs, shared by "new course" and "edit details". */
export function CourseFields({ course }: { course?: Pick<CourseDetail, "title" | "summary" | "description"> }) {
  return (
    <>
      <Field
        label={text.courses.courseTitle}
        name="title"
        required
        minLength={COURSE_TEXT_LIMITS.courseTitle.min}
        maxLength={COURSE_TEXT_LIMITS.courseTitle.max}
        defaultValue={course?.title}
        hint={text.courses.courseTitleHint}
        autoFocus
      />
      <Field
        label={text.courses.summary}
        name="summary"
        maxLength={COURSE_TEXT_LIMITS.summary}
        defaultValue={course?.summary}
        hint={text.courses.summaryHint}
      />
      <TextArea
        label={text.courses.description}
        name="description"
        maxLength={COURSE_TEXT_LIMITS.description}
        defaultValue={course?.description}
        hint={text.courses.descriptionHint}
      />
    </>
  );
}
