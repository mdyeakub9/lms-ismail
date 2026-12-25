import type { Page, PublicCourse, PublicCourseListItem, PublicCourseListQuery } from "@lms/shared";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AuthContext } from "../auth/index.js";
import { notFound } from "./course-view.js";
import { coverUrl } from "./cover.js";

// What visitors without a login may see of published courses (REQ-API-032).
// The selects name every column on purpose: the video ID, the notes and the
// review data are never even read here (REQ-API-022).

const listSelect = {
  id: true,
  title: true,
  summary: true,
  coverKey: true,
  instructor: { select: { name: true } },
  _count: { select: { lessons: { where: { deletedAt: null } } } },
} satisfies Prisma.CourseSelect;

const ordered = [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }] as const;

const detailSelect = {
  ...listSelect,
  description: true,
  priceMinor: true,
  sections: {
    where: { deletedAt: null },
    orderBy: [...ordered],
    select: {
      title: true,
      lessons: { where: { deletedAt: null }, orderBy: [...ordered], select: { title: true } },
    },
  },
} satisfies Prisma.CourseSelect;

function toItem(ctx: AuthContext, row: Prisma.CourseGetPayload<{ select: typeof listSelect }>): PublicCourseListItem {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    coverUrl: coverUrl(ctx, row.coverKey),
    instructorName: row.instructor.name,
    lessonCount: row._count.lessons,
  };
}

export async function listPublicCourses(ctx: AuthContext, query: PublicCourseListQuery): Promise<Page<PublicCourseListItem>> {
  const where: Prisma.CourseWhereInput = {
    deletedAt: null,
    status: "PUBLISHED",
    ...(query.q ? { title: { contains: query.q, mode: "insensitive" } } : {}),
  };
  const [total, rows] = await Promise.all([
    ctx.db.course.count({ where }),
    ctx.db.course.findMany({
      where,
      select: listSelect,
      orderBy: [{ firstPublishedAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { items: rows.map((row) => toItem(ctx, row)), total, page: query.page, pageSize: query.pageSize };
}

export async function getPublicCourse(ctx: AuthContext, courseId: string): Promise<PublicCourse> {
  const row = await ctx.db.course.findFirst({
    where: { id: courseId, deletedAt: null, status: "PUBLISHED" },
    select: detailSelect,
  });
  if (!row) throw notFound();
  return {
    ...toItem(ctx, row),
    description: row.description,
    priceMinor: row.priceMinor,
    currency: ctx.env.PAYMENT_CURRENCY,
    sections: row.sections.map((s) => ({ title: s.title, lessons: s.lessons.map((l) => ({ title: l.title })) })),
  };
}
