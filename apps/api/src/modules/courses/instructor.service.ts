import type {
  CourseDetail,
  CourseListItem,
  CreateCourseRequest,
  CreateLessonRequest,
  InstructorCourseListQuery,
  Page,
  SubmitProblem,
  UpdateCourseRequest,
  UpdateLessonRequest,
} from "@lms/shared";
import { SUBMITTABLE_STATUSES } from "@lms/shared";
import { HttpError } from "../../lib/errors.js";
import { MINUTE } from "../../lib/rate-limit.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AuditAction } from "../../generated/prisma/enums.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import {
  conflict,
  detailSelect,
  isSerializationFailure,
  listSelect,
  notFound,
  toDetail,
  toListItem,
} from "./course-view.js";

// Instructor course builder (REQ-API-020, REQ-INS-010 to 014). Ownership is
// part of every query: another instructor's course, section or lesson answers
// "not found", the same as a missing one. A section or lesson is only ever
// found together with the course it belongs to.

type Tx = Prisma.TransactionClient;

export class NotReadyError extends HttpError {
  constructor(readonly problems: SubmitProblem[]) {
    super(409, "not_ready");
  }
}

/** Counts one write against the instructor's limit (REQ-API-020). */
async function countWrite(ctx: AuthContext, actor: AuthInfo): Promise<void> {
  await ctx.limiter.hit(
    { name: "instructor-write:user", max: ctx.env.INSTRUCTOR_WRITES_PER_MINUTE, windowMs: MINUTE },
    actor.userId,
  );
}

/** Audit entry with IDs only: never course text or video IDs (REQ-API-022). */
async function audit(
  ctx: AuthContext,
  actor: AuthInfo,
  action: AuditAction,
  meta: RequestMeta,
  details: Record<string, string>,
): Promise<void> {
  await writeAudit(ctx.db, { action, actorId: actor.userId, meta, details });
}

const ownCourse = (actor: AuthInfo, courseId: string) => ({ id: courseId, instructorId: actor.userId, deletedAt: null });

async function loadDetail(ctx: AuthContext, db: Tx | AuthContext["db"], actor: AuthInfo, courseId: string): Promise<CourseDetail> {
  const row = await db.course.findFirst({ where: ownCourse(actor, courseId), select: detailSelect });
  if (!row) throw notFound();
  return toDetail(ctx, row, false);
}

/**
 * Starts every change to a course: checks ownership and that it is not in
 * review, and takes the course row lock (the update) so two requests on one
 * course run one after the other (REQ-API-020).
 */
async function lockForEdit(ctx: AuthContext, tx: Tx, actor: AuthInfo, courseId: string) {
  const touched = await tx.course.updateMany({
    where: { ...ownCourse(actor, courseId), status: { not: "IN_REVIEW" } },
    data: { updatedAt: ctx.now() },
  });
  if (touched.count === 1) return;
  const exists = await tx.course.findFirst({ where: ownCourse(actor, courseId), select: { id: true } });
  if (!exists) throw notFound();
  throw conflict("course_in_review");
}

/** Runs one change in a transaction, writes the audit entry, and returns the new course. */
async function change(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  meta: RequestMeta,
  action: AuditAction,
  work: (tx: Tx) => Promise<Record<string, string> | void>,
): Promise<CourseDetail> {
  await countWrite(ctx, actor);
  const details = await ctx.db.$transaction(async (tx) => {
    await lockForEdit(ctx, tx, actor, courseId);
    return (await work(tx)) ?? {};
  });
  await audit(ctx, actor, action, meta, { courseId, ...details });
  return loadDetail(ctx, ctx.db, actor, courseId);
}

// ---------------------------------------------------------------- courses (REQ-INS-010, 014)

