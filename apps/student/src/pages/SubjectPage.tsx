import type { StudentCourseDetail } from "@lms/shared";
import { Alert, Icon, Skeleton } from "@lms/ui";
import { CourseFrame } from "../components/CourseFrame.js";
import { Outline } from "../components/Outline.js";
import { nextLesson } from "../lib/course.js";
import { text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const t = text.course;

// REQ-STU-090: one subject of a course with its sections and lessons.
export function SubjectPage({ courseId, id }: { courseId: string; id: string }) {
  const { api } = useSession();
  const { data: course, error } = useLoad(`course:${courseId}`, () => api.get<StudentCourseDetail>(`/student/courses/${courseId}`));
  if (!course) return error ? <Alert>{error}</Alert> : <Skeleton label={text.common.loading} rows={4} />;

  const subject = course.subjects.find((s) => s.id === id);
  if (!subject) return <><Alert>{t.notFound}</Alert><p><Link href={`/courses/${courseId}`}>{text.lesson.back}</Link></p></>;

  return (
    <CourseFrame
      course={course}
      title={subject.name}
      back={{ href: `/courses/${courseId}`, label: course.title }}
      facts={
        <>
          {subject.instructorNames.length > 0 ? (
            <li><Icon name="teach" /><span><small>{t.instructor(subject.instructorNames.length)}</small>{subject.instructorNames.join(", ")}</span></li>
          ) : null}
          <li><Icon name="steps" />{t.sections(subject.sections.length)}</li>
          <li><Icon name="video" />{text.common.lessons(subject.lessonCount)}</li>
        </>
      }
      done={subject.completedCount}
      all={subject.lessonCount}
      doneText={t.subjectDone}
      lessonId={nextLesson(subject)?.id}
      startText={t.startSubject}
    >
      <section>
        <h2>{t.content}</h2>
        {subject.lessonCount === 0 ? <p className="muted">{t.comingSoon}</p> : <Outline course={course} subject={subject} />}
      </section>
    </CourseFrame>
  );
}
