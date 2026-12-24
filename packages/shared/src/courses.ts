import { z } from "zod";
import { UuidSchema } from "./admin.js";

// Request and response shapes for course management (REQ-API-019 to 022,
// REQ-INS-010 to 014, REQ-ADM-021 to 022). All request objects are strict
// (REQ-GLB-SEC-006). Text is plain text only: it is never rendered as HTML.

export const CourseStatusSchema = z.enum(["DRAFT", "IN_REVIEW", "PUBLISHED", "CHANGES_REQUESTED", "UNPUBLISHED"]);
export type CourseStatus = z.infer<typeof CourseStatusSchema>;

/** Statuses from which a course can be submitted for review (REQ-INS-013). */
export const SUBMITTABLE_STATUSES: readonly CourseStatus[] = ["DRAFT", "CHANGES_REQUESTED", "UNPUBLISHED"];

/** True when the text has a control character; tab and line feed are allowed only when `multiLine`. */
function hasControlChars(text: string, multiLine: boolean): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 0x7f) return true;
    if (code < 0x20 && !(multiLine && (code === 0x09 || code === 0x0a))) return true;
  }
  return false;
}

/** One line of text (titles), trimmed. */
export const singleLine = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((s) => !hasControlChars(s, false));

/** Plain text with line breaks (descriptions, notes), trimmed. */
export const multiLine = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/\r\n?/g, "\n").trim())
    .pipe(
      z
        .string()
        .max(max)
        .refine((s) => !hasControlChars(s, true)),
    );

export const COURSE_TEXT_LIMITS = {
  courseTitle: { min: 3, max: 150 },
  summary: 300,
  description: 5000,
  itemTitle: { min: 1, max: 150 },
  notes: 5000,
  reason: 500,
} as const;

export const CourseTitleSchema = singleLine(COURSE_TEXT_LIMITS.courseTitle.min, COURSE_TEXT_LIMITS.courseTitle.max);
export const CourseSummarySchema = singleLine(0, COURSE_TEXT_LIMITS.summary);
export const CourseDescriptionSchema = multiLine(COURSE_TEXT_LIMITS.description);
export const ItemTitleSchema = singleLine(COURSE_TEXT_LIMITS.itemTitle.min, COURSE_TEXT_LIMITS.itemTitle.max);
export const LessonNotesSchema = multiLine(COURSE_TEXT_LIMITS.notes);

// ---------------------------------------------------------------- YouTube (REQ-INS-012, REQ-GLB-004)

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
export const YouTubeVideoIdSchema = z.string().regex(VIDEO_ID);

