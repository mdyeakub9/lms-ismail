import type { Env } from "../../config/env.js";
import { decrypt, encrypt, randomToken, sha256 } from "../../lib/crypto.js";
import type { Db } from "../../lib/db.js";
import { HttpError, badRequest, invalidCredentials, unauthorized } from "../../lib/errors.js";
import type { FileStore } from "../../lib/file-store.js";
import type { Mail, Mailer } from "../../lib/mailer.js";
import type { MalwareScanner } from "../../lib/malware-scan.js";
import { HOUR, MINUTE, type RateLimiter } from "../../lib/rate-limit.js";
import type { Redis } from "../../lib/redis.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import type { OneTimeTokenPurpose, Portal } from "../../generated/prisma/enums.js";
import type { Prisma, User } from "../../generated/prisma/client.js";
import { writeAudit, type AuditEntry } from "../audit/index.js";
import * as mails from "./emails.js";
import { burnPasswordCheck, hashPassword, isPasswordAllowed, verifyPassword } from "./password.js";
import { portalForRole, portalUrl, roleAllowedInPortal, twoFactorRequired } from "./portals.js";
import { ACCESS_TOKEN_SECONDS, TICKET_SECONDS, signAccessToken, signTicket, verifyTicket, type TicketPurpose } from "./tokens.js";
import { generateTotpSecret, otpauthUri, verifyTotp } from "./totp.js";

export interface AuthContext {
  env: Env;
  db: Db;
  redis: Redis;
  limiter: RateLimiter;
  mailer: Mailer;
  /** Missing when uploads are not set up (REQ-API-070). */
  files?: FileStore | null;
  scanner?: MalwareScanner | null;
  now: () => Date;
}

/** A new login: the access token for the body and the refresh token for the cookie. */
export interface IssuedSession {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
  portal: Portal;
}

export type LoginResult =
  | { kind: "session"; session: IssuedSession }
  | { kind: "ticket"; purpose: TicketPurpose; ticket: string };

const RECOVERY_CODE_COUNT = 10;
const IP_LIMIT_TOKEN_USE = { name: "token-use:ip", max: 30, windowMs: HOUR };
const PASSWORD_CHANGE_LIMIT = { name: "password-change:user", max: 10, windowMs: 15 * MINUTE };

// ---------------------------------------------------------------- helpers

async function audit(ctx: AuthContext, entry: AuditEntry): Promise<void> {
  await writeAudit(ctx.db, entry);
}

/** Emails must never break a request or reveal whether an account exists. */
async function sendMail(ctx: AuthContext, mail: Mail): Promise<void> {
  try {
    await ctx.mailer.send(mail);
  } catch {
    console.error("mail delivery failed");
  }
}

/** Rate-limit subjects that are personal (email) are hashed before going to Redis. */
const emailKey = (email: string) => sha256(`email:${email}`);

function canUseAccount(user: User | null): user is User {
  return user !== null && user.deletedAt === null && user.status === "ACTIVE";
}

/** Saves a one-time token inside the caller's transaction and returns it. */
async function saveOneTimeToken(
  ctx: AuthContext,
  tx: Prisma.TransactionClient,
  userId: string,
  purpose: OneTimeTokenPurpose,
  ttlMs: number,
): Promise<string> {
  const token = randomToken(32);
  const now = ctx.now();
  // Asking again cancels any older unused token of the same kind.
  await tx.oneTimeToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: now } });
  await tx.oneTimeToken.create({
    data: { userId, purpose, tokenHash: sha256(token), expiresAt: new Date(now.getTime() + ttlMs) },
  });
  return token;
}

function createOneTimeToken(ctx: AuthContext, userId: string, purpose: OneTimeTokenPurpose, ttlMs: number): Promise<string> {
  return ctx.db.$transaction((tx) => saveOneTimeToken(ctx, tx, userId, purpose, ttlMs));
}

