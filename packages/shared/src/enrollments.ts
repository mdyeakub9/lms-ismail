import { z } from "zod";
import { UuidSchema } from "./admin.ts";
import type { CourseStatus } from "./courses.ts";

// Request and response shapes for enrollment and the Student portal
// (REQ-API-023 to 026, REQ-ADM-024, 025, REQ-STU-012 to 015). All request
// objects are strict (REQ-GLB-SEC-006).

const page = z.coerce.number().int().min(1).max(100_000).default(1);
const pageSize = z.coerce.number().int().min(1).max(100).default(25);

// ---------------------------------------------------------------- admin (REQ-API-024)

/** Enrollments of one student or of one course; exactly one of the two. */
export const EnrollmentListQuerySchema = z
  .strictObject({ studentId: UuidSchema.optional(), courseId: UuidSchema.optional(), page, pageSize })
  .refine((q) => (q.studentId === undefined) !== (q.courseId === undefined));
export type EnrollmentListQuery = z.infer<typeof EnrollmentListQuerySchema>;

export const EnrollRequestSchema = z.strictObject({ studentId: UuidSchema, courseId: UuidSchema });
export type EnrollRequest = z.infer<typeof EnrollRequestSchema>;

export const EnrollmentIdParamsSchema = z.strictObject({ enrollmentId: UuidSchema });

export interface EnrollmentView {
  id: string;
  student: { id: string; name: string; email: string };
  course: { id: string; title: string; status: CourseStatus };
  enrolledAt: string;
}

// ---------------------------------------------------------------- student (REQ-API-025)

export const CatalogQuerySchema = z.strictObject({ q: z.string().trim().max(100).optional(), page, pageSize });
export type CatalogQuery = z.infer<typeof CatalogQuerySchema>;

export const MyCoursesQuerySchema = z.strictObject({ page, pageSize });
export type MyCoursesQuery = z.infer<typeof MyCoursesQuerySchema>;

export const LessonProgressRequestSchema = z.strictObject({ completed: z.boolean() });
export type LessonProgressRequest = z.infer<typeof LessonProgressRequestSchema>;

export interface CatalogItem {
  id: string;
  title: string;
  /** Short-lived link to the own cover picture; null when there is none (REQ-API-072). */
  coverUrl: string | null;
  summary: string;
  /** Names of the instructors of all subjects, each once (REQ-STU-090). */
  instructorNames: string[];
  lessonCount: number;
  enrolled: boolean;
}

export interface MyCourseItem {
  id: string;
  title: string;
  /** Short-lived link to the own cover picture; null when there is none (REQ-API-072). */
  coverUrl: string | null;
  /** Names of the instructors of all subjects, each once (REQ-STU-090). */
  instructorNames: string[];
  lessonCount: number;
  completedCount: number;
  enrolledAt: string;
  /** False while the course is not published; it cannot be opened then (REQ-STU-012). */
  available: boolean;
}

/** Names only: never the video ID or the notes (REQ-API-026). */
export interface StudentLessonItem {
  id: string;
  title: string;
  /** Always false when the student is not enrolled. */
  completed: boolean;
}

export interface StudentSubject {
  id: string;
  name: string;
  instructorNames: string[];
  lessonCount: number;
  completedCount: number;
  sections: { id: string; title: string; lessons: StudentLessonItem[] }[];
}

export interface StudentCourseDetail {
  id: string;
  title: string;
  /** Short-lived link to the own cover picture; null when there is none (REQ-API-072). */
  coverUrl: string | null;
  summary: string;
  description: string;
  /** Names of the instructors of all subjects, each once (REQ-STU-090). */
  instructorNames: string[];
  enrolled: boolean;
  lessonCount: number;
  completedCount: number;
  /** The lesson "Continue" opens (REQ-STU-090); null when not enrolled or all is complete. */
  continueLessonId: string | null;
  subjects: StudentSubject[];
}

/** The only student answer with a video ID; needs an active enrollment (REQ-API-026). */
export interface StudentLesson {
  id: string;
  courseId: string;
  title: string;
  notes: string;
  videoId: string | null;
  completed: boolean;
}

export interface LessonProgressResponse {
  lessonId: string;
  completed: boolean;
}