// Exact hosts only; no user name, password or port can match (no "@" or ":" after the scheme).
const PATTERNS = [
  /^(?:https?:\/\/)?youtu\.be\/([A-Za-z0-9_-]{11})(?:[?#]\S*)?$/i,
  /^(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})(?:[?#]\S*)?$/i,
  /^(?:https?:\/\/)?(?:www\.)?youtube-nocookie\.com\/embed\/([A-Za-z0-9_-]{11})(?:[?#]\S*)?$/i,
];
const WATCH = /^(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/watch\?([^#\s]*)(?:#\S*)?$/i;

/**
 * Turns a YouTube link or a bare video ID into the 11-character video ID, or
 * null when it is anything else. Accepted: youtube.com/watch?v=, youtu.be/,
 * youtube.com/embed/, youtube.com/shorts/, youtube-nocookie.com/embed/.
 */
export function parseYouTubeVideoId(input: string): string | null {
  const value = input.trim();
  if (VIDEO_ID.test(value)) return value;
  if (value.length > 300) return null;
  for (const pattern of PATTERNS) {
    const id = pattern.exec(value)?.[1];
    if (id) return id;
  }
  const query = WATCH.exec(value)?.[1];
  if (query === undefined) return null;
  const v = query
    .split("&")
    .find((pair) => pair.startsWith("v="))
    ?.slice(2);
  return v && VIDEO_ID.test(v) ? v : null;
}

/** A pasted YouTube link or ID, turned into the video ID; null clears the video. */
export const VideoInputSchema = z
  .string()
  .max(300)
  .transform((value, ctx) => {
    const id = parseYouTubeVideoId(value);
    if (!id) {
      ctx.addIssue({ code: "custom", message: "invalid_video" });
      return z.NEVER;
    }
    return id;
  })
  .nullable();

// ---------------------------------------------------------------- requests

const page = z.coerce.number().int().min(1).max(100_000).default(1);
const pageSize = z.coerce.number().int().min(1).max(100).default(25);

export const CourseIdParamsSchema = z.strictObject({ courseId: UuidSchema });
export const SectionParamsSchema = z.strictObject({ courseId: UuidSchema, sectionId: UuidSchema });
export const LessonParamsSchema = z.strictObject({ courseId: UuidSchema, lessonId: UuidSchema });

export const InstructorCourseListQuerySchema = z.strictObject({
  status: CourseStatusSchema.optional(),
  page,
  pageSize,
});
export type InstructorCourseListQuery = z.infer<typeof InstructorCourseListQuerySchema>;

export const CreateCourseRequestSchema = z.strictObject({
  title: CourseTitleSchema,
  summary: CourseSummarySchema.default(""),
  description: CourseDescriptionSchema.default(""),
});
export type CreateCourseRequest = z.infer<typeof CreateCourseRequestSchema>;

export const UpdateCourseRequestSchema = z
  .strictObject({
    title: CourseTitleSchema.optional(),
    summary: CourseSummarySchema.optional(),
    description: CourseDescriptionSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0);
export type UpdateCourseRequest = z.infer<typeof UpdateCourseRequestSchema>;

export const SectionRequestSchema = z.strictObject({ title: ItemTitleSchema });
export type SectionRequest = z.infer<typeof SectionRequestSchema>;

export const CreateLessonRequestSchema = z.strictObject({
  title: ItemTitleSchema,
  video: VideoInputSchema.default(null),
  notes: LessonNotesSchema.default(""),
});
export type CreateLessonRequest = z.infer<typeof CreateLessonRequestSchema>;

export const UpdateLessonRequestSchema = z
  .strictObject({
    title: ItemTitleSchema.optional(),
    video: VideoInputSchema.optional(),
    notes: LessonNotesSchema.optional(),
    /** Moves the lesson to the end of another section of the same course. */
    sectionId: UuidSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0);
export type UpdateLessonRequest = z.infer<typeof UpdateLessonRequestSchema>;

/** The complete list of IDs in the new order (REQ-API-020). */
const idList = z.array(UuidSchema).min(1).max(1000);
export const ReorderSectionsRequestSchema = z.strictObject({ sectionIds: idList });
export const ReorderLessonsRequestSchema = z.strictObject({ lessonIds: idList });

export const AdminCourseListQuerySchema = z.strictObject({
  status: CourseStatusSchema.optional(),
  q: z.string().trim().max(100).optional(),
  instructorId: UuidSchema.optional(),
  page,
  pageSize,
});
export type AdminCourseListQuery = z.infer<typeof AdminCourseListQuerySchema>;

export const ReviewReasonRequestSchema = z.strictObject({
  reason: z.string().trim().min(1).max(COURSE_TEXT_LIMITS.reason).refine((s) => !hasControlChars(s, true)),
});
export type ReviewReasonRequest = z.infer<typeof ReviewReasonRequestSchema>;

// ---------------------------------------------------------------- responses

export interface LessonView {
  id: string;
  title: string;
  /** Only for the course's own instructor and for admins (REQ-API-022). */
  videoId: string | null;
  notes: string;
  position: number;
}

export interface SectionView {
  id: string;
  title: string;
  position: number;
  lessons: LessonView[];
}

export interface CourseInstructor {
  id: string;
  name: string;
}

export interface CourseListItem {
  id: string;
  title: string;
  status: CourseStatus;
  lessonCount: number;
  updatedAt: string;
  /** Admin lists only. */
  instructor?: CourseInstructor;
}

export interface CourseDetail {
  id: string;
  title: string;
  summary: string;
  description: string;
  status: CourseStatus;
  /** Reason of the last "send back" or "unpublish", shown to the instructor. */
  reviewReason: string | null;
  /** A course that was ever published can no longer be deleted (REQ-INS-014). */
  everPublished: boolean;
  lessonCount: number;
  createdAt: string;
  updatedAt: string;
  sections: SectionView[];
  /** Admin view only. */
  instructor?: CourseInstructor;
}

/** What is missing before a course can be submitted (REQ-INS-013). */
export type SubmitProblem = "no_sections" | "no_lessons" | "lesson_without_video";

export interface NotReadyResponse {
  error: "not_ready";
  problems: SubmitProblem[];
}

export interface CourseCounts {
  inReview: number;
  published: number;
}
