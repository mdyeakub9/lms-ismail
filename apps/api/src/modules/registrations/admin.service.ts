import type { AdminRegistration, Page, RegistrationListQuery } from "@lms/shared";
import { HttpError } from "../../lib/errors.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { countAdminWrite } from "./settings.service.js";

// Paid registrations for the admins (REQ-API-083, REQ-ADM-081).

const notFound = () => new HttpError(404, "not_found");

const select = {
  id: true,
  status: true,
  createdAt: true,
  student: { select: { id: true, name: true, email: true } },
  payment: { select: { id: true, amountMinor: true, currency: true, decidedAt: true } },
} satisfies Prisma.RegistrationSelect;

function toAdminRegistration(row: Prisma.RegistrationGetPayload<{ select: typeof select }>): AdminRegistration {
  const { decidedAt, ...payment } = row.payment;
  return {
    id: row.id,
    status: row.status,
    student: row.student,
    payment: { ...payment, paidAt: decidedAt?.toISOString() ?? null },
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listRegistrations(ctx: AuthContext, query: RegistrationListQuery): Promise<Page<AdminRegistration>> {
  const q = query.q;
  const where: Prisma.RegistrationWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(q
      ? { student: { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q.toLowerCase() } }] } }
      : {}),
  };
  const [total, rows] = await Promise.all([
    ctx.db.registration.count({ where }),
    ctx.db.registration.findMany({
      where,
      select,
      // The database sorts the status in the order IN_PROGRESS, DONE, CANCELLED.
      orderBy: [{ status: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { items: rows.map(toAdminRegistration), total, page: query.page, pageSize: query.pageSize };
}

export async function getRegistration(ctx: AuthContext, id: string): Promise<AdminRegistration> {
  const row = await ctx.db.registration.findUnique({ where: { id }, select });
  if (!row) throw notFound();
  return toAdminRegistration(row);
}

const STEPS = {
  done: { from: "IN_PROGRESS", to: "DONE", action: "REGISTRATION_DONE" },
  reopen: { from: "DONE", to: "IN_PROGRESS", action: "REGISTRATION_REOPENED" },
} as const;

/** Marks a registration as done, or sets it back to in progress. */
export async function changeStatus(
  ctx: AuthContext,
  actor: AuthInfo,
  id: string,
  step: keyof typeof STEPS,
  meta: RequestMeta,
): Promise<AdminRegistration> {
  await countAdminWrite(ctx, actor);
  const { student } = await getRegistration(ctx, id);
  const { from, to, action } = STEPS[step];
  await ctx.db.$transaction(async (tx) => {
    // The status check is part of the update: a refund at the same moment cannot be undone by this.
    const changed = await tx.registration.updateMany({ where: { id, status: from }, data: { status: to } });
    if (changed.count === 0) throw new HttpError(409, "invalid_status");
    await writeAudit(tx, { action, actorId: actor.userId, targetId: student.id, meta, details: { registrationId: id } });
  });
  return getRegistration(ctx, id);
}
