import { CourseStatusSchema, COURSE_TEXT_LIMITS, type CourseDetail, type CourseListItem, type CourseStatus, type Page } from "@lms/shared";
import { Alert, Button, Card, Cover, Field, PageHeader, Pager, Tabs, TextArea } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { formatDate, StatusBadge } from "../components/ui.js";
import { errorText, text } from "../lib/messages.js";
import { Link, navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 24;

const STATUS_TABS: readonly { value: CourseStatus | ""; label: string }[] = [
  { value: "", label: text.courses.filterAll },
  ...(["PUBLISHED", "DRAFT", "IN_REVIEW", "CHANGES_REQUESTED", "UNPUBLISHED"] as const).map((value) => ({ value, label: text.status[value] })),
];

// REQ-INS-010, 015: the instructor's own courses (the API returns only those),
// newest change first, as cards with status tabs and a "new course" form.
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
      <PageHeader
        title={text.courses.title}
        count={data?.total}
        help={text.courses.help}
        actions={showForm ? null : <Button className="primary" icon="plus" onClick={() => setShowForm(true)}>{text.courses.newCourse}</Button>}
      />
      {showForm ? <NewCourseForm onCancel={() => setShowForm(false)} /> : null}
      <Tabs label={text.courses.filterLabel} value={status ?? ""} options={STATUS_TABS} onChange={(next) => go({ status: next || undefined })} />
      <Alert>{error}</Alert>
      {data && data.items.length === 0 ? (
        <Card><p className="empty">{status ? text.courses.noneInStatus : text.courses.empty}</p></Card>
      ) : null}
      {data && data.items.length > 0 ? (
        <ul className="course-grid">
          {data.items.map((course) => (
            <li key={course.id}>
              <Link href={`/courses/${course.id}`} className="course-card">
                <Cover seed={course.id} />
                <span className="course-card-body">
                  <StatusBadge status={course.status} />
                  <strong>{course.title}</strong>
                  <small>{text.common.lessons(course.lessonCount)}</small>
                  <small>{text.courses.changed(formatDate(course.updatedAt))}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <Pager
        page={page}
        pages={pages}
        label={text.common.page(page, pages)}
        previousLabel={text.common.previous}
        nextLabel={text.common.next}
        onPage={(next) => go({ page: next })}
      />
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
