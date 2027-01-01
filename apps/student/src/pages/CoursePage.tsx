import { shortNames, type StudentCourseDetail, type StudentSubject } from "@lms/shared";
import { Alert, Icon, Skeleton, SubjectMark } from "@lms/ui";
import { CourseFrame } from "../components/CourseFrame.js";
import { Outline } from "../components/Outline.js";
import { PlainText, Progress } from "../components/ui.js";
import { courseLessonId, subjectPath } from "../lib/course.js";
import { text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const t = text.course;

// REQ-STU-013, 014, 016, 090: course details and its subjects for everyone;
// lessons open only when enrolled.
export function CoursePage({ id }: { id: string }) {
  const { api } = useSession();
  const { data: course, error } = useLoad(`course:${id}`, () => api.get<StudentCourseDetail>(`/student/courses/${id}`));
  if (!course) return error ? <Alert>{error}</Alert> : <Skeleton label={text.common.loading} rows={4} />;

  // A course with one subject shows its sections directly, without the extra step.
  const only = course.subjects.length === 1 ? course.subjects[0] : undefined;
  return (
    <CourseFrame
      course={course}
      title={course.title}
      summary={course.summary}
      back={course.enrolled ? { href: "/", label: t.backMine } : { href: "/catalog", label: t.backAll }}
      facts={
        <>
          {course.instructorNames.length > 0 ? (
            <li><Icon name="teach" /><span><small>{t.instructor(course.instructorNames.length)}</small>{shortNames(course.instructorNames, text.myCourses.moreNames)}</span></li>
          ) : null}
          <li><Icon name="steps" />{only ? t.sections(only.sections.length) : t.subjects(course.subjects.length)}</li>
          <li><Icon name="video" />{text.common.lessons(course.lessonCount)}</li>
        </>
      }
      done={course.completedCount}
      all={course.lessonCount}
      doneText={t.allDone}
      lessonId={courseLessonId(course)}
      startText={t.start}
    >
      {course.description ? (
        <section>
          <h2>{t.about}</h2>
          <PlainText value={course.description} />
        </section>
      ) : null}
      <section>
        <h2>{only ? t.content : t.subjectsTitle}</h2>
        {course.lessonCount === 0 && course.subjects.length < 2 ? <p className="muted">{t.comingSoon}</p> : null}
        {only && only.lessonCount > 0 ? <Outline course={course} subject={only} /> : null}
        {only ? null : (
          <ul className="subject-list">
            {course.subjects.map((subject) => <SubjectItem key={subject.id} course={course} subject={subject} />)}
          </ul>
        )}
      </section>
    </CourseFrame>
  );
}

function SubjectItem({ course, subject }: { course: StudentCourseDetail; subject: StudentSubject }) {
  const { name, instructorNames, lessonCount, completedCount } = subject;
  const empty = lessonCount === 0;
  const done = course.enrolled && !empty && completedCount === lessonCount;
  return (
    <li>
      {done ? <span className="subject-mark subject-done"><Icon name="check" /></span> : <SubjectMark name={name} />}
      <div className="grow">
        <h3>{empty ? name : <Link href={subjectPath(course.id, subject.id)}>{name}</Link>}</h3>
        {instructorNames.length > 0 ? <p>{text.myCourses.by(instructorNames.join(", "))}</p> : null}
        {empty ? <p>{t.comingSoon}</p> : course.enrolled ? <Progress done={completedCount} all={lessonCount} /> : <p>{text.common.lessons(lessonCount)}</p>}
      </div>
      {empty ? null : <Icon name="next" />}
    </li>
  );
}