/** Marks a one-time token used, exactly once. Returns its user, or null if invalid. */
async function consumeOneTimeToken(ctx: AuthContext, token: string, purpose: OneTimeTokenPurpose) {
  const now = ctx.now();
  const record = await ctx.db.oneTimeToken.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!record || record.purpose !== purpose || record.usedAt !== null || record.expiresAt <= now) return null;
  if (!canUseAccount(record.user)) return null;
  const marked = await ctx.db.oneTimeToken.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: now } });
  return marked.count === 1 ? record.user : null;
}

async function revokeSessions(ctx: AuthContext, userId: string, reason: string, exceptSessionId?: string) {
  await ctx.db.userSession.updateMany({
    where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
    data: { revokedAt: ctx.now(), revokeReason: reason },
  });
}

/** Creates a session (one device) and its first refresh token (REQ-API-010). */
async function issueSession(ctx: AuthContext, user: User, portal: Portal, meta: RequestMeta): Promise<IssuedSession> {
  const now = ctx.now();
  const refreshToken = randomToken(32);
  const session = await ctx.db.userSession.create({
    data: {
      userId: user.id,
      portal,
      ip: meta.ip,
      userAgent: meta.userAgent,
      expiresAt: new Date(now.getTime() + ctx.env.REFRESH_TOKEN_DAYS * 24 * HOUR),
      refreshTokens: { create: { tokenHash: sha256(refreshToken) } },
    },
  });

  // Students may be logged in on a limited number of devices; the oldest goes first.
  if (user.role === "STUDENT") {
    const active = await ctx.db.userSession.findMany({
      where: { userId: user.id, revokedAt: null, expiresAt: { gt: now } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true },
    });
    const extra = active.filter((s) => s.id !== session.id).slice(ctx.env.STUDENT_MAX_DEVICES - 1);
    if (extra.length > 0) {
      await ctx.db.userSession.updateMany({
        where: { id: { in: extra.map((s) => s.id) } },
        data: { revokedAt: now, revokeReason: "device_limit" },
      });
    }
  }

  const accessToken = await signAccessToken(ctx.env.JWT_KEYS, {
    userId: user.id,
    role: user.role,
    sessionId: session.id,
    portal,
  }, now);
  return { accessToken, refreshToken, sessionId: session.id, portal };
}

async function newTicket(ctx: AuthContext, user: User, portal: Portal, purpose: TicketPurpose): Promise<LoginResult> {
  const { ticket } = await signTicket(ctx.env.JWT_KEYS, { userId: user.id, portal, purpose }, ctx.now());
  return { kind: "ticket", purpose, ticket };
}

/** Checks a 2FA ticket and counts one try against it and its user (REQ-API-012). */
async function useTicket(ctx: AuthContext, ticket: string, purpose: TicketPurpose) {
  const claims = await verifyTicket(ctx.env.JWT_KEYS, ticket, ctx.now());
  if (!claims || claims.purpose !== purpose) throw unauthorized();
  if (await ctx.redis.exists(`ticket-used:${claims.ticketId}`)) throw unauthorized();
  await ctx.limiter.hit({ name: "2fa:ticket", max: ctx.env.TWO_FACTOR_TRIES_PER_TICKET, windowMs: TICKET_SECONDS * 1000 }, claims.ticketId);
  await ctx.limiter.hit({ name: "2fa:user", max: ctx.env.TWO_FACTOR_TRIES_PER_15MIN, windowMs: 15 * MINUTE }, claims.userId);
  const user = await ctx.db.user.findUnique({ where: { id: claims.userId } });
  if (!canUseAccount(user) || !roleAllowedInPortal(user.role, claims.portal)) throw unauthorized();
  return { claims, user };
}

async function finishTicket(ctx: AuthContext, ticketId: string): Promise<void> {
  await ctx.redis.set(`ticket-used:${ticketId}`, "1", "PX", TICKET_SECONDS * 1000);
}

