import type { EnrollmentListQuery, EnrollmentView, EnrollRequest, Page } from "@lms/shared";
import { MINUTE } from "../../lib/rate-limit.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { endEnrollment, enrollStudent, notFound } from "./enrollment.service.js";

// Admin enrollment endpoints (REQ-API-024, REQ-ADM-024, 025).

const viewSelect = {
  id: true,
  enrolledAt: true,
  student: { select: { id: true, name: true, email: true } },
  course: { select: { id: true, title: true, status: true } },
} satisfies Prisma.EnrollmentSelect;

function toView(row: Prisma.EnrollmentGetPayload<{ select: typeof viewSelect }>): EnrollmentView {
  return { id: row.id, student: row.student, course: row.course, enrolledAt: row.enrolledAt.toISOString() };
}

/** Same per-admin write limit as the other admin writes (REQ-API-016). */
async function countWrite(ctx: AuthContext, actor: AuthInfo): Promise<void> {
  await ctx.limiter.hit({ name: "admin-write:user", max: ctx.env.ADMIN_WRITES_PER_MINUTE, windowMs: MINUTE }, actor.userId);
}

export async function listEnrollments(ctx: AuthContext, query: EnrollmentListQuery): Promise<Page<EnrollmentView>> {
  const where: Prisma.EnrollmentWhereInput = {
    status: "ACTIVE",
    student: { deletedAt: null },
    course: { deletedAt: null },
    ...(query.studentId ? { studentId: query.studentId } : {}),
    ...(query.courseId ? { courseId: query.courseId } : {}),
  };
  const [total, rows] = await Promise.all([
    ctx.db.enrollment.count({ where }),
    ctx.db.enrollment.findMany({
      where,
      select: viewSelect,
      orderBy: [{ enrolledAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { items: rows.map(toView), total, page: query.page, pageSize: query.pageSize };
}

export async function enroll(ctx: AuthContext, actor: AuthInfo, input: EnrollRequest, meta: RequestMeta): Promise<EnrollmentView> {
  await countWrite(ctx, actor);
  await ctx.db.$transaction((tx) =>
    enrollStudent(tx, { ...input, source: "ADMIN", actorId: actor.userId, now: ctx.now(), meta }),
  );
  const row = await ctx.db.enrollment.findUnique({
    where: { studentId_courseId: { studentId: input.studentId, courseId: input.courseId } },
    select: viewSelect,
  });
  if (!row) throw notFound();
  return toView(row);
}

export async function remove(ctx: AuthContext, actor: AuthInfo, enrollmentId: string, meta: RequestMeta): Promise<void> {
  await countWrite(ctx, actor);
  const row = await ctx.db.enrollment.findFirst({
    where: { id: enrollmentId, status: "ACTIVE" },
    select: { studentId: true, courseId: true },
  });
  if (!row) throw notFound();
  await ctx.db.$transaction((tx) => endEnrollment(tx, { ...row, actorId: actor.userId, now: ctx.now(), meta }));
}
