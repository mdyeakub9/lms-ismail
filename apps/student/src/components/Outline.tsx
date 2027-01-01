import type { StudentCourseDetail, StudentSubject } from "@lms/shared";
import { Icon } from "@lms/ui";
import { nextLesson } from "../lib/course.js";
import { text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { LessonPicture } from "./LessonPicture.js";

const t = text.course;

/** Sections and lessons of one subject in order (REQ-STU-013, 014, 016, 090); `current` marks the lesson being watched. */
export function Outline({ course, subject, current }: { course: StudentCourseDetail; subject: StudentSubject; current?: string }) {
  const sections = subject.sections.filter((s) => s.lessons.length > 0);
  const upNext = course.enrolled && !current && subject.completedCount < subject.lessonCount ? nextLesson(subject)?.id : undefined;
  const numbers = new Map(sections.flatMap((s) => s.lessons).map((lesson, index) => [lesson.id, index + 1]));
  return (
    <ol className="outline">
      {sections.map((section, index) => {
        const done = section.lessons.filter((l) => l.completed).length;
        return (
          <li key={section.id}>
            <details open>
              <summary>
                <span className="grow">
                  <small>{t.sectionNumber(index + 1)}</small>
                  <strong>{section.title}</strong>
                </span>
                <small>{course.enrolled ? t.sectionProgress(done, section.lessons.length) : text.common.lessons(section.lessons.length)}</small>
                <Icon name="next" size={18} />
              </summary>
              <ol>
                {section.lessons.map((lesson) => {
                  const playing = lesson.id === current;
                  const state = !course.enrolled ? t.locked : playing ? t.nowPlaying : lesson.completed ? t.completed : lesson.id === upNext ? t.upNext : t.notCompleted;
                  const inside = (
                    <>
                      <span className="thumb" aria-hidden="true">
                        {course.enrolled ? <LessonPicture courseId={course.id} lessonId={lesson.id} /> : null}
                        <span className="thumb-mark"><Icon name={!course.enrolled ? "lock" : lesson.completed ? "check" : "play"} size={16} /></span>
                      </span>
                      <span className="grow">
                        <span className="outline-title">{numbers.get(lesson.id)}. {lesson.title}</span>
                        <small>{state}</small>
                      </span>
                    </>
                  );
                  return (
                    <li key={lesson.id} className={lesson.completed ? "is-done" : lesson.id === upNext ? "is-next" : undefined}>
                      {course.enrolled ? (
                        <Link className="outline-lesson" href={`/courses/${course.id}/lessons/${lesson.id}`} {...(playing ? { "aria-current": "page" as const } : {})}>{inside}</Link>
                      ) : (
                        <span className="outline-lesson">{inside}</span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </details>
          </li>
        );
      })}
    </ol>
  );
}