/** Verifies a TOTP code and records its time step so it can never be reused. */
async function checkTotp(ctx: AuthContext, user: User, encryptedSecret: string, code: string): Promise<boolean> {
  const secret = decrypt(ctx.env.DATA_ENCRYPTION_KEYS, encryptedSecret);
  const step = verifyTotp(secret, code, ctx.now().getTime(), user.totpLastStep);
  if (step === null) return false;
  const updated = await ctx.db.user.updateMany({
    where: { id: user.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
    data: { totpLastStep: step },
  });
  return updated.count === 1;
}

function newRecoveryCode(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = Buffer.from(randomToken(16), "base64url");
  let raw = "";
  for (const byte of bytes.subarray(0, 10)) raw += alphabet.charAt(byte % alphabet.length);
  return `${raw.slice(0, 5)}-${raw.slice(5)}`;
}

async function enableTwoFactor(ctx: AuthContext, user: User, pendingSecret: string, meta: RequestMeta): Promise<string[]> {
  const codes = Array.from({ length: RECOVERY_CODE_COUNT }, newRecoveryCode);
  await ctx.db.$transaction([
    ctx.db.user.update({
      where: { id: user.id },
      data: { totpSecretEnc: pendingSecret, totpPendingEnc: null, totpEnabledAt: ctx.now() },
    }),
    ctx.db.recoveryCode.deleteMany({ where: { userId: user.id } }),
    ctx.db.recoveryCode.createMany({ data: codes.map((code) => ({ userId: user.id, codeHash: sha256(code) })) }),
  ]);
  await audit(ctx, { action: "TWO_FACTOR_ENABLED", actorId: user.id, meta });
  return codes;
}

async function startTwoFactorSetup(ctx: AuthContext, user: User) {
  const secret = generateTotpSecret();
  await ctx.db.user.update({
    where: { id: user.id },
    data: { totpPendingEnc: encrypt(ctx.env.DATA_ENCRYPTION_KEYS, secret) },
  });
  return { secret, otpauthUri: otpauthUri(ctx.env.TOTP_ISSUER, user.email, secret) };
}

async function confirmTwoFactorSetup(ctx: AuthContext, user: User, code: string, meta: RequestMeta) {
  if (!user.totpPendingEnc || user.totpEnabledAt) throw new HttpError(409, "conflict");
  if (!(await checkTotp(ctx, user, user.totpPendingEnc, code))) throw new HttpError(401, "invalid_code");
  return enableTwoFactor(ctx, user, user.totpPendingEnc, meta);
}

// ---------------------------------------------------------------- register (REQ-API-008)

export async function register(
  ctx: AuthContext,
  input: { name: string; email: string; password: string },
  meta: RequestMeta,
): Promise<void> {
  await ctx.limiter.hit({ name: "register:ip", max: ctx.env.REGISTER_PER_HOUR_PER_IP, windowMs: HOUR }, meta.ip ?? "unknown");
  if (!isPasswordAllowed(input.password, input.email)) throw new HttpError(400, "weak_password");

  // Hash first in both paths so both take the same time.
  const passwordHash = await hashPassword(input.password);
  const existing = await ctx.db.user.findUnique({ where: { email: input.email } });
  if (existing) {
    if (existing.deletedAt === null) {
      await sendMail(ctx, mails.alreadyRegisteredMail(existing.email, portalUrl(ctx.env, portalForRole(existing.role))));
    }
    return;
  }

  let user: User;
  try {
    user = await ctx.db.user.create({
      data: { email: input.email, name: input.name, passwordHash, role: "STUDENT" },
    });
  } catch (error) {
    // A parallel request created the same email: answer the same way.
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return;
    throw error;
  }
  await audit(ctx, { action: "REGISTER", actorId: user.id, meta });
  await sendVerification(ctx, user);
}

async function sendVerification(ctx: AuthContext, user: User): Promise<void> {
  const token = await createOneTimeToken(ctx, user.id, "EMAIL_VERIFY", ctx.env.EMAIL_VERIFY_HOURS * HOUR);
  const link = `${ctx.env.STUDENT_PORTAL_URL}/verify-email#token=${token}`;
  await sendMail(ctx, mails.verifyEmailMail(user.email, link, ctx.env.EMAIL_VERIFY_HOURS));
}

export async function verifyEmail(ctx: AuthContext, token: string, meta: RequestMeta): Promise<void> {
  await ctx.limiter.hit(IP_LIMIT_TOKEN_USE, meta.ip ?? "unknown");
  const user = await consumeOneTimeToken(ctx, token, "EMAIL_VERIFY");
  if (!user) throw new HttpError(400, "invalid_token");
  if (!user.emailVerifiedAt) {
    await ctx.db.user.update({ where: { id: user.id }, data: { emailVerifiedAt: ctx.now() } });
  }
  await audit(ctx, { action: "EMAIL_VERIFIED", actorId: user.id, meta });
}

export async function resendVerification(ctx: AuthContext, email: string, meta: RequestMeta): Promise<void> {
  await ctx.limiter.hit({ name: "resend:ip", max: 5, windowMs: HOUR }, meta.ip ?? "unknown");
  await ctx.limiter.hit({ name: "resend:email", max: 3, windowMs: HOUR }, emailKey(email));
  const user = await ctx.db.user.findUnique({ where: { email } });
  if (canUseAccount(user) && user.role === "STUDENT" && user.passwordHash !== null && !user.emailVerifiedAt) {
    await sendVerification(ctx, user);
  }
}

// ---------------------------------------------------------------- login (REQ-API-009)

export async function login(
  ctx: AuthContext,
  input: { email: string; password: string; portal: Portal },
  meta: RequestMeta,
): Promise<LoginResult> {
  const window = 15 * MINUTE;
  await ctx.limiter.hit({ name: "login:ip", max: ctx.env.LOGIN_PER_15MIN, windowMs: window }, meta.ip ?? "unknown");
  await ctx.limiter.hit({ name: "login:email", max: ctx.env.LOGIN_PER_15MIN, windowMs: window }, emailKey(input.email));

  const now = ctx.now();
  const user = await ctx.db.user.findUnique({ where: { email: input.email } });
  const fail = async (reason: string, actorId: string | null) => {
    await audit(ctx, { action: "LOGIN_FAILURE", actorId, meta, details: { reason, portal: input.portal } });
    return invalidCredentials();
  };

  if (!user || user.deletedAt !== null) {
    await burnPasswordCheck(input.password);
    throw await fail("unknown_account", null);
  }
  if (user.lockedUntil && user.lockedUntil > now) {
    await burnPasswordCheck(input.password);
    throw await fail("locked", user.id);
  }
  // Invited and not yet set up: no password can match, and it does not count towards lockout.
  if (user.passwordHash === null) {
    await burnPasswordCheck(input.password);
    throw await fail("no_password", user.id);
  }

  if (!(await verifyPassword(user.passwordHash, input.password))) {
    const failures = user.failedLoginCount + 1;
    if (failures >= ctx.env.LOGIN_MAX_FAILURES) {
      await ctx.db.user.update({
        where: { id: user.id },
        data: { failedLoginCount: 0, lockedUntil: new Date(now.getTime() + ctx.env.LOCKOUT_MINUTES * MINUTE) },
      });
      await audit(ctx, { action: "ACCOUNT_LOCKED", actorId: user.id, meta });
      await sendMail(ctx, mails.accountLockedMail(user.email, ctx.env.LOCKOUT_MINUTES));
    } else {
      await ctx.db.user.update({ where: { id: user.id }, data: { failedLoginCount: failures } });
    }
    throw await fail("wrong_password", user.id);
  }

  if (user.failedLoginCount > 0 || user.lockedUntil) {
    await ctx.db.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
  }
  if (user.status !== "ACTIVE") throw await fail("blocked", user.id);
  if (!user.emailVerifiedAt) throw await fail("email_not_verified", user.id);
  if (!roleAllowedInPortal(user.role, input.portal)) throw await fail("wrong_portal", user.id);

  if (user.totpEnabledAt) return newTicket(ctx, user, input.portal, "two_factor");
  if (twoFactorRequired(user.role)) return newTicket(ctx, user, input.portal, "two_factor_setup");

  const session = await issueSession(ctx, user, input.portal, meta);
  await audit(ctx, { action: "LOGIN_SUCCESS", actorId: user.id, meta, details: { portal: input.portal } });
  return { kind: "session", session };
}

/** Second login step: a TOTP code or a recovery code (REQ-API-012). */
export async function loginTwoFactor(
  ctx: AuthContext,
  input: { ticket: string; code?: string; recoveryCode?: string },
  meta: RequestMeta,
): Promise<IssuedSession> {
  const { claims, user } = await useTicket(ctx, input.ticket, "two_factor");
  if (!user.totpSecretEnc) throw unauthorized();

  let ok = false;
  if (input.code) {
    ok = await checkTotp(ctx, user, user.totpSecretEnc, input.code);
  } else if (input.recoveryCode) {
    const used = await ctx.db.recoveryCode.updateMany({
      where: { userId: user.id, codeHash: sha256(input.recoveryCode), usedAt: null },
      data: { usedAt: ctx.now() },
    });
    ok = used.count === 1;
    if (ok) await audit(ctx, { action: "RECOVERY_CODE_USED", actorId: user.id, meta });
  }
  if (!ok) {
    await audit(ctx, { action: "LOGIN_FAILURE", actorId: user.id, meta, details: { reason: "wrong_2fa_code" } });
    throw new HttpError(401, "invalid_code");
  }

  await finishTicket(ctx, claims.ticketId);
  const session = await issueSession(ctx, user, claims.portal, meta);
  await audit(ctx, { action: "LOGIN_SUCCESS", actorId: user.id, meta, details: { portal: claims.portal } });
  return session;
}

/** Staff without 2FA: after the password step they can only set up 2FA (REQ-API-012). */
export async function loginTwoFactorSetup(ctx: AuthContext, ticket: string) {
  const { user } = await useTicket(ctx, ticket, "two_factor_setup");
  if (user.totpEnabledAt) throw new HttpError(409, "conflict");
  return startTwoFactorSetup(ctx, user);
}

export async function loginTwoFactorSetupConfirm(
  ctx: AuthContext,
  input: { ticket: string; code: string },
  meta: RequestMeta,
): Promise<{ session: IssuedSession; recoveryCodes: string[] }> {
  const { claims, user } = await useTicket(ctx, input.ticket, "two_factor_setup");
  const recoveryCodes = await confirmTwoFactorSetup(ctx, user, input.code, meta);
  await finishTicket(ctx, claims.ticketId);
  const session = await issueSession(ctx, user, claims.portal, meta);
  await audit(ctx, { action: "LOGIN_SUCCESS", actorId: user.id, meta, details: { portal: claims.portal } });
  return { session, recoveryCodes };
}

// ---------------------------------------------------------------- sessions (REQ-API-010)

export async function refresh(
  ctx: AuthContext,
  refreshToken: string,
  portal: Portal,
  meta: RequestMeta,
): Promise<IssuedSession> {
  const now = ctx.now();
  const record = await ctx.db.refreshToken.findUnique({
    where: { tokenHash: sha256(refreshToken) },
    include: { session: { include: { user: true } } },
  });
  if (!record) throw unauthorized();
  const { session } = record;

  const reuse = async () => {
    // An old refresh token came back: someone may have copied it. End the whole login.
    await ctx.db.userSession.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: now, revokeReason: "refresh_token_reuse" },
    });
    await audit(ctx, { action: "REFRESH_TOKEN_REUSE", actorId: session.userId, meta });
    await sendMail(ctx, mails.sessionReuseMail(session.user.email));
    return unauthorized();
  };

  if (record.usedAt !== null) throw await reuse();
  if (session.revokedAt || session.expiresAt <= now || session.portal !== portal) throw unauthorized();
  const user = session.user;
  if (!canUseAccount(user) || !roleAllowedInPortal(user.role, portal)) throw unauthorized();

  const marked = await ctx.db.refreshToken.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: now } });
  if (marked.count !== 1) throw await reuse();

  const next = randomToken(32);
  await ctx.db.userSession.update({
    where: { id: session.id },
    data: {
      lastUsedAt: now,
      expiresAt: new Date(now.getTime() + ctx.env.REFRESH_TOKEN_DAYS * 24 * HOUR),
      refreshTokens: { create: { tokenHash: sha256(next) } },
    },
  });
  const accessToken = await signAccessToken(ctx.env.JWT_KEYS, {
    userId: user.id,
    role: user.role,
    sessionId: session.id,
    portal,
  }, now);
  return { accessToken, refreshToken: next, sessionId: session.id, portal };
}

