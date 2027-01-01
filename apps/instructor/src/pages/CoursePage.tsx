import {
  COURSE_TEXT_LIMITS,
  parseYouTubeVideoId,
  SUBMITTABLE_STATUSES,
  type CourseDetail,
  type LessonView,
  type NotReadyResponse,
  type SectionView,
} from "@lms/shared";
import { Alert, Badge, Button, Card, CoverPhoto, Field, FormModal, Icon, IconButton, Modal, PhotoCredits, TextArea, useToast } from "@lms/ui";
import { useState, type ReactNode } from "react";
import { Sortable, type MoveControls } from "../components/Sortable.js";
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

type Work = (api: ApiClient) => Promise<CourseDetail | void>;
interface Actions {
  /** Changes the course and says so in a toast. A form in a modal shows the error itself. */
  save: (work: Work, done: string) => Promise<void>;
  /** The same for an action without a form: an error is a toast too. */
  act: (work: Work, done?: string) => void;
}

export function CoursePage({ id }: { id: string }) {
  const { api } = useSession();
  const toast = useToast();
  const base = `/instructor/courses/${id}`;
  const { data: course, error, setData, reload } = useLoad(id, () => api.get<CourseDetail>(base));
  const [busy, setBusy] = useState(false);

  const change = async (work: Work, done?: string) => {
    setBusy(true);
    try {
      const next = await work(api);
      if (next) setData(next);
      if (done) toast.success(done);
    } catch (e) {
      // The course changed elsewhere (other tab, admin): show the current state.
      if (e instanceof ApiError && (e.code === "invalid_order" || e.code === "course_in_review" || e.code === "invalid_status")) reload();
      throw e;
    } finally {
      setBusy(false);
    }
  };
  const actions: Actions = {
    save: change,
    act: (work, done) => {
      toast.clear();
      change(work, done).catch((e: unknown) => toast.error(actionError(e)));
    },
  };
  const { act } = actions;

  if (error) return <Alert>{error}</Alert>;
  if (!course) return <p className="muted">{text.common.loading}</p>;

  const locked = course.status === "IN_REVIEW";
  const canSubmit = SUBMITTABLE_STATUSES.includes(course.status);

  return (
    <>
      <header className="course-hero">
        <Link className="hero-back" href="/"><Icon name="back" size={18} />{text.course.back}</Link>
        <CoverPhoto seed={course.id} url={course.coverUrl} />
        <div className="hero-text">
          <StatusBadge status={course.status} />
          <h1>{course.title}</h1>
          <ul className="hero-facts">
            <li><Icon name="steps" />{text.course.sections(course.sections.length)}</li>
            <li><Icon name="video" />{text.common.lessons(course.sections.reduce((sum, s) => sum + s.lessons.length, 0))}</li>
            <li>{text.courses.changed(formatDate(course.updatedAt))}</li>
          </ul>
        </div>
        <div className="hero-actions">
          {canSubmit ? (
            <ConfirmButton
              className="primary"
              label={text.course.submit}
              question={text.course.confirmSubmit}
              disabled={busy}
              onConfirm={() => act((a) => a.post<CourseDetail>(`${base}/submit`), text.course.submitted)}
            />
          ) : locked ? (
            <ConfirmButton
              className=""
              label={text.course.cancelSubmission}
              question={text.course.confirmCancel}
              disabled={busy}
              onConfirm={() => act((a) => a.post<CourseDetail>(`${base}/cancel-submission`), text.course.submissionCancelled)}
            />
          ) : null}
        </div>
      </header>

      {course.reviewReason && (course.status === "CHANGES_REQUESTED" || course.status === "UNPUBLISHED") ? (
        <Alert kind="info">
          <strong>{course.status === "CHANGES_REQUESTED" ? text.course.reviewReasonSentBack : text.course.reviewReasonUnpublished}</strong>
          <span className="plain"> {course.reviewReason}</span>
        </Alert>
      ) : null}
      {locked ? <Alert kind="info">{text.course.inReviewNote}</Alert> : null}
      {course.status === "PUBLISHED" ? <Alert kind="info">{text.course.publishedNote}</Alert> : null}

      <div className="with-aside">
        <ContentCard course={course} locked={locked} busy={busy} actions={actions} base={base} />
        <div className="stack">
          {canSubmit ? <ReadyCard course={course} /> : null}
          <DetailsCard course={course} locked={locked} busy={busy} actions={actions} base={base} />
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
                    act(async (a) => {
                      await a.delete(base);
                      navigate("/", { replace: true });
                    }, text.course.deleted)
                  }
                />
              )}
            </Card>
          ) : null}
          <PhotoCredits label={text.common.photos} seeds={course.coverUrl ? [] : [course.id]} />
        </div>
      </div>
    </>
  );
}

