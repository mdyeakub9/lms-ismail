import { COURSE_TEXT_LIMITS, type AdminCourse } from "@lms/shared";
import { Field, TextArea } from "@lms/ui";
import { courseText as t } from "../lib/messages.js";

/** Title, summary and description, for a new course and for "edit details" (REQ-ADM-090). */
export function CourseFields({ course }: { course?: Pick<AdminCourse, "title" | "summary" | "description"> }) {
  const { courseTitle, summary, description } = COURSE_TEXT_LIMITS;
  return (
    <>
      <Field label={t.fieldTitle} hint={t.fieldTitleHint} name="title" required minLength={courseTitle.min} maxLength={courseTitle.max} defaultValue={course?.title} />
      <Field label={t.summary} hint={t.summaryHint} name="summary" maxLength={summary} defaultValue={course?.summary} />
      <TextArea label={t.description} hint={t.descriptionHint} name="description" maxLength={description} defaultValue={course?.description} />
    </>
  );
}
