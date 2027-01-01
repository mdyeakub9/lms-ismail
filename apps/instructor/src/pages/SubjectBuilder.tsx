import { COURSE_TEXT_LIMITS, parseYouTubeVideoId, type LessonView, type SectionView, type SubjectDetail } from "@lms/shared";
import { Alert, Badge, Button, Field, FormModal, Icon, IconButton, Modal, Sortable, TextArea, useToast, type MoveControls } from "@lms/ui";
import { useState, type ReactNode } from "react";
import { ConfirmButton, PlainText } from "../components/ui.js";
import { VideoPreview } from "../components/VideoPreview.js";
import { ApiError, type ApiClient } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

// REQ-INS-011, 012, 015, 090, 091: the sections and lessons of one own subject,
// with drag-and-drop order and YouTube preview. The API checks every rule again.

type Work = (api: ApiClient) => Promise<SubjectDetail>;
interface Actions {
  /** Changes the subject and says so in a toast. A form in a modal shows the error itself. */
  save: (work: Work, done: string) => Promise<void>;
  /** The same for an action without a form: an error is a toast too. */
  act: (work: Work, done?: string) => void;
}

/** Another instructor or an admin was faster: the page has to show what it is now (REQ-INS-091). */
const OUTDATED = ["changed_meanwhile", "invalid_order", "not_found"];

const SORT_LABELS = { drag: text.course.dragHandle, up: text.course.moveUp, down: text.course.moveDown };

/** `onChange` tells the page that its numbers, or the own subjects, may be different now. */
export function SubjectBuilder({ courseId, subjectId, onChange }: { courseId: string; subjectId: string; onChange: () => void }) {
  const { api } = useSession();
  const toast = useToast();
  const base = `/instructor/courses/${courseId}/subjects/${subjectId}`;
  const { data: subject, error, setData, reload } = useLoad(base, () => api.get<SubjectDetail>(base));
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);

  const change = async (work: Work, done?: string) => {
    setBusy(true);
    try {
      setData(await work(api));
      if (done) toast.success(done);
      onChange();
    } catch (e) {
      if (e instanceof ApiError && OUTDATED.includes(e.code)) {
        reload();
        onChange();
      }
      throw e;
    } finally {
      setBusy(false);
    }
  };
  const actions: Actions = {
    save: change,
    act: (work, done) => {
      toast.clear();
      change(work, done).catch((e: unknown) => toast.error(errorText(e)));
    },
  };

  if (error) return <Alert>{error}</Alert>;
  if (!subject) return <p className="muted">{text.common.loading}</p>;

  const withoutVideo = subject.sections.flatMap((s) => s.lessons).filter((l) => !l.videoId);
  const onAdd = async (form: FormData) => {
    await actions.save((a) => a.post<SubjectDetail>(`${base}/sections`, { title: field(form, "title") }), text.course.added);
    setAdding(false);
  };

  return (
    <div className="builder">
      <div className="builder-head">
        <p className="muted">{subject.sections.length === 0 ? text.course.noSections : `${text.course.dragHelp} ${text.course.limits}`}</p>
        <Button icon="plus" onClick={() => setAdding(true)}>{text.course.addSection}</Button>
      </div>
      {withoutVideo.length > 0 ? (
        <Alert kind="info"><strong>{text.course.withoutVideo}</strong> {withoutVideo.map((l) => l.title).join(", ")}</Alert>
      ) : null}
      <Sortable
        className="sections"
        items={subject.sections}
        labels={SORT_LABELS}
        disabled={busy}
        onReorder={(ids) => actions.act((a) => a.put<SubjectDetail>(`${base}/section-order`, { ids, seenIds: subject.sections.map((s) => s.id) }))}
      >
        {(section, controls) => (
          <SectionBlock section={section} sections={subject.sections} controls={controls} busy={busy} actions={actions} base={base} />
        )}
      </Sortable>
      {adding ? <SectionModal title={text.course.addSection} onSubmit={onAdd} onClose={() => setAdding(false)} /> : null}
    </div>
  );
}

const field = (form: FormData, name: string) => String(form.get(name) ?? "");

/** A form in a modal with this portal's fixed texts. */
function SaveModal(props: { title: string; size?: "wide"; onSubmit: (form: FormData) => Promise<void> | string; onClose: () => void; children: ReactNode }) {
  return <FormModal closeLabel={text.common.close} cancelLabel={text.common.cancel} submitLabel={text.common.save} errorText={errorText} {...props} />;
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
  busy,
  actions,
  base,
}: {
  section: SectionView;
  sections: SectionView[];
  controls: MoveControls | null;
  busy: boolean;
  actions: Actions;
  base: string;
}) {
  const [renaming, setRenaming] = useState(false);
  const [adding, setAdding] = useState(false);
  const sectionPath = `${base}/sections/${section.id}`;

  const onRename = async (form: FormData) => {
    await actions.save((a) => a.patch<SubjectDetail>(sectionPath, { title: field(form, "title") }), text.course.saved);
    setRenaming(false);
  };
  const onAddLesson = async (body: LessonBody) => {
    await actions.save((a) => a.post<SubjectDetail>(`${sectionPath}/lessons`, body), text.course.added);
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
        <span className="actions">
            {controls?.buttons}
            <IconButton icon="edit" label={text.course.renameSection} onClick={() => setRenaming(true)} />
            <ConfirmButton
              icon="trash"
              iconOnly
              label={text.course.deleteSection}
              question={text.course.confirmDeleteSection(section.lessons.length)}
              disabled={busy}
              onConfirm={() => actions.act((a) => a.delete<SubjectDetail>(sectionPath), text.course.deleted)}
            />
        </span>
      </div>

      {section.lessons.length === 0 ? <p className="muted">{text.course.noLessons}</p> : null}
      <Sortable
        className="lessons"
        items={section.lessons}
        labels={SORT_LABELS}
        disabled={busy}
        onReorder={(ids) => actions.act((a) => a.put<SubjectDetail>(`${sectionPath}/lesson-order`, { ids, seenIds: section.lessons.map((l) => l.id) }))}
      >
        {(lesson, lessonControls) => (
          <LessonRow lesson={lesson} section={section} sections={sections} controls={lessonControls} busy={busy} actions={actions} base={base} />
        )}
      </Sortable>

      <div className="section-foot"><Button className="quiet" icon="plus" onClick={() => setAdding(true)}>{text.course.addLesson}</Button></div>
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
  busy,
  actions,
  base,
}: {
  lesson: LessonView;
  section: SectionView;
  sections: SectionView[];
  controls: MoveControls | null;
  busy: boolean;
  actions: Actions;
  base: string;
}) {
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  const lessonPath = `${base}/lessons/${lesson.id}`;

  const onSave = async (body: LessonBody) => {
    await actions.save((a) => a.patch<SubjectDetail>(lessonPath, body), text.course.saved);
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
          {lesson.notes ? <div className="lesson-notes"><PlainText value={lesson.notes} empty="" /></div> : null}
        </div>
        <span className="actions">
              {controls?.buttons}
              <IconButton icon="edit" label={text.course.editLesson} onClick={() => setEditing(true)} />
              <ConfirmButton
                icon="trash"
                iconOnly
                label={text.course.deleteLesson}
                question={text.course.confirmDeleteLesson}
                disabled={busy}
                onConfirm={() => actions.act((a) => a.delete<SubjectDetail>(lessonPath), text.course.deleted)}
              />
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
