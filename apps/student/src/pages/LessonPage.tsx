import type { LessonProgressResponse, StudentCourseDetail, StudentLesson } from "@lms/shared";
import { Alert, Badge, Button, Card, Icon, PageHeader, useToast } from "@lms/ui";
import { useState } from "react";
import { PlainText } from "../components/ui.js";
import { VideoPlayer } from "../components/VideoPlayer.js";
import { neighbours } from "../lib/course.js";
import { errorText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useMe, useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { Outline } from "./CoursePage.js";

// REQ-STU-014, 015: one lesson with its video, notes and "mark as complete".
export function LessonPage({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const { api } = useSession();
  const toast = useToast();
  const me = useMe();
  const course = useLoad(`course:${courseId}`, () => api.get<StudentCourseDetail>(`/student/courses/${courseId}`));
  const lesson = useLoad(`lesson:${lessonId}`, () => api.get<StudentLesson>(`/student/courses/${courseId}/lessons/${lessonId}`));
  const [busy, setBusy] = useState(false);

  const back = <Link href={`/courses/${courseId}`}><Icon name="back" size={18} />{text.lesson.back}</Link>;
  if (lesson.error) return <><div className="back">{back}</div><Alert>{lesson.error}</Alert></>;
  if (!lesson.data) return <p className="muted">{text.common.loading}</p>;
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

  const { previous, next } = course.data ? neighbours(course.data, lessonId) : {};
  return (
    <>
      <PageHeader title={title} back={back} badge={completed ? <Badge tone="ok">{text.lesson.completed}</Badge> : null} />
      <div className="with-aside">
        <div className="stack">
          {videoId ? <VideoPlayer videoId={videoId} title={title} watermark={`${me.name} · ${me.email}`} /> : <Alert kind="info">{text.lesson.noVideo}</Alert>}
          <div className="lesson-actions">
            <Button className={completed ? "" : "primary"} disabled={busy} onClick={setCompleted}>
              {completed ? text.lesson.undoComplete : text.lesson.markComplete}
            </Button>
            <span className="actions">
              {previous ? <Link className="button" href={`/courses/${courseId}/lessons/${previous.id}`}>{text.lesson.previous}</Link> : null}
              {next ? <Link className="button" href={`/courses/${courseId}/lessons/${next.id}`}>{text.lesson.next}</Link> : null}
            </span>
          </div>
          {notes ? <Card title={text.lesson.notes}><PlainText value={notes} /></Card> : null}
        </div>
        {course.data ? <Card title={text.course.content}><Outline course={course.data} current={lessonId} /></Card> : null}
      </div>
    </>
  );
}