/** A refused submission says what is missing; the "before you submit" card shows the same points. */
function actionError(error: unknown): string {
  if (!(error instanceof ApiError && error.code === "not_ready")) return errorText(error);
  const { problems } = error.body as NotReadyResponse;
  return [text.course.notReady, ...problems.map((problem) => text.course.problems[problem])].join(" ");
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
  actions: Actions;
  base: string;
}

const field = (form: FormData, name: string) => String(form.get(name) ?? "");

/** A form in a modal with this portal's fixed texts. */
function SaveModal(props: { title: string; size?: "wide"; onSubmit: (form: FormData) => Promise<void> | string; onClose: () => void; children: ReactNode }) {
  return <FormModal closeLabel={text.common.close} cancelLabel={text.common.cancel} submitLabel={text.common.save} errorText={errorText} {...props} />;
}

function DetailsCard({ course, locked, actions: { save }, base }: PartProps) {
  const [editing, setEditing] = useState(false);

  const onSave = async (form: FormData) => {
    await save(
      (a) => a.patch<CourseDetail>(base, { title: field(form, "title"), summary: field(form, "summary"), description: field(form, "description") }),
      text.course.saved,
    );
    setEditing(false);
  };

  return (
    <Card
      title={text.course.detailsTitle}
      actions={!locked ? <IconButton icon="edit" label={text.course.editDetails} onClick={() => setEditing(true)} /> : null}
    >
      <PlainText value={course.summary} empty={text.course.noSummary} />
      <PlainText value={course.description} empty={text.course.noDescription} />
      {editing ? (
        <SaveModal size="wide" title={text.course.editDetails} onSubmit={onSave} onClose={() => setEditing(false)}>
          <CourseFields course={course} />
        </SaveModal>
      ) : null}
    </Card>
  );
}

function ContentCard({ course, locked, busy, actions, base }: PartProps) {
  const [adding, setAdding] = useState(false);

  const onAdd = async (form: FormData) => {
    await actions.save((a) => a.post<CourseDetail>(`${base}/sections`, { title: field(form, "title") }), text.course.added);
    setAdding(false);
  };

  return (
    <Card
      flush
      title={text.course.contentTitle}
      actions={!locked ? <Button icon="plus" onClick={() => setAdding(true)}>{text.course.addSection}</Button> : null}
    >
      {!locked ? <p className="muted">{text.course.dragHelp} {text.course.limits}</p> : null}
      {course.sections.length === 0 ? <p className="muted">{text.course.noSections}</p> : null}
      <Sortable
        className="sections"
        items={course.sections}
        disabled={locked || busy}
        onReorder={(sectionIds) => actions.act((a) => a.put<CourseDetail>(`${base}/section-order`, { sectionIds }))}
      >
        {(section, controls) => (
          <SectionBlock section={section} sections={course.sections} controls={controls} locked={locked} busy={busy} actions={actions} base={base} />
        )}
      </Sortable>
      {adding ? <SectionModal title={text.course.addSection} onSubmit={onAdd} onClose={() => setAdding(false)} /> : null}
    </Card>
  );
}

function SectionModal({ value, ...modal }: { title: string; value?: string; onSubmit: (form: FormData) => Promise<void>; onClose: () => void }) {
  return (
    <SaveModal {...modal}>
      <Field label={text.course.sectionTitle} name="title" required maxLength={COURSE_TEXT_LIMITS.itemTitle.max} defaultValue={value} />
    </SaveModal>
  );
}

