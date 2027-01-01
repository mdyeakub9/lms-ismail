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
          <p className="muted">{t.sections(course.sections.length)} · {t.lessons(course.lessonCount)}</p>
          {course.sections.map((section, i) => (
            <details key={i} className="card syllabus" open={i === 0}>
              <summary><span>{section.title}</span><span className="muted small">{t.lessons(section.lessons.length)}</span></summary>
              {section.lessons.length > 0 ? (
                <ol>
                  {section.lessons.map((lesson, n) => <li key={n}><Icon name="play" /><span>{lesson.title}</span></li>)}
                </ol>
              ) : <p className="muted">{t.noLessons}</p>}
            </details>
          ))}
        </section>
      </div>
      <aside className="course-side">
        <div className="card enroll">
          {covers}
        <p><span className="muted small">{t.instructor}</span><strong>{course.instructorName}</strong></p>
        {price ? <p className="price"><span className="muted small">{t.price}</span><strong>{price}</strong></p> : null}
        <a className="btn btn-primary" href={enrollUrl(course.id)}>{t.enroll}</a>
        <p className="locked small"><Icon name="lock" /><span>{t.locked}</span></p>
        </div>
        {credits}
      </aside>
    </div>
  );
}
