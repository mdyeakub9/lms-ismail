import type { RegistrationStatus } from "@lms/shared";
import type { Db } from "../../lib/db.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { writeAudit } from "../audit/index.js";

// The one place that starts and cancels a student's Dakhil registration
// (REQ-API-083). Both functions run inside the caller's transaction, so the
// payment and the registration change together.

type Tx = Prisma.TransactionClient;

export interface RegistrationInput {
  studentId: string;
  paymentId: string;
  /** The person who did it, for the audit log; null when no person did. */
  actorId: string | null;
  now: Date;
  meta?: RequestMeta;
}

const auditBase = (input: RegistrationInput) => ({
  actorId: input.actorId,
  targetId: input.studentId,
  ...(input.meta ? { meta: input.meta } : {}),
});

/** Returns false when the student already has a registration that is not cancelled. */
export async function startRegistration(tx: Tx, input: RegistrationInput): Promise<boolean> {
  const { studentId, paymentId, now } = input;
  // The unique column decides, so two requests at once cannot both start one.
  const made = await tx.registration.createMany({
    data: [{ studentId, paymentId, activeKey: studentId, createdAt: now }],
    skipDuplicates: true,
  });
  if (made.count === 0) return false;
  await writeAudit(tx, { action: "REGISTRATION_STARTED", ...auditBase(input), details: { paymentId } });
  return true;
}

/** Cancels the registration that this payment paid for. */
export async function cancelRegistration(tx: Tx, input: RegistrationInput): Promise<void> {
  const { paymentId } = input;
  const done = await tx.registration.updateMany({
    where: { paymentId, status: { not: "CANCELLED" } },
    data: { status: "CANCELLED", activeKey: null },
  });
  if (done.count === 0) return;
  await writeAudit(tx, { action: "REGISTRATION_CANCELLED", ...auditBase(input), details: { paymentId } });
}

/** True when the student has a paid registration that is not cancelled. */
export async function hasRegistration(db: Db | Tx, studentId: string): Promise<boolean> {
  return (await db.registration.findUnique({ where: { activeKey: studentId }, select: { id: true } })) !== null;
}

export async function latestRegistrationStatus(db: Db, studentId: string): Promise<RegistrationStatus | null> {
  const row = await db.registration.findFirst({
    where: { studentId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { status: true },
  });
  return row?.status ?? null;
}
