import type { LessonProgressResponse, StudentCourseDetail, StudentLesson, StudentSubject } from "@lms/shared";
import { Alert, Badge, Button, Icon, useToast } from "@lms/ui";
import { useState, type ReactNode } from "react";
import { Outline } from "../components/Outline.js";
import { PlainText, Progress } from "../components/ui.js";
import { VideoPlayer } from "../components/VideoPlayer.js";
import { neighbours, subjectOf, subjectPath } from "../lib/course.js";
import { errorText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useMe, useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

// REQ-STU-014, 015, 090: one lesson with its video, notes and "mark as complete".
export function LessonPage({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const { api } = useSession();
  const toast = useToast();
  const me = useMe();
  const course = useLoad(`course:${courseId}`, () => api.get<StudentCourseDetail>(`/student/courses/${courseId}`));
  const lesson = useLoad(`lesson:${lessonId}`, () => api.get<StudentLesson>(`/student/courses/${courseId}/lessons/${lessonId}`));
  const [busy, setBusy] = useState(false);

  const subject = course.data ? subjectOf(course.data, lessonId) : undefined;

  if (!lesson.data) {
    return (
      <LearnFrame courseId={courseId} course={course.data} subject={subject}>
        <div className="learn-main learn-message">{lesson.error ? <Alert>{lesson.error}</Alert> : <p className="muted">{text.common.loading}</p>}</div>
      </LearnFrame>
    );
  }
  const { title, notes, videoId, completed } = lesson.data;

  const setCompleted = () => {
    setBusy(true);
    toast.clear();
    api
      .put<LessonProgressResponse>(`/student/courses/${courseId}/lessons/${lessonId}/progress`, { completed: !completed })
      .then((res) => {
        lesson.setData((l) => (l ? { ...l, completed: res.completed } : l));
        course.reload();
        toast.success(res.completed ? text.lesson.completedToast : text.lesson.undoneToast);
      })
      .catch((e: unknown) => toast.error(errorText(e)))
      .finally(() => setBusy(false));
  };

  const { previous, next } = subject ? neighbours(subject, lessonId) : {};
  const section = subject?.sections.find((s) => s.lessons.some((l) => l.id === lessonId));
  const links = (
    <span className="player-links">
      {previous ? <Link className="button" href={`/courses/${courseId}/lessons/${previous.id}`}><Icon name="back" size={18} />{text.lesson.previous}</Link> : null}
      {next ? <Link className="button" href={`/courses/${courseId}/lessons/${next.id}`}>{text.lesson.next}<Icon name="next" size={18} /></Link> : null}
    </span>
  );
  return (
    <LearnFrame courseId={courseId} course={course.data} subject={subject}>
      <div className="learn-main">
        <div className="learn-stage">
          {videoId ? (
            <VideoPlayer videoId={videoId} title={title} watermark={`${me.name} · ${me.email}`} links={links} />
          ) : (
            <div className="player">
              <div className="video video-missing"><Icon name="video" size={40} /><p>{text.lesson.noVideo}</p></div>
              <div className="player-bar">{links}</div>
            </div>
          )}
        </div>
        <div className="learn-body">
          <header className="learn-title">
            <div>
              {subject && section ? <small>{subject.name} · {section.title}</small> : null}
              <h1>{title}</h1>
              {completed ? <Badge tone="ok">{text.lesson.completed}</Badge> : null}
            </div>
            <Button className={completed ? "" : "primary"} {...(completed ? {} : { icon: "check" as const })} disabled={busy} onClick={setCompleted}>
              {completed ? text.lesson.undoComplete : text.lesson.markComplete}
            </Button>
          </header>
          {notes ? <section><h2>{text.lesson.notes}</h2><PlainText value={notes} /></section> : null}
        </div>
        <nav className="learn-actions" aria-label={text.lesson.actions}>
          {previous ? <Link className="button" href={`/courses/${courseId}/lessons/${previous.id}`} aria-label={text.lesson.previous}><Icon name="back" /></Link> : <span />}
          <Button className={completed ? "is-complete" : "primary"} icon="check" aria-label={completed ? text.lesson.undoComplete : text.lesson.markComplete} disabled={busy} onClick={setCompleted}>
            {completed ? text.lesson.completeShort : text.lesson.markComplete}
          </Button>
          {next ? <Link className="button" href={`/courses/${courseId}/lessons/${next.id}`} aria-label={text.lesson.next}><Icon name="next" /></Link> : <span />}
        </nav>
      </div>
      {course.data && subject ? (
        <aside className="learn-side" aria-label={subject.name}>
          <h2>{subject.name}</h2>
          <Outline course={course.data} subject={subject} current={lessonId} />
        </aside>
      ) : null}
    </LearnFrame>
  );
}

/** The whole window for learning: a slim bar with the way back and the progress, and no side menu. */
function LearnFrame({
  courseId,
  course,
  subject,
  children,
}: {
  courseId: string;
  course: StudentCourseDetail | null;
  subject: StudentSubject | undefined;
  children: ReactNode;
}) {
  return (
    <div className="learn">
      <div className="learn-bar">
        {subject ? (
          <Link href={subjectPath(courseId, subject.id)}><Icon name="back" /><span>{text.lesson.backTo(subject.name)}</span></Link>
        ) : (
          <Link href={`/courses/${courseId}`}><Icon name="back" /><span>{text.lesson.back}</span></Link>
        )}
        <strong>{course?.title}</strong>
        {course ? <Progress done={course.completedCount} all={course.lessonCount} /> : null}
      </div>
      <main className="learn-grid">{children}</main>
    </div>
  );
}