export async function logout(ctx: AuthContext, refreshToken: string | undefined, meta: RequestMeta): Promise<void> {
  if (!refreshToken) return;
  const record = await ctx.db.refreshToken.findUnique({
    where: { tokenHash: sha256(refreshToken) },
    select: { session: { select: { id: true, userId: true, revokedAt: true } } },
  });
  if (!record || record.session.revokedAt) return;
  await ctx.db.userSession.update({
    where: { id: record.session.id },
    data: { revokedAt: ctx.now(), revokeReason: "logout" },
  });
  await audit(ctx, { action: "LOGOUT", actorId: record.session.userId, meta });
}

export async function logoutAll(ctx: AuthContext, userId: string, meta: RequestMeta): Promise<void> {
  await revokeSessions(ctx, userId, "logout_all");
  await audit(ctx, { action: "LOGOUT_ALL", actorId: userId, meta });
}

// ---------------------------------------------------------------- passwords (REQ-API-011)

export async function forgotPassword(ctx: AuthContext, email: string, meta: RequestMeta): Promise<void> {
  await ctx.limiter.hit({ name: "forgot:ip", max: ctx.env.FORGOT_PER_HOUR_PER_IP, windowMs: HOUR }, meta.ip ?? "unknown");
  await ctx.limiter.hit({ name: "forgot:email", max: ctx.env.FORGOT_PER_HOUR_PER_EMAIL, windowMs: HOUR }, emailKey(email));
  const user = await ctx.db.user.findUnique({ where: { email } });
  // An invited account sets its first password with the invitation link only (REQ-API-017).
  if (!canUseAccount(user) || user.passwordHash === null) return;
  const minutes = ctx.env.PASSWORD_RESET_MINUTES;
  const token = await createOneTimeToken(ctx, user.id, "PASSWORD_RESET", minutes * MINUTE);
  const link = `${portalUrl(ctx.env, portalForRole(user.role))}/reset-password#token=${token}`;
  await sendMail(ctx, mails.resetPasswordMail(user.email, link, minutes));
}

