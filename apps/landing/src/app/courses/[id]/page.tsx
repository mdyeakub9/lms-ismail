import { shortNames, type PublicCourse } from "@lms/shared";
import type { Metadata } from "next";
import { Icon, coversFor } from "@lms/ui/website";
import { notFound } from "next/navigation";
import { Unavailable } from "../../../components/site";
import { getCourse } from "../../../lib/api";
import { enrollUrl } from "../../../lib/config";
import { priceText, t } from "../../../lib/messages";
import { excerpt } from "../../../lib/query";

export async function generateMetadata({ params }: PageProps<"/courses/[id]">): Promise<Metadata> {
  const course = await getCourse((await params).id);
  if (!course.ok) return {};
  return { title: course.data.title, description: excerpt(course.data.summary || course.data.description) || null };
}

// REQ-LND-010: titles only. The API sends no video and no notes to this website.
export default async function CoursePage({ params }: PageProps<"/courses/[id]">) {
  const answer = await getCourse((await params).id);
  if (!answer.ok) {
    if (answer.reason === "missing") notFound();
    return <Unavailable />;
  }
  const course = answer.data;
  // A course with one subject shows its sections directly.
  const only = course.subjects.length === 1 ? course.subjects[0] : undefined;
  const { covers, credits } = coversFor([course]);
  const price = priceText(course.priceMinor, course.currency);
  return (
    <div className="wrap page course-page">
      <div className="course-main">
        <h1>{course.title}</h1>
        {course.summary ? <p className="lead">{course.summary}</p> : null}
        {course.description ? (
          <section>
            <h2>{t.aboutCourse}</h2>
            <p className="plain">{course.description}</p>
          </section>
        ) : null}
        <section>
          <h2>{t.contents}</h2>
          <p className="muted">{only ? t.sections(only.sections.length) : t.subjects(course.subjects.length)} · {t.lessons(course.lessonCount)}</p>
          {only ? <Sections sections={only.sections} /> : course.subjects.map((subject, i) => <Subject key={i} subject={subject} open={i === 0} />)}
        </section>
      </div>
      <aside className="course-side">
        <div className="card enroll">
          {covers}
          {course.instructorNames.length > 0 ? (
            <p><span className="muted small">{t.instructor(course.instructorNames.length)}</span><strong>{shortNames(course.instructorNames, t.moreNames)}</strong></p>
          ) : null}
          {price ? <p className="price"><span className="muted small">{t.price}</span><strong>{price}</strong></p> : null}
          <a className="btn btn-primary" href={enrollUrl(course.id)}>{t.enroll}</a>
          <p className="locked small"><Icon name="lock" /><span>{t.locked}</span></p>
        </div>
        {credits}
      </aside>
    </div>
  );
}

type PublicSubject = PublicCourse["subjects"][number];

function Sections({ sections }: { sections: PublicSubject["sections"] }) {
  if (sections.length === 0) return <p className="muted">{t.comingSoon}</p>;
  return sections.map((section, i) => (
    <details key={i} className="card syllabus" open={i === 0}>
      <summary><span>{section.title}</span><span className="muted small">{t.lessons(section.lessons.length)}</span></summary>
      <Lessons lessons={section.lessons} />
    </details>
  ));
}

function Subject({ subject, open }: { subject: PublicSubject; open: boolean }) {
  const lessonCount = subject.sections.reduce((n, section) => n + section.lessons.length, 0);
  return (
    <details className="card syllabus" open={open}>
      <summary>
        <span>
          {subject.name}
          {subject.instructorNames.length > 0 ? <span className="muted small">{subject.instructorNames.join(", ")}</span> : null}
        </span>
        <span className="muted small">{lessonCount > 0 ? t.lessons(lessonCount) : t.comingSoon}</span>
      </summary>
      {lessonCount === 0 ? <p className="muted">{t.comingSoon}</p> : null}
      {lessonCount > 0 ? subject.sections.map((section, i) => (
        <div key={i}>
          <h3>{section.title}</h3>
          <Lessons lessons={section.lessons} />
        </div>
      )) : null}
    </details>
  );
}

function Lessons({ lessons }: { lessons: PublicSubject["sections"][number]["lessons"] }) {
  if (lessons.length === 0) return <p className="muted">{t.noLessons}</p>;
  return (
    <ol>
      {lessons.map((lesson, n) => <li key={n}><Icon name="play" /><span>{lesson.title}</span></li>)}
    </ol>
  );
}
