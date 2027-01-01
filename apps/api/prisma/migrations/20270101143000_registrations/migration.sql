-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('IN_PROGRESS', 'DONE', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'REGISTRATION_SERVICE_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE 'REGISTRATION_STARTED';
ALTER TYPE "AuditAction" ADD VALUE 'REGISTRATION_DONE';
ALTER TYPE "AuditAction" ADD VALUE 'REGISTRATION_REOPENED';
ALTER TYPE "AuditAction" ADD VALUE 'REGISTRATION_CANCELLED';

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_course_id_fkey";

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "course_amount_minor" INTEGER,
ADD COLUMN     "registration_amount_minor" INTEGER,
ADD COLUMN     "registration_pending_key" UUID,
ALTER COLUMN "course_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "registration_service" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "price_minor" INTEGER,
    "description" TEXT NOT NULL DEFAULT '',
    "open" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "registration_service_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registrations" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "active_key" UUID,

    CONSTRAINT "registrations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "registrations_payment_id_key" ON "registrations"("payment_id");

-- CreateIndex
CREATE UNIQUE INDEX "registrations_active_key_key" ON "registrations"("active_key");

-- CreateIndex
CREATE INDEX "registrations_student_id_idx" ON "registrations"("student_id");

-- CreateIndex
CREATE INDEX "registrations_status_created_at_idx" ON "registrations"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payments_registration_pending_key_key" ON "payments"("registration_pending_key");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Payments made before this change were all for one course (REQ-API-080).
UPDATE "payments" SET "course_amount_minor" = "amount_minor";

-- A payment holds at least one part, a course always has its amount, and the total is the sum of the parts.
ALTER TABLE "payments" ADD CONSTRAINT "payments_parts_check" CHECK (
  ("course_id" IS NULL) = ("course_amount_minor" IS NULL)
  AND ("course_id" IS NOT NULL OR "registration_amount_minor" IS NOT NULL)
  AND "amount_minor" = COALESCE("course_amount_minor", 0) + COALESCE("registration_amount_minor", 0)
);

-- The settings of the service are exactly one row.
ALTER TABLE "registration_service" ADD CONSTRAINT "registration_service_one_row" CHECK ("id" = 1);
INSERT INTO "registration_service" ("id", "updated_at") VALUES (1, CURRENT_TIMESTAMP);
