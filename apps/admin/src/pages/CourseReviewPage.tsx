import { COURSE_TEXT_LIMITS, type CourseDetail, type LessonView } from "@lms/shared";
import { Alert, Badge, Button, Card, Icon, PageHeader } from "@lms/ui";
import { useId, useState, type FormEvent } from "react";
import { CourseStatusBadge, formatDate } from "../components/ui.js";
import { PriceCard } from "../components/PriceCard.js";
import { VideoPreview } from "../components/VideoPreview.js";
import { ApiError } from "../lib/api.js";
import { courseText as t, errorText } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { CourseEnrollments } from "./EnrollmentCards.js";

type Step = "approve" | "send-back" | "unpublish";

// REQ-ADM-021 to 023: read-only view of one course, with approve, send back and
// unpublish. Admins never change the content; the API refuses it anyway.
export function CourseReviewPage({ id }: { id: string }) {
  const { api } = useSession();
  const path = `/admin/courses/${encodeURIComponent(id)}`;
  const { data: course, error, setData, reload } = useLoad(path, () => api.get<CourseDetail>(path));
  const [lessonId, setLessonId] = useState("");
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

  const back = <Link href="/courses"><Icon name="back" size={16} />{t.back}</Link>;
  if (error) return <><div className="back">{back}</div><Alert>{error}</Alert></>;
  if (!course) return null;

  const lessons = course.sections.flatMap((section) => section.lessons);
  const lesson = lessons.find((l) => l.id === lessonId) ?? lessons[0];

  return (
    <>
      <PageHeader
        title={course.title}
        badge={<CourseStatusBadge status={course.status} />}
        back={back}
        help={`${t.byInstructor}: ${course.instructor?.name ?? ""}`}
      />
      <Alert kind="success">{message}</Alert>
      <Alert>{actionError}</Alert>

      <div className="with-aside">
        <div className="stack">
          {lesson ? <LessonPanel key={lesson.id} lesson={lesson} /> : null}
          <Card title={t.detailsTitle}>
            <dl className="details">
              <dt>{t.lessons}</dt><dd>{course.lessonCount}</dd>
              <dt>{t.lastChange}</dt><dd>{formatDate(course.updatedAt)}</dd>
              <dt>{t.summary}</dt><dd className="plain">{course.summary || t.empty}</dd>
              <dt>{t.description}</dt><dd className="plain">{course.description || t.empty}</dd>
              {course.reviewReason ? (<><dt>{t.reviewReason}</dt><dd className="plain">{course.reviewReason}</dd></>) : null}
            </dl>
            <p className="muted">{t.readOnly}</p>
          </Card>
          <CourseEnrollments courseId={course.id} />
        </div>

        <div className="stack aside">
          <Card title={t.decisionTitle}>
            {!asking ? (
              <div className="decision">
                {course.status === "IN_REVIEW" ? (
                  <>
                    <Button className="primary" icon="check" disabled={busy} onClick={() => setAsking("approve")}>{t.approve}</Button>
                    <Button disabled={busy} onClick={() => setAsking("send-back")}>{t.sendBack}</Button>
                  </>
                ) : course.status === "PUBLISHED" ? (
                  <Button className="danger" disabled={busy} onClick={() => setAsking("unpublish")}>{t.unpublish}</Button>
                ) : (
                  <p className="muted">{t.noDecision}</p>
                )}
              </div>
            ) : asking === "approve" ? (
              <>
                <p>{t.confirmApprove}</p>
                <div className="actions">
                  <Button className="primary" disabled={busy} autoFocus onClick={() => run("approve")}>{t.confirm}</Button>
                  <Button onClick={() => setAsking(null)}>{t.cancel}</Button>
                </div>
              </>
            ) : (
              <form onSubmit={onReason}>
                <p>{asking === "send-back" ? t.sendBackTitle : t.unpublishTitle}</p>
                <div className="field">
                  <label htmlFor={reasonId}>{t.reason}</label>
                  <textarea id={reasonId} name="reason" required maxLength={COURSE_TEXT_LIMITS.reason} rows={4} autoFocus />
                  <small>{t.reasonHint}</small>
                </div>
                <div className="actions">
                  <Button type="submit" className={asking === "send-back" ? "primary" : "danger"} disabled={busy}>
                    {asking === "send-back" ? t.sendBack : t.unpublish}
                  </Button>
                  <Button onClick={() => setAsking(null)}>{t.cancel}</Button>
                </div>
              </form>
            )}
          </Card>

          <PriceCard courseId={course.id} />

          <Card title={t.contentTitle}>
            {course.sections.length === 0 ? <p className="muted">{t.noSections}</p> : null}
            <ol className="outline">
              {course.sections.map((section) => (
                <li key={section.id}>
                  <h3>{section.title}</h3>
                  {section.lessons.length === 0 ? <p className="muted">{t.noLessons}</p> : null}
                  <ol>
                    {section.lessons.map((l) => (
                      <li key={l.id}>
                        <button type="button" aria-pressed={l.id === lesson?.id} onClick={() => setLessonId(l.id)}>
                          <Icon name={l.videoId ? "play" : "warn"} size={18} />
                          <span className="grow">{l.title}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}

function LessonPanel({ lesson }: { lesson: LessonView }) {
  return (
    <section className="lesson-panel">
      {lesson.videoId ? <VideoPreview videoId={lesson.videoId} title={lesson.title} /> : <div className="no-video"><Badge tone="warn">{t.noVideo}</Badge></div>}
      <h2>{lesson.title}</h2>
      <p className={lesson.notes ? "plain" : "muted"}>{lesson.notes || t.notesEmpty}</p>
    </section>
  );
}
