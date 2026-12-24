import {
  COURSE_TEXT_LIMITS,
  parseYouTubeVideoId,
  SUBMITTABLE_STATUSES,
  type CourseDetail,
  type LessonView,
  type NotReadyResponse,
  type SectionView,
  type SubmitProblem,
} from "@lms/shared";
import { Alert, Badge, Button, Card, Field, Icon, IconButton, PageHeader, TextArea } from "@lms/ui";
import { useState, type FormEvent, type ReactNode } from "react";
import { Sortable } from "../components/Sortable.js";
import { ConfirmButton, formatDate, PlainText, StatusBadge } from "../components/ui.js";
import { VideoPreview } from "../components/VideoPreview.js";
import { ApiError, type ApiClient } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { SUBMIT_CHECKS, submitProblems } from "../lib/problems.js";
import { Link, navigate } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { CourseFields } from "./CoursesPage.js";

// REQ-INS-010 to 015: one course: details, sections and lessons (with
// drag-and-drop order and YouTube preview), submit for review, delete.
// The API checks every rule again; this page only hides what it refuses.

type Act = (work: (api: ApiClient) => Promise<CourseDetail | void>) => Promise<boolean>;

export function CoursePage({ id }: { id: string }) {
  const { api } = useSession();
  const base = `/instructor/courses/${id}`;
  const { data: course, error, setData, reload } = useLoad(id, () => api.get<CourseDetail>(base));
  const [actionError, setActionError] = useState("");
  const [problems, setProblems] = useState<SubmitProblem[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const act: Act = async (work) => {
    setBusy(true);
    setActionError("");
    setProblems([]);
    setNotice("");
    try {
      const next = await work(api);
      if (next) setData(next);
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.code === "not_ready") {
        setProblems((e.body as NotReadyResponse).problems);
      } else {
        setActionError(errorText(e));
        // The course changed elsewhere (other tab, admin): show the current state.
        if (e instanceof ApiError && (e.code === "invalid_order" || e.code === "course_in_review" || e.code === "invalid_status")) reload();
      }
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (error) return <Alert>{error}</Alert>;
  if (!course) return <p className="muted">{text.common.loading}</p>;

  const locked = course.status === "IN_REVIEW";
  const canSubmit = SUBMITTABLE_STATUSES.includes(course.status);

  return (
    <>
      <PageHeader
        title={course.title}
        badge={<StatusBadge status={course.status} />}
        back={<Link href="/"><Icon name="back" size={16} />{text.course.back}</Link>}
        help={text.courses.changed(formatDate(course.updatedAt))}
        actions={
          canSubmit ? (
            <ConfirmButton
              className="primary"
              label={text.course.submit}
              question={text.course.confirmSubmit}
              disabled={busy}
              onConfirm={() =>
                void act(async (a) => {
                  const next = await a.post<CourseDetail>(`${base}/submit`);
                  setNotice(text.course.submitted);
                  return next;
                })
              }
            />
          ) : locked ? (
            <ConfirmButton
              className=""
              label={text.course.cancelSubmission}
              question={text.course.confirmCancel}
              disabled={busy}
              onConfirm={() => void act((a) => a.post<CourseDetail>(`${base}/cancel-submission`))}
            />
          ) : null
        }
      />

      {course.reviewReason && (course.status === "CHANGES_REQUESTED" || course.status === "UNPUBLISHED") ? (
        <Alert kind="info">
          <strong>{course.status === "CHANGES_REQUESTED" ? text.course.reviewReasonSentBack : text.course.reviewReasonUnpublished}</strong>
          <span className="plain"> {course.reviewReason}</span>
        </Alert>
      ) : null}
      {locked ? <Alert kind="info">{text.course.inReviewNote}</Alert> : null}
      {course.status === "PUBLISHED" ? <Alert kind="info">{text.course.publishedNote}</Alert> : null}
      <Alert>{actionError}</Alert>
      <Alert kind="success">{notice}</Alert>
      {problems.length > 0 ? (
        <Alert>
          {text.course.notReady}
          <ul>
            {problems.map((p) => <li key={p}>{text.course.problems[p]}</li>)}
          </ul>
        </Alert>
      ) : null}

      <div className="with-aside">
        <ContentCard course={course} locked={locked} busy={busy} act={act} base={base} />
        <div className="stack">
          {canSubmit ? <ReadyCard course={course} /> : null}
          <DetailsCard course={course} locked={locked} busy={busy} act={act} base={base} />
          {!locked ? (
            <Card title={text.course.deleteTitle}>
              {course.everPublished ? (
                <p className="muted">{text.course.deleteNotAllowed}</p>
              ) : (
                <ConfirmButton
                  icon="trash"
                  label={text.course.deleteCourse}
                  question={text.course.confirmDeleteCourse}
                  disabled={busy}
                  onConfirm={() =>
                    void act(async (a) => {
                      await a.delete(base);
                      navigate("/", { replace: true });
                    })
                  }
                />
              )}
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

/** What is still missing before the course can be submitted. The API makes the same checks again. */
function ReadyCard({ course }: { course: CourseDetail }) {
  const missing = submitProblems(course);
  return (
    <Card title={text.course.readyTitle}>
      <ul className="checks">
        {SUBMIT_CHECKS.map((check) => {
          const open = missing.includes(check);
          return (
            <li key={check} className={open ? "check-open" : "check-done"}>
              <Icon name={open ? "warn" : "check"} />
              <span>
                {text.course.checks[check]}
                <span className="sr-only"> ({open ? text.course.checkOpen : text.course.checkDone})</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="muted">{missing.length > 0 ? text.course.readyMissing : text.course.readyDone}</p>
    </Card>
  );
}

interface PartProps {
  course: CourseDetail;
  locked: boolean;
  busy: boolean;
  act: Act;
  base: string;
}

const field = (form: FormData, name: string) => String(form.get(name) ?? "");

function DetailsCard({ course, locked, busy, act, base }: PartProps) {
  const [editing, setEditing] = useState(false);

  const onSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void act((a) =>
      a.patch<CourseDetail>(base, { title: field(form, "title"), summary: field(form, "summary"), description: field(form, "description") }),
    ).then((ok) => ok && setEditing(false));
  };

  return (
    <Card
      title={text.course.detailsTitle}
      actions={!locked && !editing ? <IconButton icon="edit" label={text.course.editDetails} onClick={() => setEditing(true)} /> : null}
    >
      {editing ? (
        <form onSubmit={onSave}>
          <CourseFields course={course} />
          <div className="actions">
            <Button type="submit" className="primary" disabled={busy}>{text.common.save}</Button>
            <Button onClick={() => setEditing(false)}>{text.common.cancel}</Button>
          </div>
        </form>
      ) : (
        <>
          <PlainText value={course.summary} empty={text.course.noSummary} />
          <PlainText value={course.description} empty={text.course.noDescription} />
        </>
      )}
    </Card>
  );
}

function ContentCard({ course, locked, busy, act, base }: PartProps) {
  const onAddSection = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const title = field(new FormData(formEl), "title");
    void act((a) => a.post<CourseDetail>(`${base}/sections`, { title })).then((ok) => ok && formEl.reset());
  };

  return (
    <Card title={text.course.contentTitle}>
      {!locked ? <p className="muted">{text.course.dragHelp} {text.course.limits}</p> : null}
      {course.sections.length === 0 ? <p className="muted">{text.course.noSections}</p> : null}
      <Sortable
        className="sections"
        items={course.sections}
        disabled={locked || busy}
        onReorder={(sectionIds) => void act((a) => a.put<CourseDetail>(`${base}/section-order`, { sectionIds }))}
      >
        {(section, controls) => (
          <SectionBlock section={section} sections={course.sections} controls={controls} locked={locked} busy={busy} act={act} base={base} />
        )}
      </Sortable>
      {!locked ? (
        <form className="inline-form" onSubmit={onAddSection}>
          <Field label={text.course.sectionTitle} name="title" required maxLength={COURSE_TEXT_LIMITS.itemTitle.max} />
          <Button type="submit" icon="plus" disabled={busy}>{text.course.addSection}</Button>
        </form>
      ) : null}
    </Card>
  );
}

function SectionBlock({
  section,
  sections,
  controls,
  locked,
  busy,
  act,
  base,
}: {
  section: SectionView;
  sections: SectionView[];
  controls: ReactNode;
  locked: boolean;
  busy: boolean;
  act: Act;
  base: string;
}) {
  const [renaming, setRenaming] = useState(false);
  const [adding, setAdding] = useState(false);
  const sectionPath = `${base}/sections/${section.id}`;

  const onRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = field(new FormData(event.currentTarget), "title");
    void act((a) => a.patch<CourseDetail>(sectionPath, { title })).then((ok) => ok && setRenaming(false));
  };

  return (
    <div className="section">
      <div className="section-head">
        {controls}
        {renaming ? (
          <form className="inline-form grow" onSubmit={onRename}>
            <Field label={text.course.sectionTitle} name="title" required maxLength={COURSE_TEXT_LIMITS.itemTitle.max} defaultValue={section.title} autoFocus />
            <Button type="submit" className="primary" disabled={busy}>{text.common.save}</Button>
            <Button onClick={() => setRenaming(false)}>{text.common.cancel}</Button>
          </form>
        ) : (
          <h3 className="grow">{section.title}</h3>
        )}
        {!locked && !renaming ? (
          <span className="actions">
            <IconButton icon="edit" label={text.course.renameSection} onClick={() => setRenaming(true)} />
            <ConfirmButton
              icon="trash"
              iconOnly
              label={text.course.deleteSection}
              question={text.course.confirmDeleteSection(section.lessons.length)}
              disabled={busy}
              onConfirm={() => void act((a) => a.delete<CourseDetail>(sectionPath))}
            />
          </span>
        ) : null}
      </div>

      {section.lessons.length === 0 ? <p className="muted">{text.course.noLessons}</p> : null}
      <Sortable
        className="lessons"
        items={section.lessons}
        disabled={locked || busy}
        onReorder={(lessonIds) => void act((a) => a.put<CourseDetail>(`${sectionPath}/lesson-order`, { lessonIds }))}
      >
        {(lesson, lessonControls) => (
          <LessonRow lesson={lesson} section={section} sections={sections} controls={lessonControls} locked={locked} busy={busy} act={act} base={base} />
        )}
      </Sortable>

      {!locked ? (
        adding ? (
          <LessonForm
            busy={busy}
            onCancel={() => setAdding(false)}
            onSave={(body) => act((a) => a.post<CourseDetail>(`${sectionPath}/lessons`, body)).then((ok) => ok && setAdding(false))}
          />
        ) : (
          <Button className="quiet" icon="plus" onClick={() => setAdding(true)}>{text.course.addLesson}</Button>
        )
      ) : null}
    </div>
  );
}

function LessonRow({
  lesson,
  section,
  sections,
  controls,
  locked,
  busy,
  act,
  base,
}: {
  lesson: LessonView;
  section: SectionView;
  sections: SectionView[];
  controls: ReactNode;
  locked: boolean;
  busy: boolean;
  act: Act;
  base: string;
}) {
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  const lessonPath = `${base}/lessons/${lesson.id}`;

  if (editing) {
    return (
      <LessonForm
        lesson={lesson}
        sectionId={section.id}
        sections={sections}
        busy={busy}
        onCancel={() => setEditing(false)}
        onSave={(body) => act((a) => a.patch<CourseDetail>(lessonPath, body)).then((ok) => ok && setEditing(false))}
      />
    );
  }

  return (
    <div className="lesson">
      <div className="lesson-head">
        {controls}
        <span className="grow">
          <strong>{lesson.title}</strong>
          {lesson.videoId ? null : <Badge tone="warn">{text.course.noVideo}</Badge>}
        </span>
        <span className="actions">
          {lesson.videoId ? (
            <IconButton icon="play" label={preview ? text.course.hidePreview : text.course.preview} aria-expanded={preview} onClick={() => setPreview((p) => !p)} />
          ) : null}
          {!locked ? (
            <>
              <IconButton icon="edit" label={text.course.editLesson} onClick={() => setEditing(true)} />
              <ConfirmButton
                icon="trash"
                iconOnly
                label={text.course.deleteLesson}
                question={text.course.confirmDeleteLesson}
                disabled={busy}
                onConfirm={() => void act((a) => a.delete<CourseDetail>(lessonPath))}
              />
            </>
          ) : null}
        </span>
      </div>
      {lesson.notes ? <PlainText value={lesson.notes} empty="" /> : null}
      {preview && lesson.videoId ? <VideoPreview videoId={lesson.videoId} title={lesson.title} /> : null}
    </div>
  );
}

type LessonBody = {
  title: string;
  video: string | null;
  notes: string;
  sectionId?: string;
};

function LessonForm({
  lesson,
  sectionId,
  sections,
  busy,
  onSave,
  onCancel,
}: {
  lesson?: LessonView;
  sectionId?: string;
  sections?: SectionView[];
  busy: boolean;
  onSave: (body: LessonBody) => Promise<unknown>;
  onCancel: () => void;
}) {
  const [video, setVideo] = useState(lesson?.videoId ?? "");
  const [videoError, setVideoError] = useState("");
  const videoId = video.trim() ? parseYouTubeVideoId(video) : null;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (video.trim() && !videoId) return setVideoError(text.course.videoInvalid);
    setVideoError("");
    const form = new FormData(event.currentTarget);
    const body: LessonBody = { title: field(form, "title"), video: videoId, notes: field(form, "notes") };
    const target = field(form, "sectionId");
    if (lesson && target && target !== sectionId) body.sectionId = target;
    void onSave(body);
  };

  return (
    <form className="lesson-form" onSubmit={onSubmit}>
      <h4>{lesson ? text.course.editLesson : text.course.addLesson}</h4>
      <Field label={text.course.lessonTitle} name="title" required maxLength={COURSE_TEXT_LIMITS.itemTitle.max} defaultValue={lesson?.title} autoFocus />
      <Field
        label={text.course.video}
        name="video"
        value={video}
        onChange={(e) => setVideo(e.target.value)}
        maxLength={300}
        hint={text.course.videoHint}
        aria-invalid={videoError ? true : undefined}
      />
      <Alert>{videoError}</Alert>
      {videoId ? <VideoPreview videoId={videoId} title={lesson?.title ?? ""} /> : null}
      <TextArea label={text.course.notes} name="notes" maxLength={COURSE_TEXT_LIMITS.notes} defaultValue={lesson?.notes} hint={text.course.notesHint} rows={3} />
      {lesson && sections && sections.length > 1 ? (
        <div className="field">
          <label htmlFor={`move-${lesson.id}`}>{text.course.moveTo}</label>
          <select id={`move-${lesson.id}`} name="sectionId" defaultValue={sectionId}>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </div>
      ) : null}
      <div className="actions">
        <Button type="submit" className="primary" disabled={busy}>{text.common.save}</Button>
        <Button onClick={onCancel}>{text.common.cancel}</Button>
      </div>
    </form>
  );
}