export async function resetPassword(
  ctx: AuthContext,
  input: { token: string; password: string },
  meta: RequestMeta,
): Promise<void> {
  await ctx.limiter.hit(IP_LIMIT_TOKEN_USE, meta.ip ?? "unknown");
  const record = await ctx.db.oneTimeToken.findUnique({
    where: { tokenHash: sha256(input.token) },
    select: { user: { select: { email: true } } },
  });
  // Check the password rules before using up the token, so a weak password can be retried.
  if (record && !isPasswordAllowed(input.password, record.user.email)) throw new HttpError(400, "weak_password");
  const user = await consumeOneTimeToken(ctx, input.token, "PASSWORD_RESET");
  if (!user) throw new HttpError(400, "invalid_token");

  await ctx.db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(input.password),
      passwordChangedAt: ctx.now(),
      failedLoginCount: 0,
      lockedUntil: null,
    },
  });
  await revokeSessions(ctx, user.id, "password_reset");
  await audit(ctx, { action: "PASSWORD_RESET", actorId: user.id, meta });
  await sendMail(ctx, mails.passwordChangedMail(user.email));
}

export async function changePassword(
  ctx: AuthContext,
  auth: { userId: string; sessionId: string },
  input: { currentPassword: string; newPassword: string },
  meta: RequestMeta,
): Promise<void> {
  await ctx.limiter.hit(PASSWORD_CHANGE_LIMIT, auth.userId);
  const user = await ctx.db.user.findUnique({ where: { id: auth.userId } });
  if (!canUseAccount(user)) throw unauthorized();
  if (!(await verifyPassword(user.passwordHash, input.currentPassword))) throw invalidCredentials();
  if (!isPasswordAllowed(input.newPassword, user.email)) throw new HttpError(400, "weak_password");

  await ctx.db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(input.newPassword), passwordChangedAt: ctx.now() },
  });
  await revokeSessions(ctx, user.id, "password_changed", auth.sessionId);
  await audit(ctx, { action: "PASSWORD_CHANGED", actorId: user.id, meta });
  await sendMail(ctx, mails.passwordChangedMail(user.email));
}

