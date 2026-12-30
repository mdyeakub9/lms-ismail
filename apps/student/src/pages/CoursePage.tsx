import type { StudentCourseDetail } from "@lms/shared";
import { Alert, Avatar, CoverPhoto, Icon, PhotoCredits, Skeleton } from "@lms/ui";
import { Outline } from "../components/Outline.js";
import { PayInfo } from "../components/PayInfo.js";
import { PlainText, Progress } from "../components/ui.js";
import { nextLesson, percent } from "../lib/course.js";
import { text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

// REQ-STU-013, 014, 016: course details for everyone; lessons open only when enrolled.
export function CoursePage({ id }: { id: string }) {
  const { api } = useSession();
  const { data: course, error } = useLoad(`course:${id}`, () => api.get<StudentCourseDetail>(`/student/courses/${id}`));
  if (!course) return error ? <Alert>{error}</Alert> : <Skeleton label={text.common.loading} rows={4} />;

  const next = nextLesson(course);
  const allDone = course.lessonCount > 0 && course.completedCount === course.lessonCount;
  const startLabel = allDone ? text.course.again : course.completedCount > 0 ? text.course.continue : text.course.start;
  const back = course.enrolled ? { href: "/", label: text.course.backMine } : { href: "/catalog", label: text.course.backAll };

  return (
    <div className="course-page">
      <header className="course-hero">
        <Link className="hero-back" href={back.href}><Icon name="back" size={18} />{back.label}</Link>
        <h1>{course.title}</h1>
        {course.summary ? <p>{course.summary}</p> : null}
        <ul className="hero-facts">
          <li><Avatar name={course.instructorName} /><span><small>{text.course.instructor}</small>{course.instructorName}</span></li>
          <li><Icon name="steps" />{text.course.sections(course.sections.length)}</li>
          <li><Icon name="video" />{text.common.lessons(course.lessonCount)}</li>
        </ul>
      </header>
      <aside className="course-side">
        <div className="course-buy">
          <CoverPhoto seed={course.id} />
          {course.enrolled ? (
            <div className="course-buy-body">
              <div className="progress-head">
                <h2>{text.course.progress}</h2>
                <strong>{text.course.percent(percent(course.completedCount, course.lessonCount))}</strong>
              </div>
              <Progress done={course.completedCount} all={course.lessonCount} />
              {allDone ? <Alert kind="success">{text.course.allDone}</Alert> : null}
              {next ? <div className="main-action"><Link href={`/courses/${course.id}/lessons/${next.id}`} className={allDone ? "button" : "button primary"}><Icon name="play" size={18} />{startLabel}</Link></div> : null}
            </div>
          ) : (
            <div className="course-buy-body">
              <PayInfo courseId={course.id} />
              <p className="muted">{text.course.notEnrolled}</p>
            </div>
          )}
        </div>
        <PhotoCredits label={text.common.photos} seeds={[course.id]} />
      </aside>
      <div className="course-main">
        {course.description ? (
          <section>
            <h2>{text.course.about}</h2>
            <PlainText value={course.description} />
          </section>
        ) : null}
        <section>
          <h2>{text.course.content}</h2>
          {course.lessonCount === 0 ? <p className="muted">{text.course.noLessons}</p> : <Outline course={course} />}
        </section>
      </div>
    </div>
  );
}
