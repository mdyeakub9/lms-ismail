-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PaymentProvider" AS ENUM ('MANUAL');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'COURSE_PRICE_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_METHOD_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_METHOD_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_METHODS_REORDERED';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_SENT';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_CANCELLED';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_CONFIRMED';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_REJECTED';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_RECORDED';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_REFUNDED';

-- AlterEnum
ALTER TYPE "EnrollmentSource" ADD VALUE 'PAYMENT';

-- AlterTable
ALTER TABLE "courses" ADD COLUMN     "price_minor" INTEGER;

-- CreateTable
CREATE TABLE "payment_methods" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_methods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "method_id" UUID NOT NULL,
    "method_name" TEXT NOT NULL,
    "provider" "PaymentProvider" NOT NULL DEFAULT 'MANUAL',
    "amount_minor" INTEGER NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "transaction_id" TEXT,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "decided_by_id" UUID,
    "decided_at" TIMESTAMP(3),
    "refunded_by_id" UUID,
    "refunded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pending_key" TEXT,
    "transaction_key" TEXT,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payment_methods_active_position_idx" ON "payment_methods"("active", "position");

-- CreateIndex
CREATE UNIQUE INDEX "payments_pending_key_key" ON "payments"("pending_key");

-- CreateIndex
CREATE UNIQUE INDEX "payments_transaction_key_key" ON "payments"("transaction_key");

-- CreateIndex
CREATE INDEX "payments_student_id_created_at_idx" ON "payments"("student_id", "created_at");

-- CreateIndex
CREATE INDEX "payments_course_id_idx" ON "payments"("course_id");

-- CreateIndex
CREATE INDEX "payments_method_id_idx" ON "payments"("method_id");

-- CreateIndex
CREATE INDEX "payments_decided_by_id_idx" ON "payments"("decided_by_id");

-- CreateIndex
CREATE INDEX "payments_refunded_by_id_idx" ON "payments"("refunded_by_id");

-- CreateIndex
CREATE INDEX "payments_status_created_at_idx" ON "payments"("status", "created_at");

-- CreateIndex
CREATE INDEX "payments_status_currency_decided_at_idx" ON "payments"("status", "currency", "decided_at");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_method_id_fkey" FOREIGN KEY ("method_id") REFERENCES "payment_methods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_refunded_by_id_fkey" FOREIGN KEY ("refunded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
