import type { CourseDetail, CourseListItem } from "@lms/shared";
import { HttpError } from "../../lib/errors.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AuthContext } from "../auth/index.js";
import { coverUrl } from "./cover.js";

// Loading and shaping course answers (REQ-API-019 to 022). Answers carry only
// what the screens need; the video ID is in them because only the course's
// own instructor and admins can reach these endpoints (REQ-API-022).

export const notFound = () => new HttpError(404, "not_found");
export const conflict = (code: string) => new HttpError(409, code);

const ordered = [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }] as const;

export const detailSelect = {
  id: true,
  title: true,
  summary: true,
  description: true,
  status: true,
  reviewReason: true,
  firstPublishedAt: true,
  coverKey: true,
  createdAt: true,
  updatedAt: true,
  instructor: { select: { id: true, name: true } },
  sections: {
    where: { deletedAt: null },
    orderBy: [...ordered],
    select: {
      id: true,
      title: true,
      position: true,
      lessons: {
        where: { deletedAt: null },
        orderBy: [...ordered],
        select: { id: true, title: true, youtubeVideoId: true, notes: true, position: true },
      },
    },
  },
} satisfies Prisma.CourseSelect;

type DetailRow = Prisma.CourseGetPayload<{ select: typeof detailSelect }>;

export function toDetail(ctx: AuthContext, row: DetailRow, withInstructor: boolean): CourseDetail {
  const sections = row.sections.map((s) => ({
    id: s.id,
    title: s.title,
    position: s.position,
    lessons: s.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      videoId: l.youtubeVideoId,
      notes: l.notes,
      position: l.position,
    })),
  }));
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    description: row.description,
    status: row.status,
    reviewReason: row.reviewReason,
    coverUrl: coverUrl(ctx, row.coverKey),
    everPublished: row.firstPublishedAt !== null,
    lessonCount: sections.reduce((n, s) => n + s.lessons.length, 0),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    sections,
    ...(withInstructor ? { instructor: { id: row.instructor.id, name: row.instructor.name } } : {}),
  };
}

export const listSelect = {
  id: true,
  title: true,
  status: true,
  coverKey: true,
  updatedAt: true,
  instructor: { select: { id: true, name: true } },
  _count: { select: { lessons: { where: { deletedAt: null } } } },
} satisfies Prisma.CourseSelect;

type ListRow = Prisma.CourseGetPayload<{ select: typeof listSelect }>;

export function toListItem(ctx: AuthContext, row: ListRow, withInstructor: boolean): CourseListItem {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    coverUrl: coverUrl(ctx, row.coverKey),
    lessonCount: row._count.lessons,
    updatedAt: row.updatedAt.toISOString(),
    ...(withInstructor ? { instructor: { id: row.instructor.id, name: row.instructor.name } } : {}),
  };
}

/** True for Prisma's "transaction failed because of a write conflict" error. */
export function isSerializationFailure(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2034";
}
