import type { InstructorCourse, SubjectSummary } from "@lms/shared";
import { Alert, Card, CoverPhoto, Icon, PhotoCredits, SubjectMark } from "@lms/ui";
import { formatDate, PlainText, StatusBadge } from "../components/ui.js";
import { text } from "../lib/messages.js";
import { Link, navigate, useLocation } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { SubjectBuilder } from "./SubjectBuilder.js";

const t = text.course;

// REQ-INS-011, 015, 090: one course with its details (read only), the own
// subjects, of which one is open at a time, and the other subjects by name.
export function CoursePage({ id }: { id: string }) {
  const { api } = useSession();
  const { query } = useLocation();
  const { data: course, error, reload } = useLoad(id, () => api.get<InstructorCourse>(`/instructor/courses/${id}`));

  if (error) return <><p><Link href="/">{t.back}</Link></p><Alert>{error}</Alert></>;
  if (!course) return <p className="muted">{text.common.loading}</p>;

  // With only one subject there is nothing to choose: it is open from the start.
  const open = query.get("subject") ?? (course.subjects.length === 1 ? course.subjects[0]?.id : undefined);
  const toggle = (subjectId: string) => navigate(`/courses/${id}?subject=${open === subjectId ? "" : subjectId}`, { replace: true });
  const sections = course.subjects.reduce((n, s) => n + s.sectionCount, 0);
  const lessons = course.subjects.reduce((n, s) => n + s.lessonCount, 0);

  return (
    <>
      <header className="course-hero">
        <Link className="hero-back" href="/"><Icon name="back" size={18} />{t.back}</Link>
        <CoverPhoto seed={course.id} url={course.coverUrl} />
        <div className="hero-text">
          <StatusBadge status={course.status} />
          <h1>{course.title}</h1>
          <ul className="hero-facts">
            <li><Icon name="steps" />{t.sections(sections)}</li>
            <li><Icon name="video" />{text.common.lessons(lessons)}</li>
            <li>{text.courses.changed(formatDate(course.updatedAt))}</li>
          </ul>
        </div>
      </header>

      {course.status === "PUBLISHED" ? <Alert kind="info">{t.publishedNote}</Alert> : null}

      <div className="with-aside">
        <div className="stack">
          <h2>{t.subjectsTitle}</h2>
          {course.subjects.map((subject) => (
            <SubjectCard key={subject.id} courseId={id} subject={subject} open={open === subject.id} onToggle={() => toggle(subject.id)} onChange={reload} />
          ))}
        </div>
        <div className="stack">
          <Card title={t.detailsTitle}>
            <PlainText value={course.summary} empty={t.noSummary} />
            <PlainText value={course.description} empty={t.noDescription} />
            <p className="muted">{t.detailsHelp}</p>
          </Card>
          {course.otherSubjects.length > 0 ? (
            <Card title={t.otherSubjects}>
              <ul className="name-list">{course.otherSubjects.map((name) => <li key={name}>{name}</li>)}</ul>
            </Card>
          ) : null}
          <PhotoCredits label={text.common.photos} seeds={course.coverUrl ? [] : [course.id]} />
        </div>
      </div>
    </>
  );
}

function SubjectCard({
  courseId,
  subject,
  open,
  onToggle,
  onChange,
}: {
  courseId: string;
  subject: SubjectSummary;
  open: boolean;
  onToggle: () => void;
  onChange: () => void;
}) {
  return (
    <section className="card card-flush subject">
      <button type="button" aria-expanded={open} onClick={onToggle}>
        <SubjectMark name={subject.name} />
        <span className="grow">
          <strong>{subject.name}</strong>
          <small>{t.counts(subject.sectionCount, subject.lessonCount)}</small>
          {subject.instructors.length > 1 ? <small>{t.instructors(subject.instructors.map((i) => i.name).join(", "))}</small> : null}
        </span>
        <Icon name="next" />
      </button>
      {open ? <SubjectBuilder courseId={courseId} subjectId={subject.id} onChange={onChange} /> : null}
    </section>
  );
}
