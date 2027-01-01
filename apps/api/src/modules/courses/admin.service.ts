import type {
  AdminCourse,
  AdminCourseListItem,
  AdminCourseListQuery,
  CourseCounts,
  CreateCourseRequest,
  InstructorSubject,
  InstructorSubjectsQuery,
  Page,
  PublishProblem,
  ReorderRequest,
  SubjectDetail,
  UpdateCourseRequest,
} from "@lms/shared";
import type { Db } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import { HOUR, MINUTE } from "../../lib/rate-limit.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AuditAction, CourseStatus } from "../../generated/prisma/enums.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { assertReorder, conflict, live, loadSubject, loadSubjects, lockCourse, notFound, ordered, type Tx } from "./course-view.js";
import { coverUrl, deleteCover, storeCover } from "./cover.js";

// Admins manage courses and subjects (REQ-API-021, 091, REQ-ADM-021, 090,
// 091). They see all content and set the cover picture
// (REQ-API-071), but sections and lessons are changed only by the
// instructors of a subject.

export class NotReadyError extends HttpError {
  constructor(readonly problems: PublishProblem[]) {
    super(409, "not_ready");
  }
}

/** Same per-admin write limit as the user-management writes (REQ-API-016). */
export async function countWrite(ctx: AuthContext, actor: AuthInfo): Promise<void> {
  await ctx.limiter.hit({ name: "admin-write:user", max: ctx.env.ADMIN_WRITES_PER_MINUTE, windowMs: MINUTE }, actor.userId);
}

/** Runs one change under the course's row lock, with its audit entry (IDs only) in the same transaction. */
async function change(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  meta: RequestMeta,
  action: AuditAction,
  work: (tx: Tx) => Promise<Record<string, string> | void>,
): Promise<AdminCourse> {
  await countWrite(ctx, actor);
  await ctx.db.$transaction(async (tx) => {
    await lockCourse(tx, courseId, ctx.now());
    const details = (await work(tx)) ?? {};
    await writeAudit(tx, { action, actorId: actor.userId, meta, details: { courseId, ...details } });
  });
  return getCourse(ctx, courseId);
}

// ---------------------------------------------------------------- reading (REQ-ADM-021)

export async function courseCounts(db: Db): Promise<CourseCounts> {
  const [draft, published] = await Promise.all([
    db.course.count({ where: { ...live, status: "DRAFT" } }),
    db.course.count({ where: { ...live, status: "PUBLISHED" } }),
  ]);
  return { draft, published };
}

