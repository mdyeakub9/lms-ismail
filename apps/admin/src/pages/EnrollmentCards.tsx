import type { CourseListItem, EnrollmentView, Page } from "@lms/shared";
import { Alert, Button, Card, ConfirmButton, Pager, Person, SearchInput } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { CourseStatusBadge, formatDate } from "../components/ui.js";
import { enrollmentText as t, errorText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 25;

/** Active enrollments of one student or of one course, one page at a time. */
function useEnrollments(filter: "studentId" | "courseId", id: string) {
  const { api } = useSession();
  const [page, setPage] = useState(1);
  const url = `/admin/enrollments?${filter}=${encodeURIComponent(id)}&page=${page}&pageSize=${PAGE_SIZE}`;
  const load = useLoad(url, () => api.get<Page<EnrollmentView>>(url));
  const pages = Math.max(1, Math.ceil((load.data?.total ?? 0) / PAGE_SIZE));
  const pager = (
    <Pager
      page={page}
      pages={pages}
      label={text.common.page(page, pages)}
      previousLabel={text.common.previous}
      nextLabel={text.common.next}
      onPage={setPage}
    />
  );
  return { ...load, pager, toFirstPage: () => setPage(1) };
}

/** REQ-ADM-024: the courses of one student, enroll in another one, remove. */
export function StudentEnrollments({ studentId, studentName }: { studentId: string; studentName: string }) {
  const { api } = useSession();
  const { data, error, reload, pager, toFirstPage } = useEnrollments("studentId", studentId);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = (work: Promise<unknown>, done: string) => {
    setBusy(true);
    setMessage("");
    setActionError("");
    work
      .then(() => {
        setMessage(done);
        toFirstPage();
        reload();
      })
      .catch((e: unknown) => setActionError(errorText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <Card
      title={t.studentTitle}
      actions={adding ? null : <Button className="primary" icon="plus" onClick={() => setAdding(true)}>{t.enroll}</Button>}
    >
      <div className="messages">
        <Alert>{error || actionError}</Alert>
        <Alert kind="success">{message}</Alert>
      </div>
      {adding ? (
        <CoursePicker
          busy={busy}
          onClose={() => setAdding(false)}
          onPick={(course) => run(api.post("/admin/enrollments", { studentId, courseId: course.id }), t.enrolled(studentName, course.title))}
        />
      ) : null}
      {data?.total === 0 ? <p className="empty">{t.studentNone}</p> : null}
      {data && data.items.length > 0 ? (
        <div className="table-wrap">
          <table className="table stack-on-phone">
            <thead><tr><th>{t.colCourse}</th><th>{t.colStatus}</th><th>{t.colSince}</th><th aria-label={t.remove} /></tr></thead>
            <tbody>
              {data.items.map((e) => (
                <tr key={e.id}>
                  <th scope="row"><Link className="row-link" href={`/courses/${e.course.id}`}>{e.course.title}</Link></th>
                  <td><CourseStatusBadge status={e.course.status} /></td>
                  <td className="nowrap">{formatDate(e.enrolledAt)}</td>
                  <td>
                    <ConfirmButton
                      label={t.remove}
                      question={t.confirmRemove}
                      cancelLabel={text.common.cancel}
                      disabled={busy}
                      onConfirm={() => run(api.post(`/admin/enrollments/${e.id}/remove`), t.removed(studentName, e.course.title))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {pager}
    </Card>
  );
}

/** Finds a published course by title; the API refuses any other course. */
function CoursePicker({ busy, onPick, onClose }: { busy: boolean; onPick: (course: CourseListItem) => void; onClose: () => void }) {
  const { api } = useSession();
  const [q, setQ] = useState("");
  const params = new URLSearchParams({ status: "PUBLISHED", pageSize: "10" });
  if (q) params.set("q", q);
  const url = `/admin/courses?${params}`;
  const { data, error } = useLoad(url, () => api.get<Page<CourseListItem>>(url));

  const onSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setQ(String(new FormData(event.currentTarget).get("q") ?? "").trim());
  };

  return (
    <div className="picker">
      <form className="search-form" role="search" onSubmit={onSearch}>
        <SearchInput label={t.searchCourse} name="q" maxLength={100} autoFocus />
        <Button type="submit">{text.common.search}</Button>
      </form>
      <Alert>{error}</Alert>
      {data?.items.length === 0 ? <p className="muted">{t.noCourse}</p> : null}
      <ul>
        {data?.items.map((c) => (
          <li key={c.id}>
            <span className="grow"><strong>{c.title}</strong><small className="muted">{c.instructor?.name}</small></span>
            <Button disabled={busy} aria-label={t.enrollIn(c.title)} onClick={() => onPick(c)}>{t.pick}</Button>
          </li>
        ))}
      </ul>
      {data && data.total > data.items.length ? <p className="muted">{t.moreCourses}</p> : null}
      <Button className="quiet" onClick={onClose}>{text.common.close}</Button>
    </div>
  );
}

/** REQ-ADM-025: how many students a course has, and who they are. */
export function CourseEnrollments({ courseId }: { courseId: string }) {
  const { data, error, pager } = useEnrollments("courseId", courseId);
  return (
    <Card title={data ? t.courseTitle(data.total) : t.courseTitleLoading}>
      <Alert>{error}</Alert>
      {data?.total === 0 ? <p className="muted">{t.courseNone}</p> : null}
      {data && data.items.length > 0 ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{t.colStudent}</th><th>{t.colSince}</th></tr></thead>
            <tbody>
              {data.items.map((e) => (
                <tr key={e.id}>
                  <th scope="row">
                    <Person name={e.student.name} detail={e.student.email}><Link href={`/students/${e.student.id}`}>{e.student.name}</Link></Person>
                  </th>
                  <td className="nowrap">{formatDate(e.enrolledAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {pager}
    </Card>
  );
}
