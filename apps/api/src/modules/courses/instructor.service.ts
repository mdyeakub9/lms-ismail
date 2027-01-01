import type {
  CreateLessonRequest,
  InstructorCourse,
  InstructorCourseListItem,
  InstructorCourseListQuery,
  Page,
  ReorderRequest,
  SubjectDetail,
  UpdateLessonRequest,
} from "@lms/shared";
import { MINUTE } from "../../lib/rate-limit.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AuditAction } from "../../generated/prisma/enums.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { assertReorder, conflict, live, loadSubject, loadSubjects, lockCourse, notFound, ordered, type Tx } from "./course-view.js";
import { coverUrl } from "./cover.js";

// Instructor course builder (REQ-API-020, 093, REQ-INS-010 to 012, 090, 091).
// An instructor works only in the subjects an admin added them to. That check
// is part of every query: anything else, also another subject of the same
// course, answers "not found", the same as a missing one.

/** Where a request points: a subject, always together with its course. */
export interface SubjectRef {
  courseId: string;
  subjectId: string;
}

/** The one access rule for instructors. */
const assigned = (actor: AuthInfo) => ({ ...live, instructors: { some: { instructorId: actor.userId } } }) satisfies Prisma.CourseSubjectWhereInput;

const ownSubject = (actor: AuthInfo, ref: SubjectRef) =>
  ({ id: ref.subjectId, courseId: ref.courseId, course: live, ...assigned(actor) }) satisfies Prisma.CourseSubjectWhereInput;

/** Runs one change in a transaction, writes the audit entry (IDs only, REQ-API-022), and returns the new subject. */
async function change(
  ctx: AuthContext,
  actor: AuthInfo,
  ref: SubjectRef,
  meta: RequestMeta,
  action: AuditAction,
  work: (tx: Tx) => Promise<Record<string, string> | void>,
): Promise<SubjectDetail> {
  await ctx.limiter.hit(
    { name: "instructor-write:user", max: ctx.env.INSTRUCTOR_WRITES_PER_MINUTE, windowMs: MINUTE },
    actor.userId,
  );
  const details = await ctx.db.$transaction(async (tx) => {
    await lockCourse(tx, ref.courseId, ctx.now());
    // After the lock, so a removal by an admin that came first counts.
    const own = await tx.courseSubject.findFirst({ where: ownSubject(actor, ref), select: { id: true } });
    if (!own) throw notFound();
    return (await work(tx)) ?? {};
  });
  await writeAudit(ctx.db, { action, actorId: actor.userId, meta, details: { ...ref, ...details } });
  return getSubject(ctx, actor, ref);
}

// ---------------------------------------------------------------- reading (REQ-INS-010, 090)

export async function listCourses(
  ctx: AuthContext,
  actor: AuthInfo,
  query: InstructorCourseListQuery,
): Promise<Page<InstructorCourseListItem>> {
  const where: Prisma.CourseWhereInput = {
    ...live,
    subjects: { some: assigned(actor) },
    ...(query.status ? { status: query.status } : {}),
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
        subjects: {
          where: assigned(actor),
          orderBy: [...ordered],
          select: { name: true, sections: { where: live, select: { _count: { select: { lessons: { where: live } } } } } },
        },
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
    subjects: c.subjects.map((s) => s.name),
    lessonCount: c.subjects.flatMap((s) => s.sections).reduce((n, s) => n + s._count.lessons, 0),
    updatedAt: c.updatedAt.toISOString(),
  }));
  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function getCourse(ctx: AuthContext, actor: AuthInfo, courseId: string): Promise<InstructorCourse> {
  const row = await ctx.db.course.findFirst({
    where: { id: courseId, ...live, subjects: { some: assigned(actor) } },
    select: {
      id: true,
      title: true,
      coverKey: true,
      summary: true,
      description: true,
      status: true,
      updatedAt: true,
      subjects: { where: { ...live, instructors: { none: { instructorId: actor.userId } } }, orderBy: [...ordered], select: { name: true } },
    },
  });
  if (!row) throw notFound();
  const { subjects: others, coverKey, ...course } = row;
  return {
    ...course,
    coverUrl: coverUrl(ctx, coverKey),
    updatedAt: course.updatedAt.toISOString(),
    subjects: await loadSubjects(ctx.db, { courseId, ...assigned(actor) }),
    otherSubjects: others.map((s) => s.name),
  };
}

export async function getSubject(ctx: AuthContext, actor: AuthInfo, ref: SubjectRef): Promise<SubjectDetail> {
  return loadSubject(ctx.db, ownSubject(actor, ref));
}

// ---------------------------------------------------------------- sections (REQ-INS-011)

async function liveSection(tx: Tx, ref: SubjectRef, sectionId: string) {
  const section = await tx.courseSection.findFirst({ where: { id: sectionId, ...ref, ...live }, select: { id: true } });
  if (!section) throw notFound();
  return section;
}

export async function createSection(
  ctx: AuthContext,
  actor: AuthInfo,
  ref: SubjectRef,
  title: string,
  meta: RequestMeta,
): Promise<SubjectDetail> {
  return change(ctx, actor, ref, meta, "SECTION_CREATED", async (tx) => {
    const where = { ...ref, ...live };
    const count = await tx.courseSection.count({ where });
    if (count >= ctx.env.SUBJECT_MAX_SECTIONS) throw conflict("limit_reached");
    const max = await tx.courseSection.aggregate({ where, _max: { position: true } });
    const section = await tx.courseSection.create({
      data: { ...ref, title, position: (max._max.position ?? -1) + 1 },
      select: { id: true },
    });
    return { sectionId: section.id };
  });
}

