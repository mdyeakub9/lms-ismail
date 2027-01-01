import type { InstructorSubject, Page } from "@lms/shared";
import { Alert, Card, Pager } from "@lms/ui";
import { useState } from "react";
import { CourseStatusBadge } from "../components/ui.js";
import { courseText as t } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 25;

/** REQ-ADM-092: the subjects an instructor works in. */
export function InstructorSubjects({ instructorId }: { instructorId: string }) {
  const { api } = useSession();
  const [page, setPage] = useState(1);
  const url = `/admin/instructors/${encodeURIComponent(instructorId)}/subjects?page=${page}&pageSize=${PAGE_SIZE}`;
  const { data, error } = useLoad(url, () => api.get<Page<InstructorSubject>>(url));
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  return (
    <Card title={t.teachesTitle}>
      <Alert>{error}</Alert>
      {data?.total === 0 ? <p className="muted">{t.teachesNone}</p> : null}
      {data && data.items.length > 0 ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th scope="col">{t.colSubject}</th><th scope="col">{t.colCourse}</th><th scope="col">{t.colStatus}</th></tr></thead>
            <tbody>
              {data.items.map(({ id, name, course }) => (
                <tr key={id}>
                  <th scope="row"><Link className="row-link" href={`/courses/${course.id}/subjects/${id}`}>{name}</Link></th>
                  <td><Link className="row-link" href={`/courses/${course.id}`}>{course.title}</Link></td>
                  <td><CourseStatusBadge status={course.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager page={page} pages={pages} label={t.page(page, pages)} previousLabel={t.previous} nextLabel={t.next} onPage={setPage} />
    </Card>
  );
}
