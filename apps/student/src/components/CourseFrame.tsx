import type { StudentCourseDetail } from "@lms/shared";
import { Alert, CoverPhoto, Icon, PhotoCredits } from "@lms/ui";
import type { ReactNode } from "react";
import { percent } from "../lib/course.js";
import { text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { PayInfo } from "./PayInfo.js";
import { Progress } from "./ui.js";

const t = text.course;

/**
 * The frame of a course page and of a subject page (REQ-STU-014, 016, 090):
 * dark band, a card with the progress or the price, and the content below.
 */
export function CourseFrame({
  course,
  title,
  summary,
  back,
  facts,
  done,
  all,
  doneText,
  lessonId,
  startText,
  children,
}: {
  course: StudentCourseDetail;
  title: string;
  summary?: string;
  back: { href: string; label: string };
  /** Short facts under the title, as list items. */
  facts: ReactNode;
  done: number;
  all: number;
  /** Shown when every lesson is complete. */
  doneText: string;
  lessonId: string | undefined;
  startText: string;
  children: ReactNode;
}) {
  const allDone = all > 0 && done === all;
  const label = allDone ? t.again : done > 0 ? t.continue : startText;
  return (
    <div className="course-page">
      <header className="course-hero">
        <Link className="hero-back" href={back.href}><Icon name="back" size={18} />{back.label}</Link>
        <h1>{title}</h1>
        {summary ? <p>{summary}</p> : null}
        <ul className="hero-facts">{facts}</ul>
      </header>
      <aside className="course-side">
        <div className="course-buy">
          <CoverPhoto seed={course.id} url={course.coverUrl} />
          {course.enrolled ? (
            <div className="course-buy-body">
              <div className="progress-head">
                <h2>{t.progress}</h2>
                <strong>{t.percent(percent(done, all))}</strong>
              </div>
              <Progress done={done} all={all} />
              {allDone ? <Alert kind="success">{doneText}</Alert> : null}
              {lessonId ? (
                <div className="main-action"><Link href={`/courses/${course.id}/lessons/${lessonId}`} className={allDone ? "button" : "button primary"}><Icon name="play" size={18} />{label}</Link></div>
              ) : null}
            </div>
          ) : (
            <div className="course-buy-body">
              <PayInfo courseId={course.id} />
              <p className="muted">{t.notEnrolled}</p>
            </div>
          )}
        </div>
        <PhotoCredits label={text.common.photos} seeds={course.coverUrl ? [] : [course.id]} />
      </aside>
      <div className="course-main">{children}</div>
    </div>
  );
}
