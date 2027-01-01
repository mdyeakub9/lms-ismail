import { COURSE_TEXT_LIMITS, type AdminCourse, type SubjectSummary } from "@lms/shared";
import { Alert, Avatar, Button, Card, ConfirmButton, Field, FormModal, Icon, IconButton, PageHeader, Sortable, SubjectMark, TextArea, useToast, type MoveControls } from "@lms/ui";
import { useState, type ReactNode } from "react";
import { CourseFields } from "../components/CourseFields.js";
import { CoverCard } from "../components/CoverCard.js";
import { PriceCard } from "../components/PriceCard.js";
import { CourseStatusBadge, formatDate } from "../components/ui.js";
import { ApiError, type ApiClient } from "../lib/api.js";
import { courseText as t, errorText, text } from "../lib/messages.js";
import { publishProblems } from "../lib/problems.js";
import { Link, navigate } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { CourseEnrollments } from "./EnrollmentCards.js";
import { InviteInstructor } from "./InviteInstructor.js";

// REQ-ADM-021, 070, 090 to 092: one course with its subjects and their instructors.
// The API checks every rule again; this page only hides what it refuses.

type Work = (api: ApiClient) => Promise<AdminCourse | void>;
/** Changes the course and says so in a toast. A form in a modal shows an error itself. */
type Save = (work: Work, done?: string) => Promise<void>;
type Open = { form: "details" | "unpublish" | "subject" | "invite"; subjectId?: string } | null;

/** Somebody else was faster: the page has to show what it is now. */
const OUTDATED = ["changed_meanwhile", "invalid_order", "invalid_status", "not_ready", "not_found"];

const field = (form: FormData, name: string) => String(form.get(name) ?? "");

export function CoursePage({ id }: { id: string }) {
  const { api } = useSession();
  const toast = useToast();
  const path = `/admin/courses/${id}`;
  const { data: course, error, setData, reload } = useLoad(path, () => api.get<AdminCourse>(path));
  const [open, setOpen] = useState<Open>(null);
  const [busy, setBusy] = useState(false);
  const close = () => setOpen(null);

  const save: Save = async (work, done) => {
    setBusy(true);
    try {
      const next = await work(api);
      if (next) setData(next);
      if (done) toast.success(done);
    } catch (e) {
      if (e instanceof ApiError && OUTDATED.includes(e.code)) reload();
      throw e;
    } finally {
      setBusy(false);
    }
  };
  /** The same for an action without a form: an error is a toast too. */
  const act = (work: Work, done?: string) => {
    toast.clear();
    save(work, done).catch((e: unknown) => toast.error(errorText(e)));
  };

  const back = <Link href="/courses"><Icon name="back" size={16} />{t.back}</Link>;
  if (error) return <><div className="back">{back}</div><Alert>{error}</Alert></>;
  if (!course) return null;
  const renamed = course.subjects.find((s) => s.id === open?.subjectId);

  return (
    <>
      <PageHeader
        title={course.title}
        badge={<CourseStatusBadge status={course.status} />}
        back={back}
        help={course.summary}
        actions={
          course.status === "PUBLISHED" ? (
            <Button className="danger" disabled={busy} onClick={() => setOpen({ form: "unpublish" })}>{t.unpublish}</Button>
          ) : (
            <ConfirmButton
              className="primary"
              label={t.publish}
              question={t.confirmPublish}
              cancelLabel={t.cancel}
              disabled={busy}
              onConfirm={() => act((a) => a.post<AdminCourse>(`${path}/publish`), t.published)}
            />
          )
        }
      />
      {course.unpublishReason ? (
        <Alert kind="info"><strong>{t.unpublishedNote}</strong> <span className="plain">{course.unpublishReason}</span></Alert>
      ) : null}

      <div className="with-aside">
        <div className="stack">
          <Card
            flush
            title={t.subjectsTitle}
            actions={
              <span className="actions">
                {course.subjects.length > 0 ? <Button icon="users" onClick={() => setOpen({ form: "invite" })}>{t.invite}</Button> : null}
                <Button icon="plus" onClick={() => setOpen({ form: "subject" })}>{t.addSubject}</Button>
              </span>
            }
          >
            <p className="muted">{course.subjects.length === 0 ? t.subjectsNone : t.subjectsHelp}</p>
            <Sortable
              className="subjects"
              items={course.subjects}
              labels={{ drag: t.drag, up: t.moveUp, down: t.moveDown }}
              disabled={busy}
              onReorder={(ids) => act((a) => a.put<AdminCourse>(`${path}/subject-order`, { ids, seenIds: course.subjects.map((s) => s.id) }))}
            >
              {(subject, controls) => (
                <SubjectRow
                  subject={subject}
                  href={`/courses/${id}/subjects/${subject.id}`}
                  controls={controls}
                  busy={busy}
                  onRename={() => setOpen({ form: "subject", subjectId: subject.id })}
                  onInvite={() => setOpen({ form: "invite", subjectId: subject.id })}
                  onDelete={() => act((a) => a.delete<AdminCourse>(`${path}/subjects/${subject.id}`), t.subjectDeleted)}
                  onRemove={(person) =>
                    act((a) => a.delete<AdminCourse>(`${path}/subjects/${subject.id}/instructors/${person.id}`), t.instructorRemoved(person.name, subject.name))
                  }
                />
              )}
            </Sortable>
          </Card>
          <CourseEnrollments courseId={course.id} />
        </div>

        <div className="stack">
          {course.status === "PUBLISHED" ? null : <ReadyCard subjects={course.subjects} />}
          <CoverCard course={course} onChange={setData} />
          <PriceCard courseId={course.id} />
          <Card title={t.detailsTitle} actions={<IconButton icon="edit" label={t.edit} onClick={() => setOpen({ form: "details" })} />}>
            <p className={course.description ? "plain" : "muted"}>{course.description || t.empty}</p>
            <p className="muted">{t.lastChange}: {formatDate(course.updatedAt)}</p>
            {course.everPublished ? null : (
              <ConfirmButton
                icon="trash"
                label={t.remove}
                question={t.confirmRemove}
                cancelLabel={t.cancel}
                disabled={busy}
                onConfirm={() =>
                  act(async (a) => {
                    await a.delete(path);
                    navigate("/courses", { replace: true });
                  }, t.removed)
                }
              />
            )}
          </Card>
        </div>
      </div>

      {open?.form === "details" ? (
        <CourseModal
          wide
          title={t.edit}
          onClose={close}
          onSubmit={(form) =>
            save(
              (a) => a.patch<AdminCourse>(path, { title: field(form, "title"), summary: field(form, "summary"), description: field(form, "description") }),
              t.saved,
            ).then(close)
          }
        >
          <CourseFields course={course} />
        </CourseModal>
      ) : null}
      {open?.form === "subject" ? (
        <CourseModal
          title={renamed ? t.renameSubject : t.addSubject}
          onClose={close}
          onSubmit={(form) =>
            save(
              (a) =>
                renamed
                  ? a.patch<AdminCourse>(`${path}/subjects/${renamed.id}`, { name: field(form, "name") })
                  : a.post<AdminCourse>(`${path}/subjects`, { name: field(form, "name") }),
              renamed ? t.saved : t.subjectAdded,
            ).then(close)
          }
        >
          <Field label={t.subjectName} name="name" required maxLength={COURSE_TEXT_LIMITS.subjectName.max} defaultValue={renamed?.name} autoComplete="off" />
        </CourseModal>
      ) : null}
      {open?.form === "unpublish" ? (
        <CourseModal
          title={t.unpublishTitle}
          submitLabel={t.unpublish}
          submitClassName="danger"
          onClose={close}
          onSubmit={(form) => save((a) => a.post<AdminCourse>(`${path}/unpublish`, { reason: field(form, "reason") }), t.unpublished).then(close)}
        >
          <p>{t.unpublishHelp}</p>
          <TextArea label={t.reason} hint={t.reasonHint} name="reason" required maxLength={COURSE_TEXT_LIMITS.reason} rows={4} />
        </CourseModal>
      ) : null}
      {open?.form === "invite" ? (
        <InviteInstructor
          courseId={id}
          subjects={course.subjects}
          chosen={open.subjectId}
          onClose={close}
          onDone={(next, name) => {
            setData(next);
            toast.success(t.invited(name));
            close();
          }}
        />
      ) : null}
    </>
  );
}

