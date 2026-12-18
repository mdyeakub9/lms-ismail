-- CreateEnum
CREATE TYPE "CourseStatus" AS ENUM ('IN_REVIEW', 'DRAFT', 'CHANGES_REQUESTED', 'PUBLISHED', 'UNPUBLISHED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'COURSE_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'COURSE_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'COURSE_DELETED';
ALTER TYPE "AuditAction" ADD VALUE 'COURSE_SUBMITTED';
ALTER TYPE "AuditAction" ADD VALUE 'COURSE_SUBMISSION_CANCELLED';
ALTER TYPE "AuditAction" ADD VALUE 'SECTION_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'SECTION_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'SECTION_DELETED';
ALTER TYPE "AuditAction" ADD VALUE 'SECTIONS_REORDERED';
ALTER TYPE "AuditAction" ADD VALUE 'LESSON_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'LESSON_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'LESSON_DELETED';
ALTER TYPE "AuditAction" ADD VALUE 'LESSONS_REORDERED';
ALTER TYPE "AuditAction" ADD VALUE 'COURSE_APPROVED';
ALTER TYPE "AuditAction" ADD VALUE 'COURSE_SENT_BACK';
ALTER TYPE "AuditAction" ADD VALUE 'COURSE_UNPUBLISHED';

-- CreateTable
CREATE TABLE "courses" (
    "id" UUID NOT NULL,
    "instructor_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "status" "CourseStatus" NOT NULL DEFAULT 'DRAFT',
    "review_reason" TEXT,
    "first_published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_sections" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "course_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "youtube_video_id" VARCHAR(11),
    "notes" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "courses_instructor_id_deleted_at_updated_at_idx" ON "courses"("instructor_id", "deleted_at", "updated_at");

-- CreateIndex
CREATE INDEX "courses_status_updated_at_idx" ON "courses"("status", "updated_at");

-- CreateIndex
CREATE INDEX "courses_updated_at_idx" ON "courses"("updated_at");

-- CreateIndex
CREATE INDEX "course_sections_course_id_deleted_at_position_idx" ON "course_sections"("course_id", "deleted_at", "position");

-- CreateIndex
CREATE INDEX "lessons_course_id_deleted_at_idx" ON "lessons"("course_id", "deleted_at");

-- CreateIndex
CREATE INDEX "lessons_section_id_deleted_at_position_idx" ON "lessons"("section_id", "deleted_at", "position");

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_sections" ADD CONSTRAINT "course_sections_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "course_sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- REQ-API-019: the video column holds only a checked 11-character YouTube ID, never a link.
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_youtube_video_id_check"
  CHECK ("youtube_video_id" IS NULL OR "youtube_video_id" ~ '^[A-Za-z0-9_-]{11}$');