// ---------------------------------------------------------------- invitations (REQ-API-017)

/** Emails a new "set your password" link to an invited account; older links stop working. */
type Invited = { id: string; email: string; name: string; role: User["role"] };

/**
 * Saves an invitation inside the caller's transaction. Returns the function
 * that sends the email: call it only after the transaction is committed.
 */
export async function saveInvitation(ctx: AuthContext, tx: Prisma.TransactionClient, user: Invited): Promise<() => Promise<void>> {
  const hours = ctx.env.INVITE_HOURS;
  const token = await saveOneTimeToken(ctx, tx, user.id, "ACCOUNT_SETUP", hours * HOUR);
  const link = `${portalUrl(ctx.env, portalForRole(user.role))}/set-password#token=${token}`;
  return () => sendMail(ctx, mails.invitationMail(user.email, user.name, link, hours));
}

export async function sendInvitation(ctx: AuthContext, user: Invited): Promise<void> {
  const send = await ctx.db.$transaction((tx) => saveInvitation(ctx, tx, user));
  await send();
}

/** Tells an instructor with an account about new subjects (REQ-ADM-092). */
export async function sendSubjectsAdded(ctx: AuthContext, user: Invited, courseTitle: string, subjects: string[]): Promise<void> {
  const link = portalUrl(ctx.env, portalForRole(user.role));
  await sendMail(ctx, mails.subjectsAddedMail(user.email, user.name, courseTitle, subjects, link));
}

