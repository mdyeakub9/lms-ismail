-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'WEBSITE_DRAFT_SAVED';
ALTER TYPE "AuditAction" ADD VALUE 'WEBSITE_PUBLISHED';
ALTER TYPE "AuditAction" ADD VALUE 'NOTICE_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'NOTICE_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'NOTICE_PUBLISHED';
ALTER TYPE "AuditAction" ADD VALUE 'NOTICE_UNPUBLISHED';
ALTER TYPE "AuditAction" ADD VALUE 'NOTICE_DELETED';

-- CreateTable
CREATE TABLE "website_content" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "draft" JSONB NOT NULL,
    "published" JSONB,
    "version" INTEGER NOT NULL DEFAULT 1,
    "published_version" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "published_at" TIMESTAMP(3),

    CONSTRAINT "website_content_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notices" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "notices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "website_content_key_key" ON "website_content"("key");

-- CreateIndex
CREATE INDEX "notices_deleted_at_published_at_idx" ON "notices"("deleted_at", "published_at");

-- CreateIndex
CREATE INDEX "notices_deleted_at_created_at_idx" ON "notices"("deleted_at", "created_at");