/** A form in a modal with the fixed texts of this page. */
function CourseModal({
  wide,
  ...props
}: {
  title: string;
  wide?: boolean;
  submitLabel?: string;
  submitClassName?: string;
  onSubmit: (form: FormData) => Promise<void>;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <FormModal closeLabel={text.common.close} cancelLabel={t.cancel} submitLabel={t.save} errorText={errorText} {...(wide ? { size: "wide" } : {})} {...props} />
  );
}

/** What is still missing before the course can be published (REQ-ADM-091). The API makes the same checks. */
function ReadyCard({ subjects }: { subjects: SubjectSummary[] }) {
  const problems = publishProblems(subjects);
  return (
    <Card title={t.readyTitle}>
      {problems.length === 0 ? <p className="mark mark-on"><Icon name="check" />{t.ready}</p> : null}
      {problems.map((problem) => <p key={problem}>{t.missing[problem]}</p>)}
      {problems.includes("lesson_without_video") ? (
        <ul>
          {subjects.filter((s) => s.lessonsWithoutVideo > 0).map((s) => <li key={s.id}>{t.missingIn(s.name, s.lessonsWithoutVideo)}</li>)}
        </ul>
      ) : null}
    </Card>
  );
}

function SubjectRow({
  subject,
  href,
  controls,
  busy,
  onRename,
  onInvite,
  onDelete,
  onRemove,
}: {
  subject: SubjectSummary;
  href: string;
  controls: MoveControls | null;
  busy: boolean;
  onRename: () => void;
  onInvite: () => void;
  onDelete: () => void;
  onRemove: (person: { id: string; name: string }) => void;
}) {
  return (
    <div className="subject-row">
      {controls?.handle}
      <SubjectMark name={subject.name} />
      <div className="grow">
        <Link className="row-link" href={href}>{subject.name}</Link>
        <small>{t.counts(subject.sectionCount, subject.lessonCount)}</small>
        <ul className="people">
          {subject.instructors.map((person) => (
            <li key={person.id} className="chip">
              <Avatar name={person.name} />
              {person.name}
              <ConfirmButton
                icon="close"
                iconOnly
                label={t.removeInstructor(person.name)}
                question={t.confirmRemoveInstructor(person.name, subject.name)}
                cancelLabel={t.cancel}
                disabled={busy}
                onConfirm={() => onRemove(person)}
              />
            </li>
          ))}
          <li><Button className="quiet" icon="plus" onClick={onInvite}>{t.invite}</Button></li>
        </ul>
      </div>
      <span className="actions">
        {controls?.buttons}
        <IconButton icon="edit" label={t.renameSubject} onClick={onRename} />
        <ConfirmButton
          icon="trash"
          iconOnly
          label={t.deleteSubject}
          question={t.confirmDeleteSubject(subject.name, subject.lessonCount)}
          cancelLabel={t.cancel}
          disabled={busy}
          onConfirm={onDelete}
        />
      </span>
    </div>
  );
}