export async function setPassword(
  ctx: AuthContext,
  input: { token: string; password: string },
  meta: RequestMeta,
): Promise<void> {
  await ctx.limiter.hit(IP_LIMIT_TOKEN_USE, meta.ip ?? "unknown");
  await ctx.limiter.hit({ name: "set-password:ip", max: ctx.env.FORGOT_PER_HOUR_PER_IP, windowMs: HOUR }, meta.ip ?? "unknown");
  const record = await ctx.db.oneTimeToken.findUnique({
    where: { tokenHash: sha256(input.token) },
    select: { user: { select: { email: true } } },
  });
  // Check the password rules before using up the token, so a weak password can be retried.
  if (record && !isPasswordAllowed(input.password, record.user.email)) throw new HttpError(400, "weak_password");
  const passwordHash = await hashPassword(input.password);
  const user = await consumeOneTimeToken(ctx, input.token, "ACCOUNT_SETUP");
  if (!user) throw new HttpError(400, "invalid_token");

  const now = ctx.now();
  // Only an account that has never had a password can be set up this way.
  const updated = await ctx.db.user.updateMany({
    where: { id: user.id, passwordHash: null },
    data: { passwordHash, passwordChangedAt: now, emailVerifiedAt: user.emailVerifiedAt ?? now },
  });
  if (updated.count !== 1) throw new HttpError(400, "invalid_token");
  await audit(ctx, { action: "PASSWORD_SET", actorId: user.id, meta });
}

