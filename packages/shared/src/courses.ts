import { z } from "zod";
import { UuidSchema } from "./admin.ts";
import { EmailSchema, NameSchema } from "./auth.ts";
import { hasControlChars, multiLine, singleLine } from "./text.ts";

// Request and response shapes for course management (REQ-API-019 to 022, 090 to
// 093, REQ-INS-010 to 012, 090, 091, REQ-ADM-021, 090 to 092). A course holds
// subjects, a subject holds sections, a section holds lessons. All request objects are strict
// (REQ-GLB-SEC-006). Text is plain text only: it is never rendered as HTML.

export const CourseStatusSchema = z.enum(["DRAFT", "PUBLISHED", "UNPUBLISHED"]);
export type CourseStatus = z.infer<typeof CourseStatusSchema>;

export const COURSE_TEXT_LIMITS = {
  courseTitle: { min: 3, max: 150 },
  summary: 300,
  description: 5000,
  subjectName: { min: 1, max: 100 },
  itemTitle: { min: 1, max: 150 },
  notes: 5000,
  reason: 500,
} as const;

export const CourseTitleSchema = singleLine(COURSE_TEXT_LIMITS.courseTitle.min, COURSE_TEXT_LIMITS.courseTitle.max);
export const CourseSummarySchema = singleLine(0, COURSE_TEXT_LIMITS.summary);
export const CourseDescriptionSchema = multiLine(COURSE_TEXT_LIMITS.description);
export const SubjectNameSchema = singleLine(COURSE_TEXT_LIMITS.subjectName.min, COURSE_TEXT_LIMITS.subjectName.max);
export const ItemTitleSchema = singleLine(COURSE_TEXT_LIMITS.itemTitle.min, COURSE_TEXT_LIMITS.itemTitle.max);
export const LessonNotesSchema = multiLine(COURSE_TEXT_LIMITS.notes);

/** What an uploaded cover picture may be (REQ-API-071). */
export const COVER_LIMITS = {
  types: ["image/jpeg", "image/png", "image/webp"],
  maxBytes: 5 * 1024 * 1024,
  maxPixels: 40_000_000,
  minWidth: 640,
  minHeight: 360,
} as const;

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

/** A pasted YouTube link or ID, turned into the video ID. */
export const VideoLinkSchema = z
  .string()
  .max(300)
  .transform((value, ctx) => {
    const id = parseYouTubeVideoId(value);
    if (!id) {
      ctx.addIssue({ code: "custom", message: "invalid_video" });
      return z.NEVER;
    }
    return id;
  });
/** The video of a lesson; null clears it. */
export const VideoInputSchema = VideoLinkSchema.nullable();

// ---------------------------------------------------------------- requests

const page = z.coerce.number().int().min(1).max(100_000).default(1);
const pageSize = z.coerce.number().int().min(1).max(100).default(25);

export const CourseIdParamsSchema = z.strictObject({ courseId: UuidSchema });
export const SubjectParamsSchema = z.strictObject({ courseId: UuidSchema, subjectId: UuidSchema });
export const SubjectInstructorParamsSchema = z.strictObject({ courseId: UuidSchema, subjectId: UuidSchema, instructorId: UuidSchema });
export const SectionParamsSchema = z.strictObject({ courseId: UuidSchema, subjectId: UuidSchema, sectionId: UuidSchema });
export const SubjectLessonParamsSchema = z.strictObject({ courseId: UuidSchema, subjectId: UuidSchema, lessonId: UuidSchema });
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
    /** Moves the lesson to the end of another section of the same subject. */
    sectionId: UuidSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0);
export type UpdateLessonRequest = z.infer<typeof UpdateLessonRequestSchema>;

const idList = z.array(UuidSchema).min(1).max(1000);
/**
 * The complete list of IDs in the new order, and the order the person saw
 * before (REQ-API-020). When somebody else changed it in between, the API
 * refuses instead of overwriting (REQ-INS-091).
 */
export const ReorderRequestSchema = z.strictObject({ ids: idList, seenIds: idList });
export type ReorderRequest = z.infer<typeof ReorderRequestSchema>;

export const SubjectRequestSchema = z.strictObject({ name: SubjectNameSchema });
export type SubjectRequest = z.infer<typeof SubjectRequestSchema>;

