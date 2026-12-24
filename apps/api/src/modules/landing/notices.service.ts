import type { AdminNotice, NoticeListQuery, NoticeRequest, Page, PublicNotice } from "@lms/shared";
import type { Notice } from "../../generated/prisma/client.js";
import type { AuditAction } from "../../generated/prisma/enums.js";
import { HttpError } from "../../lib/errors.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { countWrite } from "./write-limit.js";

// Notices on the public website (REQ-API-030 to 032, REQ-ADM-031).

const notFound = () => new HttpError(404, "not_found");

const toAdmin = (n: Notice): AdminNotice => ({
  id: n.id,
  title: n.title,
  body: n.body,
  publishedAt: n.publishedAt?.toISOString() ?? null,
  createdAt: n.createdAt.toISOString(),
  updatedAt: n.updatedAt.toISOString(),
});

/** Audit entry with the notice ID only, never its text (REQ-API-031). */
const audit = (ctx: AuthContext, actor: AuthInfo, action: AuditAction, noticeId: string, meta: RequestMeta) =>
  writeAudit(ctx.db, { action, actorId: actor.userId, meta, details: { noticeId } });

export async function listNotices(ctx: AuthContext, query: NoticeListQuery): Promise<Page<AdminNotice>> {
  const where = { deletedAt: null };
  const [total, rows] = await Promise.all([
    ctx.db.notice.count({ where }),
    ctx.db.notice.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { items: rows.map(toAdmin), total, page: query.page, pageSize: query.pageSize };
}

export async function getNotice(ctx: AuthContext, noticeId: string): Promise<AdminNotice> {
  const row = await ctx.db.notice.findFirst({ where: { id: noticeId, deletedAt: null } });
  if (!row) throw notFound();
  return toAdmin(row);
}

export async function createNotice(ctx: AuthContext, actor: AuthInfo, input: NoticeRequest, meta: RequestMeta): Promise<AdminNotice> {
  await countWrite(ctx, actor);
  const now = ctx.now();
  const row = await ctx.db.notice.create({ data: { ...input, createdAt: now, updatedAt: now } });
  await audit(ctx, actor, "NOTICE_CREATED", row.id, meta);
  return toAdmin(row);
}

export async function updateNotice(
  ctx: AuthContext,
  actor: AuthInfo,
  noticeId: string,
  input: NoticeRequest,
  meta: RequestMeta,
): Promise<AdminNotice> {
  await countWrite(ctx, actor);
  const done = await ctx.db.notice.updateMany({
    where: { id: noticeId, deletedAt: null },
    data: { ...input, updatedAt: ctx.now() },
  });
  if (done.count === 0) throw notFound();
  await audit(ctx, actor, "NOTICE_UPDATED", noticeId, meta);
  return getNotice(ctx, noticeId);
}

export async function setNoticePublished(
  ctx: AuthContext,
  actor: AuthInfo,
  noticeId: string,
  publish: boolean,
  meta: RequestMeta,
): Promise<AdminNotice> {
  await countWrite(ctx, actor);
  const now = ctx.now();
  const done = await ctx.db.notice.updateMany({
    where: { id: noticeId, deletedAt: null, publishedAt: publish ? null : { not: null } },
    data: { publishedAt: publish ? now : null, updatedAt: now },
  });
  if (done.count === 0) {
    await getNotice(ctx, noticeId); // answers "not found" for a missing notice
    throw new HttpError(409, "invalid_status");
  }
  await audit(ctx, actor, publish ? "NOTICE_PUBLISHED" : "NOTICE_UNPUBLISHED", noticeId, meta);
  return getNotice(ctx, noticeId);
}

export async function deleteNotice(ctx: AuthContext, actor: AuthInfo, noticeId: string, meta: RequestMeta): Promise<void> {
  await countWrite(ctx, actor);
  const now = ctx.now();
  const done = await ctx.db.notice.updateMany({
    where: { id: noticeId, deletedAt: null },
    data: { deletedAt: now, updatedAt: now },
  });
  if (done.count === 0) throw notFound();
  await audit(ctx, actor, "NOTICE_DELETED", noticeId, meta);
}

// ---------------------------------------------------------------- public (REQ-API-032)

const publicSelect = { id: true, title: true, body: true, publishedAt: true } as const;

const toPublic = (n: { id: string; title: string; body: string; publishedAt: Date | null }): PublicNotice[] =>
  n.publishedAt ? [{ id: n.id, title: n.title, body: n.body, publishedAt: n.publishedAt.toISOString() }] : [];

export async function listPublicNotices(ctx: AuthContext, query: NoticeListQuery): Promise<Page<PublicNotice>> {
  const where = { deletedAt: null, publishedAt: { not: null } };
  const [total, rows] = await Promise.all([
    ctx.db.notice.count({ where }),
    ctx.db.notice.findMany({
      where,
      select: publicSelect,
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { items: rows.flatMap(toPublic), total, page: query.page, pageSize: query.pageSize };
}

export async function getPublicNotice(ctx: AuthContext, noticeId: string): Promise<PublicNotice> {
  const row = await ctx.db.notice.findFirst({
    where: { id: noticeId, deletedAt: null, publishedAt: { not: null } },
    select: publicSelect,
  });
  const [notice] = row ? toPublic(row) : [];
  if (!notice) throw notFound();
  return notice;
}