export async function renameSection(
  ctx: AuthContext,
  actor: AuthInfo,
  ref: SubjectRef,
  sectionId: string,
  title: string,
  meta: RequestMeta,
): Promise<SubjectDetail> {
  return change(ctx, actor, ref, meta, "SECTION_UPDATED", async (tx) => {
    await liveSection(tx, ref, sectionId);
    await tx.courseSection.update({ where: { id: sectionId }, data: { title } });
    return { sectionId };
  });
}

export async function deleteSection(
  ctx: AuthContext,
  actor: AuthInfo,
  ref: SubjectRef,
  sectionId: string,
  meta: RequestMeta,
): Promise<SubjectDetail> {
  return change(ctx, actor, ref, meta, "SECTION_DELETED", async (tx) => {
    await liveSection(tx, ref, sectionId);
    const now = ctx.now();
    // The section's lessons go with it.
    await tx.lesson.updateMany({ where: { sectionId, ...live }, data: { deletedAt: now } });
    await tx.courseSection.update({ where: { id: sectionId }, data: { deletedAt: now } });
    return { sectionId };
  });
}

export async function reorderSections(
  ctx: AuthContext,
  actor: AuthInfo,
  ref: SubjectRef,
  order: ReorderRequest,
  meta: RequestMeta,
): Promise<SubjectDetail> {
  return change(ctx, actor, ref, meta, "SECTIONS_REORDERED", async (tx) => {
    const current = await tx.courseSection.findMany({ where: { ...ref, ...live }, orderBy: [...ordered], select: { id: true } });
    assertReorder(current.map((s) => s.id), order.seenIds, order.ids);
    for (const [position, id] of order.ids.entries()) {
      await tx.courseSection.update({ where: { id }, data: { position } });
    }
  });
}

// ---------------------------------------------------------------- lessons (REQ-INS-011, 012)

async function nextLessonPosition(tx: Tx, sectionId: string): Promise<number> {
  const max = await tx.lesson.aggregate({ where: { sectionId, ...live }, _max: { position: true } });
  return (max._max.position ?? -1) + 1;
}

export async function createLesson(
  ctx: AuthContext,
  actor: AuthInfo,
  ref: SubjectRef,
  sectionId: string,
  input: CreateLessonRequest,
  meta: RequestMeta,
): Promise<SubjectDetail> {
  return change(ctx, actor, ref, meta, "LESSON_CREATED", async (tx) => {
    await liveSection(tx, ref, sectionId);
    const count = await tx.lesson.count({ where: { ...live, section: { subjectId: ref.subjectId } } });
    if (count >= ctx.env.SUBJECT_MAX_LESSONS) throw conflict("limit_reached");
    const lesson = await tx.lesson.create({
      data: {
        courseId: ref.courseId,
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

async function liveLesson(tx: Tx, ref: SubjectRef, lessonId: string) {
  const lesson = await tx.lesson.findFirst({
    where: { id: lessonId, courseId: ref.courseId, ...live, section: { subjectId: ref.subjectId, ...live } },
    select: { id: true, sectionId: true },
  });
  if (!lesson) throw notFound();
  return lesson;
}

export async function updateLesson(
  ctx: AuthContext,
  actor: AuthInfo,
  ref: SubjectRef,
  lessonId: string,
  input: UpdateLessonRequest,
  meta: RequestMeta,
): Promise<SubjectDetail> {
  return change(ctx, actor, ref, meta, "LESSON_UPDATED", async (tx) => {
    const lesson = await liveLesson(tx, ref, lessonId);
    const data: Prisma.LessonUncheckedUpdateInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.notes !== undefined) data.notes = input.notes;
    if (input.video !== undefined) data.youtubeVideoId = input.video;
    if (input.sectionId !== undefined && input.sectionId !== lesson.sectionId) {
      // Moving: only to another live section of the same subject, at its end.
      await liveSection(tx, ref, input.sectionId);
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
  ref: SubjectRef,
  lessonId: string,
  meta: RequestMeta,
): Promise<SubjectDetail> {
  return change(ctx, actor, ref, meta, "LESSON_DELETED", async (tx) => {
    await liveLesson(tx, ref, lessonId);
    await tx.lesson.update({ where: { id: lessonId }, data: { deletedAt: ctx.now() } });
    return { lessonId };
  });
}

export async function reorderLessons(
  ctx: AuthContext,
  actor: AuthInfo,
  ref: SubjectRef,
  sectionId: string,
  order: ReorderRequest,
  meta: RequestMeta,
): Promise<SubjectDetail> {
  return change(ctx, actor, ref, meta, "LESSONS_REORDERED", async (tx) => {
    await liveSection(tx, ref, sectionId);
    const current = await tx.lesson.findMany({ where: { sectionId, ...live }, orderBy: [...ordered], select: { id: true } });
    assertReorder(current.map((l) => l.id), order.seenIds, order.ids);
    for (const [position, id] of order.ids.entries()) {
      await tx.lesson.update({ where: { id }, data: { position } });
    }
    return { sectionId };
  });
}