export async function listCourses(ctx: AuthContext, query: AdminCourseListQuery): Promise<Page<AdminCourseListItem>> {
  const q = query.q?.trim();
  const where: Prisma.CourseWhereInput = {
    ...live,
    ...(query.status ? { status: query.status } : {}),
    ...(query.instructorId ? { subjects: { some: { ...live, instructors: { some: { instructorId: query.instructorId } } } } } : {}),
    ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
  };
  const [total, rows] = await Promise.all([
    ctx.db.course.count({ where }),
    ctx.db.course.findMany({
      where,
      select: {
        id: true,
        title: true,
        coverKey: true,
        status: true,
        updatedAt: true,
        subjects: { where: live, select: { instructors: { select: { instructorId: true } } } },
        _count: { select: { lessons: { where: live } } },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  const items = rows.map((c) => ({
    id: c.id,
    title: c.title,
    coverUrl: coverUrl(ctx, c.coverKey),
    status: c.status,
    subjectCount: c.subjects.length,
    instructorCount: new Set(c.subjects.flatMap((s) => s.instructors.map((i) => i.instructorId))).size,
    lessonCount: c._count.lessons,
    updatedAt: c.updatedAt.toISOString(),
  }));
  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function getCourse(ctx: AuthContext, courseId: string): Promise<AdminCourse> {
  const row = await ctx.db.course.findFirst({
    where: { id: courseId, ...live },
    select: {
      id: true,
      title: true,
      coverKey: true,
      summary: true,
      description: true,
      status: true,
      unpublishReason: true,
      firstPublishedAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!row) throw notFound();
  const { firstPublishedAt, createdAt, updatedAt, coverKey, ...course } = row;
  const subjects = await loadSubjects(ctx.db, { courseId });
  return {
    ...course,
    coverUrl: coverUrl(ctx, coverKey),
    everPublished: firstPublishedAt !== null,
    lessonCount: subjects.reduce((n, s) => n + s.lessonCount, 0),
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
    subjects,
  };
}

export async function getSubject(ctx: AuthContext, courseId: string, subjectId: string): Promise<SubjectDetail> {
  return loadSubject(ctx.db, { id: subjectId, courseId, course: live });
}

/** The subjects an instructor works in (REQ-ADM-092). */
export async function listInstructorSubjects(
  ctx: AuthContext,
  instructorId: string,
  query: InstructorSubjectsQuery,
): Promise<Page<InstructorSubject>> {
  const where: Prisma.SubjectInstructorWhereInput = { instructorId, subject: { ...live, course: live } };
  const [total, rows] = await Promise.all([
    ctx.db.subjectInstructor.count({ where }),
    ctx.db.subjectInstructor.findMany({
      where,
      select: { subject: { select: { id: true, name: true, course: { select: { id: true, title: true, status: true } } } } },
      orderBy: [{ addedAt: "desc" }, { subjectId: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { items: rows.map((r) => r.subject), total, page: query.page, pageSize: query.pageSize };
}

// ---------------------------------------------------------------- courses (REQ-ADM-090)

export async function createCourse(ctx: AuthContext, actor: AuthInfo, input: CreateCourseRequest, meta: RequestMeta): Promise<AdminCourse> {
  await countWrite(ctx, actor);
  const now = ctx.now();
  const { id } = await ctx.db.$transaction(async (tx) => {
    const course = await tx.course.create({
      data: { createdById: actor.userId, ...input, createdAt: now, updatedAt: now },
      select: { id: true },
    });
    await writeAudit(tx, { action: "COURSE_CREATED", actorId: actor.userId, meta, details: { courseId: course.id } });
    return course;
  });
  return getCourse(ctx, id);
}

export async function updateCourse(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  input: UpdateCourseRequest,
  meta: RequestMeta,
): Promise<AdminCourse> {
  return change(ctx, actor, courseId, meta, "COURSE_UPDATED", async (tx) => {
    const data: Prisma.CourseUpdateInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.summary !== undefined) data.summary = input.summary;
    if (input.description !== undefined) data.description = input.description;
    await tx.course.update({ where: { id: courseId }, data });
  });
}

// ---------------------------------------------------------------- publish, unpublish, delete (REQ-ADM-091)

/** The status as it is under the row lock: two admins at once cannot both act. */
async function statusOf(tx: Tx, courseId: string) {
  return tx.course.findUniqueOrThrow({ where: { id: courseId }, select: { status: true, firstPublishedAt: true } });
}

async function assertStatus(tx: Tx, courseId: string, allowed: CourseStatus[]) {
  const course = await statusOf(tx, courseId);
  if (!allowed.includes(course.status)) throw conflict("invalid_status");
  return course;
}

export async function publishCourse(ctx: AuthContext, actor: AuthInfo, courseId: string, meta: RequestMeta): Promise<AdminCourse> {
  return change(ctx, actor, courseId, meta, "COURSE_PUBLISHED", async (tx) => {
    const course = await assertStatus(tx, courseId, ["DRAFT", "UNPUBLISHED"]);
    const problems: PublishProblem[] = [];
    if ((await tx.lesson.count({ where: { courseId, ...live } })) === 0) problems.push("no_lessons");
    if ((await tx.lesson.count({ where: { courseId, youtubeVideoId: null, ...live } })) > 0) problems.push("lesson_without_video");
    if (problems.length > 0) throw new NotReadyError(problems);
    await tx.course.update({
      where: { id: courseId },
      data: { status: "PUBLISHED", unpublishReason: null, firstPublishedAt: course.firstPublishedAt ?? ctx.now() },
    });
  });
}

export async function unpublishCourse(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  reason: string,
  meta: RequestMeta,
): Promise<AdminCourse> {
  return change(ctx, actor, courseId, meta, "COURSE_UNPUBLISHED", async (tx) => {
    await assertStatus(tx, courseId, ["PUBLISHED"]);
    await tx.course.update({ where: { id: courseId }, data: { status: "UNPUBLISHED", unpublishReason: reason } });
    return { reason };
  });
}

export async function deleteCourse(ctx: AuthContext, actor: AuthInfo, courseId: string, meta: RequestMeta): Promise<void> {
  await countWrite(ctx, actor);
  const now = ctx.now();
  await ctx.db.$transaction(async (tx) => {
    await lockCourse(tx, courseId, now);
    if ((await statusOf(tx, courseId)).firstPublishedAt !== null) throw conflict("was_published");
    await tx.course.update({ where: { id: courseId }, data: { deletedAt: now } });
    await writeAudit(tx, { action: "COURSE_DELETED", actorId: actor.userId, meta, details: { courseId } });
  });
}

// ---------------------------------------------------------------- subjects (REQ-ADM-090)

async function liveSubject(tx: Tx, courseId: string, subjectId: string): Promise<void> {
  const subject = await tx.courseSubject.findFirst({ where: { id: subjectId, courseId, ...live }, select: { id: true } });
  if (!subject) throw notFound();
}

async function assertNameFree(tx: Tx, courseId: string, name: string, exceptId?: string): Promise<void> {
  const same = await tx.courseSubject.findFirst({
    where: { courseId, ...live, name: { equals: name, mode: "insensitive" }, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
    select: { id: true },
  });
  if (same) throw conflict("subject_exists");
}

export async function createSubject(ctx: AuthContext, actor: AuthInfo, courseId: string, name: string, meta: RequestMeta): Promise<AdminCourse> {
  return change(ctx, actor, courseId, meta, "SUBJECT_CREATED", async (tx) => {
    const where = { courseId, ...live };
    if ((await tx.courseSubject.count({ where })) >= ctx.env.COURSE_MAX_SUBJECTS) throw conflict("limit_reached");
    await assertNameFree(tx, courseId, name);
    const max = await tx.courseSubject.aggregate({ where, _max: { position: true } });
    const subject = await tx.courseSubject.create({
      data: { courseId, name, position: (max._max.position ?? -1) + 1 },
      select: { id: true },
    });
    return { subjectId: subject.id };
  });
}

export async function renameSubject(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  subjectId: string,
  name: string,
  meta: RequestMeta,
): Promise<AdminCourse> {
  return change(ctx, actor, courseId, meta, "SUBJECT_UPDATED", async (tx) => {
    await liveSubject(tx, courseId, subjectId);
    await assertNameFree(tx, courseId, name, subjectId);
    await tx.courseSubject.update({ where: { id: subjectId }, data: { name } });
    return { subjectId };
  });
}

export async function deleteSubject(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  subjectId: string,
  meta: RequestMeta,
): Promise<AdminCourse> {
  return change(ctx, actor, courseId, meta, "SUBJECT_DELETED", async (tx) => {
    await liveSubject(tx, courseId, subjectId);
    const gone = { deletedAt: ctx.now() };
    // Its sections and lessons go with it.
    await tx.lesson.updateMany({ where: { ...live, section: { subjectId } }, data: gone });
    await tx.courseSection.updateMany({ where: { ...live, subjectId }, data: gone });
    await tx.courseSubject.update({ where: { id: subjectId }, data: gone });
    return { subjectId };
  });
}

export async function reorderSubjects(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  order: ReorderRequest,
  meta: RequestMeta,
): Promise<AdminCourse> {
  return change(ctx, actor, courseId, meta, "SUBJECTS_REORDERED", async (tx) => {
    const current = await tx.courseSubject.findMany({ where: { courseId, ...live }, orderBy: [...ordered], select: { id: true } });
    assertReorder(current.map((s) => s.id), order.seenIds, order.ids);
    for (const [position, id] of order.ids.entries()) {
      await tx.courseSubject.update({ where: { id }, data: { position } });
    }
  });
}

// ---------------------------------------------------------------- cover picture (REQ-API-071)

/** Everything that can refuse an upload before the file is read: the limits and a missing course. */
export async function checkCoverUpload(ctx: AuthContext, actor: AuthInfo, courseId: string): Promise<void> {
  await countWrite(ctx, actor);
  await ctx.limiter.hit({ name: "cover-upload:user", max: ctx.env.COVER_UPLOADS_PER_HOUR, windowMs: HOUR }, actor.userId);
  const course = await ctx.db.course.findFirst({ where: { id: courseId, deletedAt: null }, select: { id: true } });
  if (!course) throw notFound();
}

/** Points the course to another cover, or to none, and deletes the file it used before. */
async function changeCover(ctx: AuthContext, actor: AuthInfo, courseId: string, coverKey: string | null, meta: RequestMeta): Promise<AdminCourse> {
  const before = await ctx.db.$transaction(async (tx) => {
    // The lock lets two changes at once run one after the other, so no old file is missed.
    await lockCourse(tx, courseId, ctx.now());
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
export async function setCover(ctx: AuthContext, actor: AuthInfo, courseId: string, file: Buffer, meta: RequestMeta): Promise<AdminCourse> {
  const key = await storeCover(ctx, file);
  try {
    return await changeCover(ctx, actor, courseId, key, meta);
  } catch (error) {
    // The course was deleted in the meantime: keep no unused file.
    if ((await ctx.db.course.count({ where: { coverKey: key } })) === 0) await deleteCover(ctx, key);
    throw error;
  }
}

export async function removeCover(ctx: AuthContext, actor: AuthInfo, courseId: string, meta: RequestMeta): Promise<AdminCourse> {
  await countWrite(ctx, actor);
  return changeCover(ctx, actor, courseId, null, meta);
}
