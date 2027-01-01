import type { AddInstructorRequest, AdminCourse } from "@lms/shared";
import type { RequestMeta } from "../../lib/request-meta.js";
import { writeAudit } from "../audit/index.js";
import { saveInvitation, sendSubjectsAdded, type AuthContext, type AuthInfo } from "../auth/index.js";
import { countWrite, getCourse } from "./admin.service.js";
import { conflict, live, lockCourse, notFound, type Tx } from "./course-view.js";

// Who may work in which subject (REQ-API-093, REQ-ADM-092).

const person = { id: true, name: true, email: true, role: true, deletedAt: true } as const;

/** Finds the instructor, or makes the account when the email is new. */
async function findOrCreate(ctx: AuthContext, actor: AuthInfo, tx: Tx, input: AddInstructorRequest, meta: RequestMeta) {
  if ("instructorId" in input) {
    const user = await tx.user.findFirst({ where: { id: input.instructorId, role: "INSTRUCTOR", ...live }, select: person });
    if (!user) throw notFound();
    return { user, sendInvitation: null };
  }
  const existing = await tx.user.findUnique({ where: { email: input.email }, select: person });
  if (existing) {
    if (existing.role !== "INSTRUCTOR" || existing.deletedAt) throw conflict("email_not_instructor");
    return { user: existing, sendInvitation: null };
  }
  const user = await tx.user.create({
    data: { name: input.name, email: input.email, role: "INSTRUCTOR", passwordHash: null },
    select: person,
  });
  await writeAudit(tx, { action: "USER_INVITED", actorId: actor.userId, targetId: user.id, meta, details: { role: "INSTRUCTOR" } });
  return { user, sendInvitation: await saveInvitation(ctx, tx, user) };
}

/**
 * Adds one instructor to the given subjects of a course. The account, its
 * invitation and the subjects are saved together or not at all; the email goes
 * out after that. Adding someone twice changes nothing.
 */
export async function addInstructor(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  input: AddInstructorRequest,
  meta: RequestMeta,
): Promise<AdminCourse> {
  await countWrite(ctx, actor);
  const subjectIds = [...new Set(input.subjectIds)];

  const save = () =>
    ctx.db.$transaction(async (tx) => {
      const now = ctx.now();
      await lockCourse(tx, courseId, now);
      const subjects = await tx.courseSubject.findMany({
        where: { id: { in: subjectIds }, courseId, ...live },
        orderBy: { position: "asc" },
        select: { id: true, name: true, _count: { select: { instructors: true } } },
      });
      if (subjects.length !== subjectIds.length) throw notFound();
      const { user, sendInvitation } = await findOrCreate(ctx, actor, tx, input, meta);
      const has = await tx.subjectInstructor.findMany({
        where: { instructorId: user.id, subjectId: { in: subjectIds } },
        select: { subjectId: true },
      });
      const already = new Set(has.map((h) => h.subjectId));
      const added = subjects.filter((s) => !already.has(s.id));
      if (added.some((s) => s._count.instructors >= ctx.env.SUBJECT_MAX_INSTRUCTORS)) throw conflict("limit_reached");
      await tx.subjectInstructor.createMany({
        data: added.map((s) => ({ subjectId: s.id, instructorId: user.id, addedById: actor.userId, addedAt: now })),
      });
      for (const s of added) {
        await writeAudit(tx, {
          action: "SUBJECT_INSTRUCTOR_ADDED",
          actorId: actor.userId,
          targetId: user.id,
          meta,
          details: { courseId, subjectId: s.id },
        });
      }
      return { user, sendInvitation, added: added.map((s) => s.name) };
    });

  let saved: Awaited<ReturnType<typeof save>>;
  try {
    saved = await save();
  } catch (error) {
    // Another admin made the account at the same moment: now it exists, so add that one.
    if (!(typeof error === "object" && error !== null && "code" in error && error.code === "P2002")) throw error;
    saved = await save();
  }

  const course = await getCourse(ctx, courseId);
  if (saved.sendInvitation) await saved.sendInvitation();
  else if (saved.added.length > 0) await sendSubjectsAdded(ctx, saved.user, course.title, saved.added);
  return course;
}

/** Ends the access to one subject at once: every instructor request checks it. The lessons stay. */
export async function removeInstructor(
  ctx: AuthContext,
  actor: AuthInfo,
  ref: { courseId: string; subjectId: string; instructorId: string },
  meta: RequestMeta,
): Promise<AdminCourse> {
  const { courseId, subjectId, instructorId } = ref;
  await countWrite(ctx, actor);
  await ctx.db.$transaction(async (tx) => {
    await lockCourse(tx, courseId, ctx.now());
    const removed = await tx.subjectInstructor.deleteMany({ where: { subjectId, instructorId, subject: { courseId, ...live } } });
    if (removed.count === 0) throw notFound();
    await writeAudit(tx, {
      action: "SUBJECT_INSTRUCTOR_REMOVED",
      actorId: actor.userId,
      targetId: instructorId,
      meta,
      details: { courseId, subjectId },
    });
  });
  return getCourse(ctx, courseId);
}
