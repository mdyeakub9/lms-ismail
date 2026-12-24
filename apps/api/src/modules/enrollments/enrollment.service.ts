import type { Db } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { EnrollmentSource } from "../../generated/prisma/enums.js";
import { writeAudit } from "../audit/index.js";

// The one place that gives and ends course access (REQ-API-024). Both
// functions run inside the caller's transaction, so another module can change
// its own data and the enrollment together, and both are safe to repeat.

export type Tx = Prisma.TransactionClient;

export const notFound = () => new HttpError(404, "not_found");

export interface EnrollInput {
  studentId: string;
  courseId: string;
  source: EnrollmentSource;
  /** The person who did it, for the audit log; null when no person did. */
  actorId: string | null;
  now: Date;
  meta?: RequestMeta;
}

/**
 * Gives a student access to a published course. Returns false when the student
 * already had access (nothing changes then). Throws "not_found" for anything
 * that is not a live student account or course, and "course_not_published".
 */
export async function enrollStudent(tx: Tx, input: EnrollInput): Promise<boolean> {
  const { studentId, courseId, source, actorId, now } = input;
  const [student, course] = [
    await tx.user.findFirst({ where: { id: studentId, role: "STUDENT", deletedAt: null }, select: { id: true } }),
    await tx.course.findFirst({ where: { id: courseId, deletedAt: null }, select: { status: true } }),
  ];
  if (!student || !course) throw notFound();
  if (course.status !== "PUBLISHED") throw new HttpError(409, "course_not_published");

  const access = { status: "ACTIVE", source, enrolledById: actorId, enrolledAt: now, removedAt: null } as const;
  // Both steps are single statements, so two requests at once cannot both report a change.
  const again = await tx.enrollment.updateMany({ where: { studentId, courseId, status: "REMOVED" }, data: access });
  if (again.count === 0) {
    const created = await tx.enrollment.createMany({ data: [{ studentId, courseId, ...access }], skipDuplicates: true });
    if (created.count === 0) return false;
  }
  await writeAudit(tx, {
    action: "STUDENT_ENROLLED",
    actorId,
    targetId: studentId,
    ...(input.meta ? { meta: input.meta } : {}),
    details: { courseId, source },
  });
  return true;
}

/** Ends a student's access. Returns false when there was none. Progress is kept (REQ-ADM-024). */
export async function endEnrollment(tx: Tx, input: Omit<EnrollInput, "source">): Promise<boolean> {
  const { studentId, courseId, actorId, now } = input;
  const ended = await tx.enrollment.updateMany({
    where: { studentId, courseId, status: "ACTIVE" },
    data: { status: "REMOVED", removedAt: now },
  });
  if (ended.count === 0) return false;
  await writeAudit(tx, {
    action: "ENROLLMENT_REMOVED",
    actorId,
    targetId: studentId,
    ...(input.meta ? { meta: input.meta } : {}),
    details: { courseId },
  });
  return true;
}

/** True when the student has access to the course now. */
export async function isEnrolled(db: Db | Tx, studentId: string, courseId: string): Promise<boolean> {
  return (await db.enrollment.count({ where: { studentId, courseId, status: "ACTIVE" } })) > 0;
}
