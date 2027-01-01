import { shortNames, type MyCourseItem, type StudentCourseDetail, type StudentLessonItem, type StudentSubject } from "@lms/shared";
import { text } from "./messages.js";

type Sections = Pick<StudentSubject, "sections">;

/** All lessons of a subject in the order the student follows them. */
export function lessonsInOrder(subject: Sections): StudentLessonItem[] {
  return subject.sections.flatMap((s) => s.lessons);
}

/** The lesson to open next in a subject (REQ-STU-090): the first one not complete, or the first when all are. */
export function nextLesson(subject: Sections): StudentLessonItem | undefined {
  const lessons = lessonsInOrder(subject);
  return lessons.find((l) => !l.completed) ?? lessons[0];
}

/** The lessons before and after one lesson, across sections but inside its subject (REQ-STU-090). */
export function neighbours(subject: Sections, lessonId: string) {
  const lessons = lessonsInOrder(subject);
  const index = lessons.findIndex((l) => l.id === lessonId);
  if (index === -1) return {};
  return { previous: lessons.at(index - 1 < 0 ? lessons.length : index - 1), next: lessons.at(index + 1) };
}

/** The subject a lesson belongs to. */
export function subjectOf<T extends Sections>(course: { subjects: T[] }, lessonId: string): T | undefined {
  return course.subjects.find((s) => lessonsInOrder(s).some((l) => l.id === lessonId));
}

/** What the course's button opens: where the API says to go on, or the first lesson when all are complete. */
export function courseLessonId(course: Pick<StudentCourseDetail, "continueLessonId" | "subjects">): string | undefined {
  return course.continueLessonId ?? course.subjects.flatMap(lessonsInOrder)[0]?.id;
}

export const subjectPath = (courseId: string, subjectId: string) => `/courses/${courseId}/subjects/${subjectId}`;

/** "By" and the instructors of a course, shortened when there are more than two; empty without any. */
export function byLine(names: readonly string[]): string {
  return names.length === 0 ? "" : text.myCourses.by(shortNames(names, text.myCourses.moreNames));
}

export function percent(done: number, all: number): number {
  return all === 0 ? 0 : Math.round((done / all) * 100);
}

/** The course for "continue" on the home page (REQ-STU-017): one that is begun but not finished, else one not begun yet. */
export function courseToContinue<T extends Pick<MyCourseItem, "available" | "completedCount" | "lessonCount">>(courses: readonly T[]): T | undefined {
  const open = courses.filter((c) => c.available && c.completedCount < c.lessonCount);
  return open.find((c) => c.completedCount > 0) ?? open[0];
}
