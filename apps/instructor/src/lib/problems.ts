import type { CourseDetail, SubmitProblem } from "@lms/shared";

export const SUBMIT_CHECKS = ["no_sections", "no_lessons", "lesson_without_video"] as const satisfies readonly SubmitProblem[];

/**
 * What still stops a course from being submitted (REQ-INS-013, 015). Only a
 * help for the instructor: the API makes the same checks and has the last word.
 */
export function submitProblems(course: Pick<CourseDetail, "sections">): SubmitProblem[] {
  const lessons = course.sections.flatMap((section) => section.lessons);
  const found: Record<SubmitProblem, boolean> = {
    no_sections: course.sections.length === 0,
    no_lessons: lessons.length === 0,
    lesson_without_video: lessons.some((lesson) => lesson.videoId === null),
  };
  return SUBMIT_CHECKS.filter((check) => found[check]);
}
