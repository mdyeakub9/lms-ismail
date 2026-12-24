import type { Prisma } from "../../generated/prisma/client.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { AuditAction } from "../../generated/prisma/enums.js";

export type { AuditAction };

export interface AuditEntry {
  action: AuditAction;
  /** The user the event is about, when known. */
  actorId?: string | null;
  /** The user an admin action was done to (REQ-API-016). */
  targetId?: string | null;
  meta?: RequestMeta;
  /** Small, non-secret details (e.g. a failure reason). Never passwords, tokens or codes. */
  details?: Record<string, string | number | boolean>;
}

/**
 * Appends one audit entry (REQ-API-014). Entries are never updated or deleted.
 * Takes the database or a running transaction.
 */
export async function writeAudit(db: Prisma.TransactionClient, entry: AuditEntry): Promise<void> {
  await db.auditLog.create({
    data: {
      action: entry.action,
      actorId: entry.actorId ?? null,
      targetId: entry.targetId ?? null,
      ip: entry.meta?.ip ?? null,
      userAgent: entry.meta?.userAgent ?? null,
      ...(entry.details ? { meta: entry.details } : {}),
    },
  });
}
