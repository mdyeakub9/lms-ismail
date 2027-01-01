import type { MyCourseItem, Page } from "@lms/shared";
import { Alert, Badge, Card, PhotoCredits, PageHeader } from "@lms/ui";
import { CourseCard } from "../components/CourseCard.js";
import { byLine } from "../lib/course.js";
import { ListPager, Progress } from "../components/ui.js";
import { text } from "../lib/messages.js";
import { Link, navigate, pageOf, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PAGE_SIZE = 25;

// REQ-STU-012: the courses the student is enrolled in, with progress.
export function MyCoursesPage() {
  const { api } = useSession();
  const page = pageOf(useLocation().query);
  const { data, error } = useLoad(`mine:${page}`, () => api.get<Page<MyCourseItem>>(`/student/my-courses?page=${page}&pageSize=${PAGE_SIZE}`));

  return (
    <>
      <PageHeader title={text.myCourses.title} count={data?.total} help={text.myCourses.help} />
      <Alert>{error}</Alert>
      {data?.total === 0 ? (
        <Card>
          <p>{text.myCourses.empty}</p>
          <Link href="/catalog" className="button primary">{text.myCourses.browse}</Link>
        </Card>
      ) : null}
      {data && data.items.length > 0 ? (
        <>
          <ul className="course-grid">
            {data.items.map((c) => (
              <CourseCard key={c.id} id={c.id} title={c.title} coverUrl={c.coverUrl} {...(c.available ? { href: `/courses/${c.id}` } : {})}>
                <p className="muted">{byLine(c.instructorNames)}</p>
                {c.available ? null : <Badge tone="warn">{text.myCourses.unavailable}</Badge>}
                <Progress done={c.completedCount} all={c.lessonCount} />
              </CourseCard>
            ))}
          </ul>
          <PhotoCredits label={text.common.photos} seeds={data.items.filter((c) => !c.coverUrl).map((c) => c.id)} />
          <ListPager page={page} pageSize={PAGE_SIZE} total={data.total} onPage={(p) => navigate(p > 1 ? `/?page=${p}` : "/")} />
        </>
      ) : null}
    </>
  );
}