/** Adds one instructor to one or more subjects: an existing one, or a new one by name and email (REQ-ADM-092). */
const subjectIds = z.array(UuidSchema).min(1).max(100);
export const AddInstructorRequestSchema = z.union([
  z.strictObject({ subjectIds, instructorId: UuidSchema }),
  z.strictObject({ subjectIds, name: NameSchema, email: EmailSchema }),
]);
export type AddInstructorRequest = z.infer<typeof AddInstructorRequestSchema>;

export const AdminCourseListQuerySchema = z.strictObject({
  status: CourseStatusSchema.optional(),
  q: z.string().trim().max(100).optional(),
  instructorId: UuidSchema.optional(),
  page,
  pageSize,
});
export type AdminCourseListQuery = z.infer<typeof AdminCourseListQuerySchema>;

/** One page of the subjects of an instructor (REQ-ADM-092). */
export const InstructorSubjectsQuerySchema = z.strictObject({ page, pageSize });
export type InstructorSubjectsQuery = z.infer<typeof InstructorSubjectsQuerySchema>;

export const UnpublishRequestSchema = z.strictObject({
  reason: z.string().trim().min(1).max(COURSE_TEXT_LIMITS.reason).refine((s) => !hasControlChars(s, true)),
});
export type UnpublishRequest = z.infer<typeof UnpublishRequestSchema>;

// ---------------------------------------------------------------- responses

export interface LessonView {
  id: string;
  title: string;
  /** Only for the instructors of the subject and for admins (REQ-API-022). */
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

/**
 * The instructors of a course in one short line (REQ-STU-090, REQ-LND-009):
 * all names, or the first two and how many more there are.
 */
export function shortNames(names: readonly string[], more: (n: number) => string): string {
  return names.length > 2 ? `${names.slice(0, 2).join(", ")} ${more(names.length - 2)}` : names.join(", ");
}

/** One subject with its content: for its own instructors and for admins. */
export interface SubjectDetail {
  id: string;
  courseId: string;
  name: string;
  /** The course this subject belongs to, for the page title and its notes. */
  course: { title: string; status: CourseStatus };
  instructors: CourseInstructor[];
  sections: SectionView[];
}

/** A subject in a list: numbers only, the content is opened one subject at a time. */
export interface SubjectSummary {
  id: string;
  name: string;
  instructors: CourseInstructor[];
  sectionCount: number;
  lessonCount: number;
  lessonsWithoutVideo: number;
}

export interface AdminCourseListItem {
  id: string;
  title: string;
  /** Short-lived link to the own cover picture; null when there is none (REQ-API-072). */
  coverUrl: string | null;
  status: CourseStatus;
  subjectCount: number;
  instructorCount: number;
  lessonCount: number;
  updatedAt: string;
}

export interface AdminCourse {
  id: string;
  title: string;
  /** Short-lived link to the own cover picture; null when there is none (REQ-API-072). */
  coverUrl: string | null;
  summary: string;
  description: string;
  status: CourseStatus;
  /** Reason of the last "unpublish". */
  unpublishReason: string | null;
  /** A course that was ever published can no longer be deleted (REQ-ADM-091). */
  everPublished: boolean;
  lessonCount: number;
  createdAt: string;
  updatedAt: string;
  subjects: SubjectSummary[];
}

export interface InstructorCourseListItem {
  id: string;
  title: string;
  /** Short-lived link to the own cover picture; null when there is none (REQ-API-072). */
  coverUrl: string | null;
  status: CourseStatus;
  /** Names of the instructor's own subjects in this course. */
  subjects: string[];
  /** Lessons in the instructor's own subjects. */
  lessonCount: number;
  updatedAt: string;
}

export interface InstructorCourse {
  id: string;
  title: string;
  /** Short-lived link to the own cover picture; null when there is none (REQ-API-072). */
  coverUrl: string | null;
  summary: string;
  description: string;
  status: CourseStatus;
  updatedAt: string;
  /** Only the instructor's own subjects. */
  subjects: SubjectSummary[];
  /** The other subjects of the course, by name only (REQ-INS-090). */
  otherSubjects: string[];
}

/** A subject an instructor works in, for the admin's page about that person (REQ-ADM-092). */
export interface InstructorSubject {
  id: string;
  name: string;
  course: { id: string; title: string; status: CourseStatus };
}

/** What is missing before a course can be published (REQ-ADM-091). */
export type PublishProblem = "no_lessons" | "lesson_without_video";

export interface NotReadyResponse {
  error: "not_ready";
  problems: PublishProblem[];
}

export interface CourseCounts {
  draft: number;
  published: number;
}
