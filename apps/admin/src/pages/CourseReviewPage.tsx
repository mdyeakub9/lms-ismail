import { COURSE_TEXT_LIMITS, type CourseDetail, type LessonView } from "@lms/shared";
import { Button } from "@lms/ui";
import { useId, useState, type FormEvent } from "react";
import { Alert, Card, CourseStatusBadge, formatDate } from "../components/ui.js";
import { VideoPreview } from "../components/VideoPreview.js";
import { ApiError } from "../lib/api.js";
import { courseText as t, errorText } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

type Step = "approve" | "send-back" | "unpublish";

// REQ-ADM-021, 022: read-only view of one course, with approve, send back and
// unpublish. Admins never change the content; the API refuses it anyway.
export function CourseReviewPage({ id }: { id: string }) {
  const { api } = useSession();
  const path = `/admin/courses/${encodeURIComponent(id)}`;
  const { data: course, error, setData, reload } = useLoad(path, () => api.get<CourseDetail>(path));
  const [asking, setAsking] = useState<Step | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const reasonId = useId();

  const run = (step: Step, reason?: string) => {
    setBusy(true);
    setActionError("");
    setMessage("");
    api
      .post<CourseDetail>(`${path}/${step}`, reason === undefined ? {} : { reason })
      .then((updated) => {
        setData(updated);
        setAsking(null);
        setMessage(step === "approve" ? t.approved : step === "send-back" ? t.sentBack : t.unpublished);
      })
      .catch((e: unknown) => {
        setActionError(errorText(e));
        if (e instanceof ApiError && e.code === "invalid_status") {
          setAsking(null);
          reload();
        }
      })
      .finally(() => setBusy(false));
  };

  const onReason = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!asking) return;
    run(asking, String(new FormData(event.currentTarget).get("reason") ?? "").trim());
  };

  if (error) return <><p><Link href="/courses">{t.back}</Link></p><Alert>{error}</Alert></>;
  if (!course) return null;

  return (
    <>
      <p><Link href="/courses">{t.back}</Link></p>
      <div className="title-row">
        <h1>{course.title}</h1>
        <CourseStatusBadge status={course.status} />
      </div>
      <Alert kind="success">{message}</Alert>
      <Alert>{actionError}</Alert>

      <Card>
        <dl className="details">
          <dt>{t.byInstructor}</dt><dd>{course.instructor?.name}</dd>
          <dt>{t.lessons}</dt><dd>{course.lessonCount}</dd>
          <dt>{t.lastChange}</dt><dd>{formatDate(course.updatedAt)}</dd>
          <dt>{t.summary}</dt><dd className="plain">{course.summary || t.empty}</dd>
          <dt>{t.description}</dt><dd className="plain">{course.description || t.empty}</dd>
          {course.reviewReason ? (<><dt>{t.reviewReason}</dt><dd className="plain">{course.reviewReason}</dd></>) : null}
        </dl>
        <p className="muted">{t.readOnly}</p>
        {!asking ? (
          <div className="actions">
            {course.status === "IN_REVIEW" ? (
              <>
                <Button className="primary" disabled={busy} onClick={() => setAsking("approve")}>{t.approve}</Button>
                <Button className="danger" disabled={busy} onClick={() => setAsking("send-back")}>{t.sendBack}</Button>
              </>
            ) : null}
            {course.status === "PUBLISHED" ? (
              <Button className="danger" disabled={busy} onClick={() => setAsking("unpublish")}>{t.unpublish}</Button>
            ) : null}
          </div>
        ) : null}
      </Card>

      {asking === "approve" ? (
        <Card title={t.approve}>
          <p>{t.confirmApprove}</p>
          <div className="actions">
            <Button className="primary" disabled={busy} onClick={() => run("approve")}>{t.confirm}</Button>
            <Button onClick={() => setAsking(null)}>{t.cancel}</Button>
          </div>
        </Card>
      ) : null}
      {asking === "send-back" || asking === "unpublish" ? (
        <Card title={asking === "send-back" ? t.sendBackTitle : t.unpublishTitle}>
          <form onSubmit={onReason}>
            <div className="field">
              <label htmlFor={reasonId}>{t.reason}</label>
              <textarea id={reasonId} name="reason" required maxLength={COURSE_TEXT_LIMITS.reason} rows={3} autoFocus />
              <small>{t.reasonHint}</small>
            </div>
            <div className="actions">
              <Button type="submit" className="danger" disabled={busy}>{asking === "send-back" ? t.sendBack : t.unpublish}</Button>
              <Button onClick={() => setAsking(null)}>{t.cancel}</Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card title={t.contentTitle}>
        {course.sections.length === 0 ? <p className="muted">{t.noSections}</p> : null}
        <ol className="sections">
          {course.sections.map((section) => (
            <li key={section.id}>
              <h3>{section.title}</h3>
              {section.lessons.length === 0 ? <p className="muted">{t.noLessons}</p> : null}
              <ol className="lessons">
                {section.lessons.map((lesson) => <LessonItem key={lesson.id} lesson={lesson} />)}
              </ol>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}

function LessonItem({ lesson }: { lesson: LessonView }) {
  const [preview, setPreview] = useState(false);
  return (
    <li>
      <div className="lesson-head">
        <strong className="grow">{lesson.title}</strong>
        {lesson.videoId ? (
          <Button onClick={() => setPreview((p) => !p)}>{preview ? t.hidePreview : t.preview}</Button>
        ) : (
          <span className="badge badge-invited">{t.noVideo}</span>
        )}
      </div>
      {lesson.notes ? <p className="plain">{lesson.notes}</p> : null}
      {preview && lesson.videoId ? <VideoPreview videoId={lesson.videoId} title={lesson.title} /> : null}
    </li>
  );
}
