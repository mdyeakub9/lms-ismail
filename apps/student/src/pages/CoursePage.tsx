import type { StudentCourseDetail } from "@lms/shared";
import { Alert, Card, Icon, PageHeader } from "@lms/ui";
import { PayCard } from "../components/PayCard.js";
import { PlainText, Progress } from "../components/ui.js";
import { nextLesson } from "../lib/course.js";
import { text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

// REQ-STU-013, 014: course details for everyone; lessons open only when enrolled.
export function CoursePage({ id }: { id: string }) {
  const { api } = useSession();
  const { data: course, error } = useLoad(`course:${id}`, () => api.get<StudentCourseDetail>(`/student/courses/${id}`));
  if (!course) return error ? <Alert>{error}</Alert> : <p className="muted">{text.common.loading}</p>;

  const next = nextLesson(course);
  const allDone = course.lessonCount > 0 && course.completedCount === course.lessonCount;
  const startLabel = allDone ? text.course.again : course.completedCount > 0 ? text.course.continue : text.course.start;
  const back = course.enrolled ? { href: "/", label: text.course.backMine } : { href: "/catalog", label: text.course.backAll };

  return (
    <>
      <PageHeader
        title={course.title}
        back={<Link href={back.href}><Icon name="back" size={18} />{back.label}</Link>}
        help={`${text.myCourses.by(course.instructorName)} · ${text.common.lessons(course.lessonCount)}`}
      />
      <div className="with-aside">
        <div className="stack">
          {course.enrolled ? null : <Alert kind="info">{text.course.notEnrolled}</Alert>}
          <Card title={text.course.content}>
            {course.lessonCount === 0 ? <p className="muted">{text.course.noLessons}</p> : <Outline course={course} />}
          </Card>
        </div>
        <div className="stack">
          {course.enrolled ? (
            <Card title={text.course.progress}>
              <div className="progress-card">
                <Progress done={course.completedCount} all={course.lessonCount} />
                {allDone ? <Alert kind="success">{text.course.allDone}</Alert> : null}
                {next ? <Link href={`/courses/${course.id}/lessons/${next.id}`} className={allDone ? "button" : "button primary"}>{startLabel}</Link> : null}
              </div>
            </Card>
          ) : (
            <PayCard courseId={course.id} />
          )}
          {course.summary || course.description ? (
            <Card title={text.course.about}>
              {course.summary ? <p>{course.summary}</p> : null}
              {course.description ? <PlainText value={course.description} /> : null}
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

/** Sections and lessons in order; `current` marks the lesson being watched. */
export function Outline({ course, current }: { course: StudentCourseDetail; current?: string }) {
  return (
    <ol className="outline">
      {course.sections.filter((s) => s.lessons.length > 0).map((s) => (
        <li key={s.id}>
          <h3>{s.title}</h3>
          <ol>
            {s.lessons.map((l) => {
              const inside = (
                <>
                  <Icon name={l.completed ? "check" : "play"} size={18} />
                  <span className="grow">{l.title}</span>
                  {l.completed ? <span className="sr-only">{text.course.completed}</span> : null}
                </>
              );
              return (
                <li key={l.id} className={l.completed ? "is-done" : undefined}>
                  {course.enrolled ? (
                    <Link className="outline-lesson" href={`/courses/${course.id}/lessons/${l.id}`} {...(l.id === current ? { "aria-current": "page" as const } : {})}>{inside}</Link>
                  ) : (
                    <span className="outline-lesson">{inside}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </li>
      ))}
    </ol>
  );
}
