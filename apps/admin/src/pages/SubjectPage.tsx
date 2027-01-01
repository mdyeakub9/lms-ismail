import type { LessonView, SubjectDetail } from "@lms/shared";
import { Alert, Badge, Card, Icon, PageHeader } from "@lms/ui";
import { useState } from "react";
import { CourseStatusBadge } from "../components/ui.js";
import { VideoPreview } from "../components/VideoPreview.js";
import { courseText as t } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

// REQ-ADM-021, 023, 090: one subject with its sections, lessons and video
// preview. Read only: the instructors of the subject change it.
export function SubjectPage({ courseId, id }: { courseId: string; id: string }) {
  const { api } = useSession();
  const path = `/admin/courses/${encodeURIComponent(courseId)}/subjects/${encodeURIComponent(id)}`;
  const { data: subject, error } = useLoad(path, () => api.get<SubjectDetail>(path));
  const [lessonId, setLessonId] = useState("");

  const back = <Link href={`/courses/${courseId}`}><Icon name="back" size={16} />{subject?.course.title ?? t.back}</Link>;
  if (error) return <><div className="back">{back}</div><Alert>{error}</Alert></>;
  if (!subject) return null;

  const lessons = subject.sections.flatMap((section) => section.lessons);
  const lesson = lessons.find((l) => l.id === lessonId) ?? lessons[0];
  const names = subject.instructors.map((i) => i.name).join(", ");

  return (
    <>
      <PageHeader
        title={subject.name}
        badge={<CourseStatusBadge status={subject.course.status} />}
        back={back}
        help={names ? t.instructors(names) : t.noInstructors}
      />
      <div className={lesson ? "with-aside" : undefined}>
        {lesson ? <LessonPanel key={lesson.id} lesson={lesson} /> : null}
        <div className="lesson-list">
          <Card title={t.contentTitle}>
            <p className="muted">{t.readOnly}</p>
            {subject.sections.length === 0 ? <p className="muted">{t.noSections}</p> : null}
            <ol className="outline">
              {subject.sections.map((section) => (
                <li key={section.id}>
                  <h3>{section.title}</h3>
                  {section.lessons.length === 0 ? <p className="muted">{t.noLessons}</p> : null}
                  <ol>
                    {section.lessons.map((l) => (
                      <li key={l.id}>
                        <button type="button" aria-pressed={l.id === lesson?.id} onClick={() => setLessonId(l.id)}>
                          <Icon name={l.videoId ? "play" : "warn"} size={18} />
                          <span className="grow">{l.title}</span>
                          {l.videoId ? null : <span className="sr-only">{t.noVideo}</span>}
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
