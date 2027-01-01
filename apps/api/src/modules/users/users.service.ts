import type {
  AccountStatus,
  AuditLogEntry,
  AuditLogQuery,
  AuditPerson,
  CreateUserRequest,
  DashboardDay,
  DashboardResponse,
  ImportErrorResponse,
  ImportResponse,
  ListUsersQuery,
  ManagedRole,
  ManagedUser,
  Page,
} from "@lms/shared";
import { AUDIT_PAGE_SIZE, DASHBOARD_TREND_DAYS } from "@lms/shared";
import { HttpError } from "../../lib/errors.js";
import { beforeLastDays, dayFormatter, lastDays } from "../../lib/local-days.js";
import { HOUR, MINUTE } from "../../lib/rate-limit.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Role } from "../../generated/prisma/enums.js";
import { writeAudit } from "../audit/index.js";
import { courseCounts } from "../courses/index.js";
import { incomeByDay, paymentTotals } from "../payments/index.js";
import { sendInvitation, type AuthContext, type AuthInfo } from "../auth/index.js";
import { parseStudentCsv } from "./csv.js";

// Admin user management (REQ-API-016 to 018). Who may act on whom is decided
// here, on the server, for every request: the portal only hides what this
// already refuses.

export const notFound = () => new HttpError(404, "not_found");
export const conflict = (code: string) => new HttpError(409, code);

/** Roles the acting admin may see and change. Never SUPER_ADMIN, never themselves. */
export function manageableRoles(actorRole: Role): ManagedRole[] {
  if (actorRole === "SUPER_ADMIN") return ["STUDENT", "INSTRUCTOR", "ADMIN"];
  if (actorRole === "ADMIN") return ["STUDENT", "INSTRUCTOR"];
  return [];
}

function assertManageableRole(actor: AuthInfo, role: ManagedRole): void {
  // Same answer as a missing user, so a lower admin learns nothing.
  if (!manageableRoles(actor.role).includes(role)) throw notFound();
}

/** Counts one write against the acting admin's limit (REQ-API-016). */
async function countWrite(ctx: AuthContext, actor: AuthInfo): Promise<void> {
  await ctx.limiter.hit({ name: "admin-write:user", max: ctx.env.ADMIN_WRITES_PER_MINUTE, windowMs: MINUTE }, actor.userId);
}

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  passwordHash: true,
  emailVerifiedAt: true,
  totpEnabledAt: true,
  createdAt: true,
} as const;

type SelectedUser = Prisma.UserGetPayload<{ select: typeof userSelect }>;

function statusOf(user: { status: "ACTIVE" | "BLOCKED"; passwordHash: string | null }): AccountStatus {
  if (user.status === "BLOCKED") return "blocked";
  return user.passwordHash === null ? "invited" : "active";
}

/** Only the fields the screens need: never hashes, TOTP data, tokens or lockout counters. */
function toManagedUser(user: SelectedUser): ManagedUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as ManagedRole,
    status: statusOf(user),
    emailVerified: user.emailVerifiedAt !== null,
    twoFactorEnabled: user.totpEnabledAt !== null,
    createdAt: user.createdAt.toISOString(),
  };
}

function statusWhere(status: AccountStatus | undefined): Prisma.UserWhereInput {
  if (status === "blocked") return { status: "BLOCKED" };
  if (status === "invited") return { status: "ACTIVE", passwordHash: null };
  if (status === "active") return { status: "ACTIVE", passwordHash: { not: null } };
  return {};
}

/** Loads a user the actor may manage, or answers "not found" (no IDOR). */
async function loadManageable(ctx: AuthContext, actor: AuthInfo, id: string): Promise<SelectedUser> {
  const user = await ctx.db.user.findFirst({
    where: { id, deletedAt: null, role: { in: manageableRoles(actor.role) }, NOT: { id: actor.userId } },
    select: userSelect,
  });
  if (!user) throw notFound();
  return user;
}

// ---------------------------------------------------------------- dashboard (REQ-ADM-014, 021)

export async function dashboard(ctx: AuthContext): Promise<DashboardResponse> {
  const count = (role: Role, status: AccountStatus) =>
    ctx.db.user.count({ where: { role, deletedAt: null, ...statusWhere(status) } });
  const [sa, sb, si, ia, ib, ii, courses, payments, trend] = await Promise.all([
    count("STUDENT", "active"),
    count("STUDENT", "blocked"),
    count("STUDENT", "invited"),
    count("INSTRUCTOR", "active"),
    count("INSTRUCTOR", "blocked"),
    count("INSTRUCTOR", "invited"),
    courseCounts(ctx.db),
    paymentTotals(ctx),
    dashboardTrend(ctx),
  ]);
  return {
    students: { active: sa, blocked: sb, invited: si },
    instructors: { active: ia, blocked: ib, invited: ii },
    courses,
    payments,
    trend,
  };
}