function SectionBlock({
  section,
  sections,
  controls,
  locked,
  busy,
  actions,
  base,
}: {
  section: SectionView;
  sections: SectionView[];
  controls: MoveControls | null;
  locked: boolean;
  busy: boolean;
  actions: Actions;
  base: string;
}) {
  const [renaming, setRenaming] = useState(false);
  const [adding, setAdding] = useState(false);
  const sectionPath = `${base}/sections/${section.id}`;

  const onRename = async (form: FormData) => {
    await actions.save((a) => a.patch<CourseDetail>(sectionPath, { title: field(form, "title") }), text.course.saved);
    setRenaming(false);
  };
  const onAddLesson = async (body: LessonBody) => {
    await actions.save((a) => a.post<CourseDetail>(`${sectionPath}/lessons`, body), text.course.added);
    setAdding(false);
  };

  return (
    <div className="section">
      <div className="section-head">
        {controls?.handle}
        <div className="grow">
          <small>{text.course.sectionNumber(sections.indexOf(section) + 1)} · {text.common.lessons(section.lessons.length)}</small>
          <h3>{section.title}</h3>
        </div>
        {!locked ? (
          <span className="actions">
            {controls?.buttons}
            <IconButton icon="edit" label={text.course.renameSection} onClick={() => setRenaming(true)} />
            <ConfirmButton
              icon="trash"
              iconOnly
              label={text.course.deleteSection}
              question={text.course.confirmDeleteSection(section.lessons.length)}
              disabled={busy}
              onConfirm={() => actions.act((a) => a.delete<CourseDetail>(sectionPath), text.course.deleted)}
            />
          </span>
        ) : null}
      </div>

      {section.lessons.length === 0 ? <p className="muted">{text.course.noLessons}</p> : null}
      <Sortable
        className="lessons"
        items={section.lessons}
        disabled={locked || busy}
        onReorder={(lessonIds) => actions.act((a) => a.put<CourseDetail>(`${sectionPath}/lesson-order`, { lessonIds }))}
      >
        {(lesson, lessonControls) => (
          <LessonRow lesson={lesson} section={section} sections={sections} controls={lessonControls} locked={locked} busy={busy} actions={actions} base={base} />
        )}
      </Sortable>

      {!locked ? <div className="section-foot"><Button className="quiet" icon="plus" onClick={() => setAdding(true)}>{text.course.addLesson}</Button></div> : null}
      {adding ? <LessonForm onSave={onAddLesson} onClose={() => setAdding(false)} /> : null}
      {renaming ? <SectionModal title={text.course.renameSection} value={section.title} onSubmit={onRename} onClose={() => setRenaming(false)} /> : null}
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
  actions,
  base,
}: {
  lesson: LessonView;
  section: SectionView;
  sections: SectionView[];
  controls: MoveControls | null;
  locked: boolean;
  busy: boolean;
  actions: Actions;
  base: string;
}) {
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  const lessonPath = `${base}/lessons/${lesson.id}`;

  const onSave = async (body: LessonBody) => {
    await actions.save((a) => a.patch<CourseDetail>(lessonPath, body), text.course.saved);
    setEditing(false);
  };

  return (
    <div className="lesson">
      <div className="lesson-head">
        {controls?.handle}
        {lesson.videoId ? (
          <span className="lesson-tile"><IconButton icon="play" label={text.course.preview} onClick={() => setPreview(true)} /></span>
        ) : (
          <span className="lesson-tile lesson-tile-empty"><Icon name="video" /></span>
        )}
        <div className="grow">
          <strong>{lesson.title}</strong>
          {lesson.videoId ? null : <Badge tone="warn">{text.course.noVideo}</Badge>}
          {lesson.notes ? <div className={locked ? undefined : "lesson-notes"}><PlainText value={lesson.notes} empty="" /></div> : null}
        </div>
        <span className="actions">
          {!locked ? (
            <>
              {controls?.buttons}
              <IconButton icon="edit" label={text.course.editLesson} onClick={() => setEditing(true)} />
              <ConfirmButton
                icon="trash"
                iconOnly
                label={text.course.deleteLesson}
                question={text.course.confirmDeleteLesson}
                disabled={busy}
                onConfirm={() => actions.act((a) => a.delete<CourseDetail>(lessonPath), text.course.deleted)}
              />
            </>
          ) : null}
        </span>
      </div>
      {preview && lesson.videoId ? (
        <Modal size="wide" title={lesson.title} closeLabel={text.common.close} onClose={() => setPreview(false)}>
          <VideoPreview videoId={lesson.videoId} title={lesson.title} />
        </Modal>
      ) : null}
      {editing ? <LessonForm lesson={lesson} sectionId={section.id} sections={sections} onSave={onSave} onClose={() => setEditing(false)} /> : null}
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
  onSave,
  onClose,
}: {
  lesson?: LessonView;
  sectionId?: string;
  sections?: SectionView[];
  onSave: (body: LessonBody) => Promise<void>;
  onClose: () => void;
}) {
  const [video, setVideo] = useState(lesson?.videoId ?? "");
  const videoId = video.trim() ? parseYouTubeVideoId(video) : null;

  const onSubmit = (form: FormData) => {
    if (video.trim() && !videoId) return text.course.videoInvalid;
    const body: LessonBody = { title: field(form, "title"), video: videoId, notes: field(form, "notes") };
    const target = field(form, "sectionId");
    if (lesson && target && target !== sectionId) body.sectionId = target;
    return onSave(body);
  };

  return (
    <SaveModal size="wide" title={lesson ? text.course.editLesson : text.course.addLesson} onSubmit={onSubmit} onClose={onClose}>
      <Field label={text.course.lessonTitle} name="title" required maxLength={COURSE_TEXT_LIMITS.itemTitle.max} defaultValue={lesson?.title} />
      <Field
        label={text.course.video}
        name="video"
        value={video}
        onChange={(e) => setVideo(e.target.value)}
        maxLength={300}
        hint={text.course.videoHint}
        aria-invalid={video.trim() && !videoId ? true : undefined}
      />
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
    </SaveModal>
  );
}
