import type { AdminCourseListQuery, CourseCounts, CourseDetail, CourseListItem, Page } from "@lms/shared";
import { HOUR, MINUTE } from "../../lib/rate-limit.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { Db } from "../../lib/db.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AuditAction, CourseStatus } from "../../generated/prisma/enums.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { conflict, detailSelect, listSelect, notFound, toDetail, toListItem } from "./course-view.js";
import { deleteCover, storeCover } from "./cover.js";

// Admin course review (REQ-API-021, REQ-ADM-021, 022) and the cover picture
// (REQ-API-071). Admins see every course but never change its sections and lessons.

export async function courseCounts(db: Db): Promise<CourseCounts> {
  const [inReview, published] = await Promise.all([
    db.course.count({ where: { deletedAt: null, status: "IN_REVIEW" } }),
    db.course.count({ where: { deletedAt: null, status: "PUBLISHED" } }),
  ]);
  return { inReview, published };
}

export async function listCourses(ctx: AuthContext, query: AdminCourseListQuery): Promise<Page<CourseListItem>> {
  const q = query.q?.trim();
  const where: Prisma.CourseWhereInput = {
    deletedAt: null,
    ...(query.status ? { status: query.status } : {}),
    ...(query.instructorId ? { instructorId: query.instructorId } : {}),
    ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
  };
  const [total, rows] = await Promise.all([
    ctx.db.course.count({ where }),
    ctx.db.course.findMany({
      where,
      select: listSelect,
      // The status enum is declared with IN_REVIEW first, so waiting courses come first.
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { items: rows.map((r) => toListItem(ctx, r, true)), total, page: query.page, pageSize: query.pageSize };
}

export async function getCourse(ctx: AuthContext, courseId: string): Promise<CourseDetail> {
  const row = await ctx.db.course.findFirst({ where: { id: courseId, deletedAt: null }, select: detailSelect });
  if (!row) throw notFound();
  return toDetail(ctx, row, true);
}

export type ReviewStep = "approve" | "sendBack" | "unpublish";

function transitionOf(step: ReviewStep): { from: CourseStatus; to: CourseStatus; action: AuditAction } {
  switch (step) {
    case "approve":
      return { from: "IN_REVIEW", to: "PUBLISHED", action: "COURSE_APPROVED" };
    case "sendBack":
      return { from: "IN_REVIEW", to: "CHANGES_REQUESTED", action: "COURSE_SENT_BACK" };
    case "unpublish":
      return { from: "PUBLISHED", to: "UNPUBLISHED", action: "COURSE_UNPUBLISHED" };
  }
}

export async function review(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  step: ReviewStep,
  reason: string | null,
  meta: RequestMeta,
): Promise<CourseDetail> {
  // Same per-admin write limit as the user-management writes (REQ-API-016, 021).
  await countWrite(ctx, actor);
  const { from, to, action } = transitionOf(step);
  const course = await ctx.db.course.findFirst({
    where: { id: courseId, deletedAt: null },
    select: { instructorId: true, firstPublishedAt: true },
  });
  if (!course) throw notFound();
  const now = ctx.now();
  // The status check is part of the update: two admins at once cannot both act.
  const done = await ctx.db.course.updateMany({
    where: { id: courseId, deletedAt: null, status: from },
    data: {
      status: to,
      reviewReason: reason,
      updatedAt: now,
      ...(to === "PUBLISHED" && course.firstPublishedAt === null ? { firstPublishedAt: now } : {}),
    },
  });
  if (done.count === 0) throw conflict("invalid_status");
  await writeAudit(ctx.db, {
    action,
    actorId: actor.userId,
    targetId: course.instructorId,
    meta,
    details: { courseId, ...(reason ? { reason } : {}) },
  });
  return getCourse(ctx, courseId);
}

// ---------------------------------------------------------------- cover picture (REQ-API-071)

const countWrite = (ctx: AuthContext, actor: AuthInfo) =>
  ctx.limiter.hit({ name: "admin-write:user", max: ctx.env.ADMIN_WRITES_PER_MINUTE, windowMs: MINUTE }, actor.userId);

/** Everything that can refuse an upload before the file is read: the limits and a missing course. */
export async function checkCoverUpload(ctx: AuthContext, actor: AuthInfo, courseId: string): Promise<void> {
  await countWrite(ctx, actor);
  await ctx.limiter.hit({ name: "cover-upload:user", max: ctx.env.COVER_UPLOADS_PER_HOUR, windowMs: HOUR }, actor.userId);
  const course = await ctx.db.course.findFirst({ where: { id: courseId, deletedAt: null }, select: { id: true } });
  if (!course) throw notFound();
}

/** Points the course to another cover, or to none, and deletes the file it used before. */
async function changeCover(ctx: AuthContext, actor: AuthInfo, courseId: string, coverKey: string | null, meta: RequestMeta): Promise<CourseDetail> {
  const before = await ctx.db.$transaction(async (tx) => {
    // The update locks the course: two changes at once run one after the other, so no old file is missed.
    const locked = await tx.course.updateMany({ where: { id: courseId, deletedAt: null }, data: { updatedAt: ctx.now() } });
    if (locked.count === 0) throw notFound();
    const old = await tx.course.findUniqueOrThrow({ where: { id: courseId }, select: { coverKey: true } });
    await tx.course.update({ where: { id: courseId }, data: { coverKey } });
    return old.coverKey;
  });
  await deleteCover(ctx, before);
  await writeAudit(ctx.db, {
    action: coverKey ? "COURSE_COVER_CHANGED" : "COURSE_COVER_REMOVED",
    actorId: actor.userId,
    meta,
    details: { courseId },
  });
  return getCourse(ctx, courseId);
}

/** Stores the picture and makes it the cover. `checkCoverUpload` has run before. */
export async function setCover(ctx: AuthContext, actor: AuthInfo, courseId: string, file: Buffer, meta: RequestMeta): Promise<CourseDetail> {
  const key = await storeCover(ctx, file);
  try {
    return await changeCover(ctx, actor, courseId, key, meta);
  } catch (error) {
    // The course was deleted in the meantime: keep no unused file.
    if ((await ctx.db.course.count({ where: { coverKey: key } })) === 0) await deleteCover(ctx, key);
    throw error;
  }
}

export async function removeCover(ctx: AuthContext, actor: AuthInfo, courseId: string, meta: RequestMeta): Promise<CourseDetail> {
  await countWrite(ctx, actor);
  return changeCover(ctx, actor, courseId, null, meta);
}
