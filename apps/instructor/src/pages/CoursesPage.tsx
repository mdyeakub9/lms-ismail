import { CourseStatusSchema, type CourseStatus, type InstructorCourseListItem, type Page } from "@lms/shared";
import { Alert, Card, CoverPhoto, PageHeader, Pager, PhotoCredits, Tabs } from "@lms/ui";
import { formatDate, StatusBadge } from "../components/ui.js";
import { text } from "../lib/messages.js";
import { Link, navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 24;

const STATUS_TABS: readonly { value: CourseStatus | ""; label: string }[] = [
  { value: "", label: text.courses.filterAll },
  ...(["PUBLISHED", "DRAFT", "UNPUBLISHED"] as const).map((value) => ({ value, label: text.status[value] })),
];

// REQ-INS-010, 015, 090: the courses in which the instructor has a subject (the
// API returns only those), newest change first, as cards with status tabs.
export function CoursesPage() {
  const { api } = useSession();
  const { query } = useLocation();
  const statusParam = CourseStatusSchema.safeParse(query.get("status"));
  const status: CourseStatus | undefined = statusParam.success ? statusParam.data : undefined;
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (status) params.set("status", status);
  const { data, error } = useLoad(params.toString(), () => api.get<Page<InstructorCourseListItem>>(`/instructor/courses?${params}`));

  const go = (next: { status?: CourseStatus | undefined; page?: number }) => {
    const q = new URLSearchParams();
    const s = "status" in next ? next.status : status;
    if (s) q.set("status", s);
    if ((next.page ?? 1) > 1) q.set("page", String(next.page));
    navigate(q.size ? `/?${q}` : "/");
  };

  return (
    <>
      <PageHeader
        title={text.courses.title}
        count={data?.total}
        help={text.courses.help}
      />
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
                <CoverPhoto seed={course.id} url={course.coverUrl} />
                <span className="course-card-body">
                  <StatusBadge status={course.status} />
                  <strong>{course.title}</strong>
                  <small>{text.courses.yourSubjects(course.subjects)}</small>
                  <small>{text.common.lessons(course.lessonCount)}</small>
                  <small>{text.courses.changed(formatDate(course.updatedAt))}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <PhotoCredits label={text.common.photos} seeds={data?.items.filter((course) => !course.coverUrl).map((course) => course.id) ?? []} />
      <Pager
        page={page}
        pageSize={PAGE_SIZE}
        total={data?.total ?? 0}
        label={text.common.pages}
        rangeLabel={text.common.range}
        pageLabel={text.common.page}
        previousLabel={text.common.previous}
        nextLabel={text.common.next}
        onPage={(next) => go({ page: next })}
      />
    </>
  );
}