export async function listCourses(
  ctx: AuthContext,
  actor: AuthInfo,
  query: InstructorCourseListQuery,
): Promise<Page<CourseListItem>> {
  const where: Prisma.CourseWhereInput = {
    instructorId: actor.userId,
    deletedAt: null,
    ...(query.status ? { status: query.status } : {}),
  };
  const [total, rows] = await Promise.all([
    ctx.db.course.count({ where }),
    ctx.db.course.findMany({
      where,
      select: listSelect,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { items: rows.map((r) => toListItem(ctx, r, false)), total, page: query.page, pageSize: query.pageSize };
}

export async function getCourse(ctx: AuthContext, actor: AuthInfo, courseId: string): Promise<CourseDetail> {
  return loadDetail(ctx, ctx.db, actor, courseId);
}

export async function createCourse(
  ctx: AuthContext,
  actor: AuthInfo,
  input: CreateCourseRequest,
  meta: RequestMeta,
): Promise<CourseDetail> {
  await countWrite(ctx, actor);
  const create = () =>
    ctx.db.$transaction(
      async (tx) => {
        const owned = await tx.course.count({ where: { instructorId: actor.userId, deletedAt: null } });
        if (owned >= ctx.env.INSTRUCTOR_MAX_COURSES) throw conflict("limit_reached");
        const now = ctx.now();
        return tx.course.create({
          data: { instructorId: actor.userId, ...input, createdAt: now, updatedAt: now },
          select: { id: true },
        });
      },
      // Two creates at once cannot both pass the limit check.
      { isolationLevel: "Serializable" },
    );
  let course: { id: string };
  try {
    course = await create();
  } catch (error) {
    if (!isSerializationFailure(error)) throw error;
    course = await create();
  }
  await audit(ctx, actor, "COURSE_CREATED", meta, { courseId: course.id });
  return loadDetail(ctx, ctx.db, actor, course.id);
}

export async function updateCourse(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  input: UpdateCourseRequest,
  meta: RequestMeta,
): Promise<CourseDetail> {
  return change(ctx, actor, courseId, meta, "COURSE_UPDATED", async (tx) => {
    const data: Prisma.CourseUpdateInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.summary !== undefined) data.summary = input.summary;
    if (input.description !== undefined) data.description = input.description;
    await tx.course.update({ where: { id: courseId }, data });
  });
}

export async function deleteCourse(ctx: AuthContext, actor: AuthInfo, courseId: string, meta: RequestMeta): Promise<void> {
  await countWrite(ctx, actor);
  const now = ctx.now();
  // Only a course that was never published, and is not in review (REQ-INS-014).
  const deleted = await ctx.db.course.updateMany({
    where: { ...ownCourse(actor, courseId), firstPublishedAt: null, status: { not: "IN_REVIEW" } },
    data: { deletedAt: now, updatedAt: now },
  });
  if (deleted.count === 0) {
    const exists = await ctx.db.course.findFirst({ where: ownCourse(actor, courseId), select: { status: true } });
    if (!exists) throw notFound();
    throw conflict(exists.status === "IN_REVIEW" ? "course_in_review" : "was_published");
  }
  await audit(ctx, actor, "COURSE_DELETED", meta, { courseId });
}

// ---------------------------------------------------------------- review (REQ-INS-013)

function problemsOf(course: CourseDetail): SubmitProblem[] {
  const problems: SubmitProblem[] = [];
  if (course.sections.length === 0) problems.push("no_sections");
  if (course.lessonCount === 0) problems.push("no_lessons");
  if (course.sections.some((s) => s.lessons.some((l) => l.videoId === null))) problems.push("lesson_without_video");
  return problems;
}

export async function submitCourse(ctx: AuthContext, actor: AuthInfo, courseId: string, meta: RequestMeta): Promise<CourseDetail> {
  await countWrite(ctx, actor);
  await ctx.db.$transaction(async (tx) => {
    // The status check and the row lock are one statement: two submits cannot both win.
    const locked = await tx.course.updateMany({
      where: { ...ownCourse(actor, courseId), status: { in: [...SUBMITTABLE_STATUSES] } },
      data: { updatedAt: ctx.now() },
    });
    if (locked.count === 0) {
      const exists = await tx.course.findFirst({ where: ownCourse(actor, courseId), select: { id: true } });
      throw exists ? conflict("invalid_status") : notFound();
    }
    const problems = problemsOf(await loadDetail(ctx, tx, actor, courseId));
    if (problems.length > 0) throw new NotReadyError(problems);
    await tx.course.update({ where: { id: courseId }, data: { status: "IN_REVIEW", reviewReason: null } });
  });
  await audit(ctx, actor, "COURSE_SUBMITTED", meta, { courseId });
  return loadDetail(ctx, ctx.db, actor, courseId);
}

export async function cancelSubmission(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  meta: RequestMeta,
): Promise<CourseDetail> {
  await countWrite(ctx, actor);
  const done = await ctx.db.course.updateMany({
    where: { ...ownCourse(actor, courseId), status: "IN_REVIEW" },
    data: { status: "DRAFT", updatedAt: ctx.now() },
  });
  if (done.count === 0) {
    const exists = await ctx.db.course.findFirst({ where: ownCourse(actor, courseId), select: { id: true } });
    throw exists ? conflict("invalid_status") : notFound();
  }
  await audit(ctx, actor, "COURSE_SUBMISSION_CANCELLED", meta, { courseId });
  return loadDetail(ctx, ctx.db, actor, courseId);
}

// ---------------------------------------------------------------- sections (REQ-INS-011)

async function liveSection(tx: Tx, courseId: string, sectionId: string) {
  const section = await tx.courseSection.findFirst({ where: { id: sectionId, courseId, deletedAt: null }, select: { id: true } });
  if (!section) throw notFound();
  return section;
}

export async function createSection(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  title: string,
  meta: RequestMeta,
): Promise<CourseDetail> {
  return change(ctx, actor, courseId, meta, "SECTION_CREATED", async (tx) => {
    const live = { courseId, deletedAt: null };
    const count = await tx.courseSection.count({ where: live });
    if (count >= ctx.env.COURSE_MAX_SECTIONS) throw conflict("limit_reached");
    const max = await tx.courseSection.aggregate({ where: live, _max: { position: true } });
    const section = await tx.courseSection.create({
      data: { courseId, title, position: (max._max.position ?? -1) + 1 },
      select: { id: true },
    });
    return { sectionId: section.id };
  });
}

export async function renameSection(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  sectionId: string,
  title: string,
  meta: RequestMeta,
): Promise<CourseDetail> {
  return change(ctx, actor, courseId, meta, "SECTION_UPDATED", async (tx) => {
    await liveSection(tx, courseId, sectionId);
    await tx.courseSection.update({ where: { id: sectionId }, data: { title } });
    return { sectionId };
  });
}

export async function deleteSection(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  sectionId: string,
  meta: RequestMeta,
): Promise<CourseDetail> {
  return change(ctx, actor, courseId, meta, "SECTION_DELETED", async (tx) => {
    await liveSection(tx, courseId, sectionId);
    const now = ctx.now();
    // The section's lessons go with it.
    await tx.lesson.updateMany({ where: { sectionId, deletedAt: null }, data: { deletedAt: now } });
    await tx.courseSection.update({ where: { id: sectionId }, data: { deletedAt: now } });
    return { sectionId };
  });
}

/** The new order must name exactly the current IDs, each once. */
function assertSameSet(current: string[], wanted: string[]): void {
  const set = new Set(wanted);
  if (set.size !== wanted.length || set.size !== current.length || !current.every((id) => set.has(id))) {
    throw new HttpError(400, "invalid_order");
  }
}

export async function reorderSections(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  sectionIds: string[],
  meta: RequestMeta,
): Promise<CourseDetail> {
  return change(ctx, actor, courseId, meta, "SECTIONS_REORDERED", async (tx) => {
    const current = await tx.courseSection.findMany({ where: { courseId, deletedAt: null }, select: { id: true } });
    assertSameSet(
      current.map((s) => s.id),
      sectionIds,
    );
    for (const [position, id] of sectionIds.entries()) {
      await tx.courseSection.update({ where: { id }, data: { position } });
    }
  });
}

// ---------------------------------------------------------------- lessons (REQ-INS-011, 012)

async function nextLessonPosition(tx: Tx, sectionId: string): Promise<number> {
  const max = await tx.lesson.aggregate({ where: { sectionId, deletedAt: null }, _max: { position: true } });
  return (max._max.position ?? -1) + 1;
}

export async function createLesson(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  sectionId: string,
  input: CreateLessonRequest,
  meta: RequestMeta,
): Promise<CourseDetail> {
  return change(ctx, actor, courseId, meta, "LESSON_CREATED", async (tx) => {
    await liveSection(tx, courseId, sectionId);
    const count = await tx.lesson.count({ where: { courseId, deletedAt: null } });
    if (count >= ctx.env.COURSE_MAX_LESSONS) throw conflict("limit_reached");
    const lesson = await tx.lesson.create({
      data: {
        courseId,
        sectionId,
        title: input.title,
        youtubeVideoId: input.video,
        notes: input.notes,
        position: await nextLessonPosition(tx, sectionId),
      },
      select: { id: true },
    });
    return { sectionId, lessonId: lesson.id };
  });
}

async function liveLesson(tx: Tx, courseId: string, lessonId: string) {
  const lesson = await tx.lesson.findFirst({
    where: { id: lessonId, courseId, deletedAt: null },
    select: { id: true, sectionId: true },
  });
  if (!lesson) throw notFound();
  return lesson;
}

export async function updateLesson(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  lessonId: string,
  input: UpdateLessonRequest,
  meta: RequestMeta,
): Promise<CourseDetail> {
  return change(ctx, actor, courseId, meta, "LESSON_UPDATED", async (tx) => {
    const lesson = await liveLesson(tx, courseId, lessonId);
    const data: Prisma.LessonUncheckedUpdateInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.notes !== undefined) data.notes = input.notes;
    if (input.video !== undefined) data.youtubeVideoId = input.video;
    if (input.sectionId !== undefined && input.sectionId !== lesson.sectionId) {
      // Moving: only to another live section of the same course, at its end.
      await liveSection(tx, courseId, input.sectionId);
      data.sectionId = input.sectionId;
      data.position = await nextLessonPosition(tx, input.sectionId);
    }
    await tx.lesson.update({ where: { id: lessonId }, data });
    return { lessonId };
  });
}

export async function deleteLesson(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  lessonId: string,
  meta: RequestMeta,
): Promise<CourseDetail> {
  return change(ctx, actor, courseId, meta, "LESSON_DELETED", async (tx) => {
    await liveLesson(tx, courseId, lessonId);
    await tx.lesson.update({ where: { id: lessonId }, data: { deletedAt: ctx.now() } });
    return { lessonId };
  });
}

export async function reorderLessons(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  sectionId: string,
  lessonIds: string[],
  meta: RequestMeta,
): Promise<CourseDetail> {
  return change(ctx, actor, courseId, meta, "LESSONS_REORDERED", async (tx) => {
    await liveSection(tx, courseId, sectionId);
    const current = await tx.lesson.findMany({ where: { sectionId, deletedAt: null }, select: { id: true } });
    assertSameSet(
      current.map((l) => l.id),
      lessonIds,
    );
    for (const [position, id] of lessonIds.entries()) {
      await tx.lesson.update({ where: { id }, data: { position } });
    }
    return { sectionId };
  });
}
