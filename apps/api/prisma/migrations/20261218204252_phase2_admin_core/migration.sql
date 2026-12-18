-- Phase 2 admin core (REQ-API-016 to 018).

-- AlterEnum

ALTER TYPE "AuditAction" ADD VALUE 'PASSWORD_SET';
ALTER TYPE "AuditAction" ADD VALUE 'USER_INVITED';
ALTER TYPE "AuditAction" ADD VALUE 'INVITE_RESENT';
ALTER TYPE "AuditAction" ADD VALUE 'USER_BLOCKED';
ALTER TYPE "AuditAction" ADD VALUE 'USER_UNBLOCKED';
ALTER TYPE "AuditAction" ADD VALUE 'STUDENTS_IMPORTED';

-- AlterEnum
ALTER TYPE "OneTimeTokenPurpose" ADD VALUE 'ACCOUNT_SETUP';

-- AlterTable
ALTER TABLE "audit_logs" ADD COLUMN     "target_id" UUID;

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "audit_logs_target_id_idx" ON "audit_logs"("target_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "users_role_created_at_idx" ON "users"("role", "created_at");
