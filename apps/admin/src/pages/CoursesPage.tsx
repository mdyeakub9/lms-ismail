import { CourseStatusSchema, type AdminCourse, type AdminCourseListItem, type CourseStatus, type Page } from "@lms/shared";
import { Alert, Button, Card, CoverPhoto, FormModal, PageHeader, Pager, SearchInput, Tabs } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { CourseFields } from "../components/CourseFields.js";
import { CourseStatusBadge, formatDate } from "../components/ui.js";
import { courseText as t, errorText, text } from "../lib/messages.js";
import { Link, navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 25;

const STATUS_TABS: readonly { value: CourseStatus | ""; label: string }[] = [
  { value: "", label: text.people.all },
  ...(["PUBLISHED", "DRAFT", "UNPUBLISHED"] as const).map((value) => ({ value, label: t.status[value] })),
];

// REQ-ADM-021, 023, 090: every course, newest change first, with title search,
// status filter and pages, and "new course".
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
  const { data, error } = useLoad(url, () => api.get<Page<AdminCourseListItem>>(url));

  const [adding, setAdding] = useState(false);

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
    go({ q: String(form.get("q") ?? "").trim() });
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader title={t.title} count={data?.total} help={t.help} actions={<Button className="primary" icon="plus" onClick={() => setAdding(true)}>{t.add}</Button>} />
      {adding ? <NewCourse onClose={() => setAdding(false)} /> : null}
      <Card flush>
        <div className="toolbar">
          <form className="search-form" onSubmit={onSearch} key={q}>
            <SearchInput label={t.searchPlaceholder} name="q" defaultValue={q} maxLength={100} />
            <Button type="submit">{t.search}</Button>
          </form>
          <Tabs label={t.colStatus} value={status} options={STATUS_TABS} onChange={(next) => go({ status: next })} />
        </div>
        <Alert>{error}</Alert>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t.colTitle}</th>
                <th scope="col">{t.colStatus}</th>
                <th scope="col">{t.colSubjects}</th>
                <th scope="col">{t.colInstructors}</th>
                <th scope="col">{t.colLessons}</th>
                <th scope="col">{t.colChanged}</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((course) => (
                <tr key={course.id}>
                  <th scope="row">
                    <span className="course-name">
                      {course.coverUrl ? <CoverPhoto seed={course.id} url={course.coverUrl} /> : null}
                      <Link href={`/courses/${course.id}`} className="row-link">{course.title}</Link>
                    </span>
                  </th>
                  <td><CourseStatusBadge status={course.status} /></td>
                  <td>{course.subjectCount}</td>
                  <td>{course.instructorCount}</td>
                  <td>{course.lessonCount}</td>
                  <td className="nowrap muted">{formatDate(course.updatedAt)}</td>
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
          label={t.page(page, pages)}
          previousLabel={t.previous}
          nextLabel={t.next}
          onPage={(next) => go({ page: next })}
        />
      </Card>
    </>
  );
}

/** A new course starts as a draft; its page opens next, to add the subjects. */
function NewCourse({ onClose }: { onClose: () => void }) {
  const { api } = useSession();
  const onSubmit = (form: FormData) =>
    api
      .post<AdminCourse>("/admin/courses", { title: form.get("title"), summary: form.get("summary"), description: form.get("description") })
      .then((course) => navigate(`/courses/${course.id}`));
  return (
    <FormModal
      size="wide"
      title={t.add}
      closeLabel={text.common.close}
      cancelLabel={t.cancel}
      submitLabel={t.create}
      errorText={errorText}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <CourseFields />
    </FormModal>
  );
}
