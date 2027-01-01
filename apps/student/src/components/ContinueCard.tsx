import type { MyCourseItem, StudentCourseDetail } from "@lms/shared";
import { Icon } from "@lms/ui";
import { courseLessonId, lessonsInOrder, subjectOf } from "../lib/course.js";
import { text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { LessonPicture } from "./LessonPicture.js";
import { Progress } from "./ui.js";

const t = text.myCourses;

/** The next lesson of the course the student is busy with (REQ-STU-017). While it loads, or if that fails, the course list below is enough. */
export function ContinueCard({ item }: { item: MyCourseItem }) {
  const { api } = useSession();
  const { data: course } = useLoad(`continue:${item.id}`, () => api.get<StudentCourseDetail>(`/student/courses/${item.id}`));
  const lessonId = course && courseLessonId(course);
  const subject = course && lessonId ? subjectOf(course, lessonId) : undefined;
  const lesson = subject && lessonsInOrder(subject).find((l) => l.id === lessonId);
  if (!course || !subject || !lesson) return null;
  return (
    <section className="continue">
      <div className="continue-picture">
        <LessonPicture courseId={course.id} lessonId={lesson.id} />
        <span className="thumb-mark"><Icon name="play" size={24} /></span>
      </div>
      <div className="continue-body">
        <p className="muted">{course.subjects.length > 1 ? t.subjectOf(course.title, subject.name) : course.title}</p>
        <div>
          <small className="next-label">{t.nextLesson}</small>
          <h2>{lesson.title}</h2>
        </div>
        <Progress done={course.completedCount} all={course.lessonCount} />
        <div className="actions">
          <Link href={`/courses/${course.id}/lessons/${lesson.id}`} className="button primary"><Icon name="play" size={18} />{course.completedCount > 0 ? t.continue : t.start}</Link>
          <Link href={`/courses/${course.id}`} className="button">{t.openCourse}</Link>
        </div>
      </div>
    </section>
  );
}
