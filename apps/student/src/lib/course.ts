import type { MyCourseItem, StudentCourseDetail, StudentLessonItem } from "@lms/shared";

/** All lessons of a course in the order the student follows them. */
export function lessonsInOrder(course: Pick<StudentCourseDetail, "sections">): StudentLessonItem[] {
  return course.sections.flatMap((s) => s.lessons);
}

/** The lesson to open next (REQ-STU-014): the first one not complete, or the first when all are. */
export function nextLesson(course: Pick<StudentCourseDetail, "sections">): StudentLessonItem | undefined {
  const lessons = lessonsInOrder(course);
  return lessons.find((l) => !l.completed) ?? lessons[0];
}

/** The lessons before and after one lesson, across sections. */
export function neighbours(course: Pick<StudentCourseDetail, "sections">, lessonId: string) {
  const lessons = lessonsInOrder(course);
  const index = lessons.findIndex((l) => l.id === lessonId);
  if (index === -1) return {};
  return { previous: lessons.at(index - 1 < 0 ? lessons.length : index - 1), next: lessons.at(index + 1) };
}

export function percent(done: number, all: number): number {
  return all === 0 ? 0 : Math.round((done / all) * 100);
}

/** The course for "continue" on the home page (REQ-STU-017): one that is begun but not finished, else one not begun yet. */
export function courseToContinue<T extends Pick<MyCourseItem, "available" | "completedCount" | "lessonCount">>(courses: readonly T[]): T | undefined {
  const open = courses.filter((c) => c.available && c.completedCount < c.lessonCount);
  return open.find((c) => c.completedCount > 0) ?? open[0];
}