/** Income and new student accounts of each of the last 30 days, in the site's time zone (REQ-API-028). */
async function dashboardTrend(ctx: AuthContext): Promise<DashboardDay[]> {
  const now = ctx.now();
  const [income, students] = await Promise.all([
    incomeByDay(ctx, DASHBOARD_TREND_DAYS),
    ctx.db.user.findMany({
      where: { role: "STUDENT", deletedAt: null, createdAt: { gte: beforeLastDays(now, DASHBOARD_TREND_DAYS) } },
      select: { createdAt: true },
    }),
  ]);
  const dayOf = dayFormatter(ctx.env.PAYMENT_TIME_ZONE);
  const created = new Map<string, number>();
  for (const { createdAt } of students) {
    const day = dayOf(createdAt);
    created.set(day, (created.get(day) ?? 0) + 1);
  }
  return lastDays(now, ctx.env.PAYMENT_TIME_ZONE, DASHBOARD_TREND_DAYS).map((date) => ({
    date,
    incomeMinor: income.get(date) ?? 0,
    newStudents: created.get(date) ?? 0,
  }));
}

// ---------------------------------------------------------------- lists (REQ-ADM-015, 018)

export async function listUsers(ctx: AuthContext, actor: AuthInfo, query: ListUsersQuery): Promise<Page<ManagedUser>> {
  assertManageableRole(actor, query.role);
  const q = query.q?.trim();
  const where: Prisma.UserWhereInput = {
    role: query.role,
    deletedAt: null,
    NOT: { id: actor.userId },
    ...statusWhere(query.status),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q.toLowerCase() } },
          ],
        }
      : {}),
  };
  const [total, users] = await Promise.all([
    ctx.db.user.count({ where }),
    ctx.db.user.findMany({
      where,
      select: userSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { items: users.map(toManagedUser), total, page: query.page, pageSize: query.pageSize };
}

export async function getUser(ctx: AuthContext, actor: AuthInfo, id: string): Promise<ManagedUser> {
  return toManagedUser(await loadManageable(ctx, actor, id));
}

// ---------------------------------------------------------------- invitations (REQ-ADM-016, REQ-API-017)

export async function createUser(
  ctx: AuthContext,
  actor: AuthInfo,
  input: CreateUserRequest,
  meta: RequestMeta,
): Promise<ManagedUser> {
  assertManageableRole(actor, input.role);
  await countWrite(ctx, actor);
  let user: SelectedUser;
  try {
    user = await ctx.db.user.create({
      data: { name: input.name, email: input.email, role: input.role, passwordHash: null },
      select: userSelect,
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw conflict("email_taken");
    }
    throw error;
  }
  await writeAudit(ctx.db, { action: "USER_INVITED", actorId: actor.userId, targetId: user.id, meta, details: { role: input.role } });
  await sendInvitation(ctx, user);
  return toManagedUser(user);
}

export async function resendInvite(ctx: AuthContext, actor: AuthInfo, id: string, meta: RequestMeta): Promise<void> {
  const user = await loadManageable(ctx, actor, id);
  if (statusOf(user) !== "invited") throw conflict("not_invited");
  await countWrite(ctx, actor);
  await writeAudit(ctx.db, { action: "INVITE_RESENT", actorId: actor.userId, targetId: user.id, meta });
  await sendInvitation(ctx, user);
}

// ---------------------------------------------------------------- block (REQ-ADM-019)

export async function setBlocked(
  ctx: AuthContext,
  actor: AuthInfo,
  id: string,
  blocked: boolean,
  reason: string | undefined,
  meta: RequestMeta,
): Promise<ManagedUser> {
  const user = await loadManageable(ctx, actor, id);
  await countWrite(ctx, actor);
  const now = ctx.now();
  const [updated] = await ctx.db.$transaction([
    ctx.db.user.update({
      where: { id: user.id },
      // Unblock also clears a running lockout.
      data: blocked ? { status: "BLOCKED" } : { status: "ACTIVE", failedLoginCount: 0, lockedUntil: null },
      select: userSelect,
    }),
    // Blocking ends every login at once, in the same transaction.
    ...(blocked
      ? [
          ctx.db.userSession.updateMany({
            where: { userId: user.id, revokedAt: null },
            data: { revokedAt: now, revokeReason: "blocked" },
          }),
        ]
      : []),
  ]);
  await writeAudit(ctx.db, {
    action: blocked ? "USER_BLOCKED" : "USER_UNBLOCKED",
    actorId: actor.userId,
    targetId: user.id,
    meta,
    ...(reason ? { details: { reason } } : {}),
  });
  return toManagedUser(updated);
}

// ---------------------------------------------------------------- CSV import (REQ-ADM-017, REQ-API-018)

export type ImportOutcome = { ok: true; result: ImportResponse } | { ok: false; error: ImportErrorResponse };

export async function importStudents(
  ctx: AuthContext,
  actor: AuthInfo,
  csv: string,
  meta: RequestMeta,
): Promise<ImportOutcome> {
  await ctx.limiter.hit({ name: "admin-import:user", max: ctx.env.IMPORT_PER_HOUR, windowMs: HOUR }, actor.userId);
  const parsed = parseStudentCsv(csv, ctx.env.IMPORT_MAX_ROWS);
  if (!parsed.ok) return { ok: false, error: { error: "invalid_rows", rows: parsed.errors } };

  const skipped: ImportResponse["skipped"] = [];
  const seen = new Set<string>();
  const unique = parsed.rows.filter((row) => {
    if (seen.has(row.email)) {
      skipped.push({ line: row.line, email: row.email, reason: "duplicate" });
      return false;
    }
    seen.add(row.email);
    return true;
  });

  const created = await ctx.db.$transaction(async (tx) => {
    // Any account with the email (also soft-deleted ones) keeps it: skip.
    const existing = await tx.user.findMany({
      where: { email: { in: unique.map((r) => r.email) } },
      select: { email: true },
    });
    const taken = new Set(existing.map((u) => u.email));
    const fresh = unique.filter((row) => {
      if (!taken.has(row.email)) return true;
      skipped.push({ line: row.line, email: row.email, reason: "exists" });
      return false;
    });
    if (fresh.length === 0) return [];
    return tx.user.createManyAndReturn({
      data: fresh.map((row) => ({ name: row.name, email: row.email, role: "STUDENT" as const, passwordHash: null })),
      select: { id: true, name: true, email: true, role: true },
    });
  });

  await writeAudit(ctx.db, {
    action: "STUDENTS_IMPORTED",
    actorId: actor.userId,
    meta,
    details: { created: created.length, skipped: skipped.length },
  });

  // Emails go out after the transaction; a failed email does not undo the
  // import, and the admin can re-send the invite (REQ-API-018).
  for (const user of created) {
    try {
      await sendInvitation(ctx, user);
    } catch {
      console.error("invitation failed");
    }
  }

  skipped.sort((a, b) => a.line - b.line);
  return { ok: true, result: { created: created.length, skipped } };
}

// ---------------------------------------------------------------- audit log (REQ-ADM-020)

export async function listAuditLogs(ctx: AuthContext, query: AuditLogQuery): Promise<Page<AuditLogEntry>> {
  const where: Prisma.AuditLogWhereInput = {
    ...(query.action ? { action: query.action } : {}),
    ...(query.userId ? { OR: [{ actorId: query.userId }, { targetId: query.userId }] } : {}),
    ...(query.from || query.to
      ? {
          createdAt: {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          },
        }
      : {}),
  };
  const [total, entries] = await Promise.all([
    ctx.db.auditLog.count({ where }),
    ctx.db.auditLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * AUDIT_PAGE_SIZE,
      take: AUDIT_PAGE_SIZE,
    }),
  ]);

  const ids = new Set<string>();
  for (const e of entries) {
    if (e.actorId) ids.add(e.actorId);
    if (e.targetId) ids.add(e.targetId);
  }
  const people = await ctx.db.user.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, name: true, email: true },
  });
  const byId = new Map<string, AuditPerson>(people.map((p) => [p.id, p]));
  const person = (id: string | null): AuditPerson | null => (id ? (byId.get(id) ?? { id, name: "", email: "" }) : null);

  return {
    items: entries.map((e) => ({
      id: e.id,
      action: e.action,
      actor: person(e.actorId),
      target: person(e.targetId),
      ip: e.ip,
      userAgent: e.userAgent,
      details: (e.meta as AuditLogEntry["details"]) ?? null,
      createdAt: e.createdAt.toISOString(),
    })),
    total,
    page: query.page,
    pageSize: AUDIT_PAGE_SIZE,
  };
}