// ---------------------------------------------------------------- 2FA for logged-in students (REQ-API-012)

async function loadUser(ctx: AuthContext, userId: string): Promise<User> {
  const user = await ctx.db.user.findUnique({ where: { id: userId } });
  if (!canUseAccount(user)) throw unauthorized();
  return user;
}

export async function setupTwoFactor(ctx: AuthContext, userId: string) {
  const user = await loadUser(ctx, userId);
  if (user.totpEnabledAt) throw new HttpError(409, "conflict");
  return startTwoFactorSetup(ctx, user);
}

export async function confirmTwoFactor(ctx: AuthContext, userId: string, code: string, meta: RequestMeta) {
  await ctx.limiter.hit({ name: "2fa:user", max: ctx.env.TWO_FACTOR_TRIES_PER_15MIN, windowMs: 15 * MINUTE }, userId);
  return confirmTwoFactorSetup(ctx, await loadUser(ctx, userId), code, meta);
}

export async function disableTwoFactor(
  ctx: AuthContext,
  userId: string,
  input: { password: string; code: string },
  meta: RequestMeta,
): Promise<void> {
  await ctx.limiter.hit({ name: "2fa:user", max: ctx.env.TWO_FACTOR_TRIES_PER_15MIN, windowMs: 15 * MINUTE }, userId);
  const user = await loadUser(ctx, userId);
  // Staff can never switch 2FA off (also blocked by the route's role check).
  if (twoFactorRequired(user.role)) throw new HttpError(403, "forbidden");
  if (!user.totpSecretEnc) throw new HttpError(409, "conflict");
  const passwordOk = await verifyPassword(user.passwordHash, input.password);
  const codeOk = passwordOk && (await checkTotp(ctx, user, user.totpSecretEnc, input.code));
  if (!codeOk) throw invalidCredentials();
  await ctx.db.$transaction([
    ctx.db.user.update({
      where: { id: user.id },
      data: { totpSecretEnc: null, totpPendingEnc: null, totpEnabledAt: null },
    }),
    ctx.db.recoveryCode.deleteMany({ where: { userId: user.id } }),
  ]);
  await audit(ctx, { action: "TWO_FACTOR_DISABLED", actorId: user.id, meta });
}

// ---------------------------------------------------------------- me (REQ-API-013)

export async function me(ctx: AuthContext, userId: string) {
  const user = await loadUser(ctx, userId);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    twoFactorEnabled: user.totpEnabledAt !== null,
  };
}

// ---------------------------------------------------------------- first Super Admin (REQ-API-015)

export async function createSuperAdmin(
  ctx: AuthContext,
  input: { name: string; email: string; password: string; allowAdditional: boolean },
): Promise<string> {
  if (!input.allowAdditional) {
    const existing = await ctx.db.user.count({ where: { role: "SUPER_ADMIN", deletedAt: null } });
    if (existing > 0) throw new Error("A Super Admin already exists. Use --allow-additional to add another.");
  }
  if (!isPasswordAllowed(input.password, input.email)) throw badRequest();
  const user = await ctx.db.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: "SUPER_ADMIN",
      emailVerifiedAt: ctx.now(),
    },
  });
  await audit(ctx, { action: "SUPER_ADMIN_CREATED", actorId: user.id, meta: { ip: null, userAgent: "cli" } });
  return user.id;
}

export { ACCESS_TOKEN_SECONDS, TICKET_SECONDS };
