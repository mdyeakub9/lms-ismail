import type { PublishProblem, SubjectSummary } from "@lms/shared";

/**
 * What still stops a course from being published (REQ-ADM-091). Only a help for
 * the admin: the API makes the same checks and has the last word.
 */
export function publishProblems(subjects: readonly Pick<SubjectSummary, "lessonCount" | "lessonsWithoutVideo">[]): PublishProblem[] {
  const problems: PublishProblem[] = [];
  if (!subjects.some((s) => s.lessonCount > 0)) problems.push("no_lessons");
  if (subjects.some((s) => s.lessonsWithoutVideo > 0)) problems.push("lesson_without_video");
  return problems;
}
