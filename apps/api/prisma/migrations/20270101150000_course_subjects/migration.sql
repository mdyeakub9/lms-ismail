-- Subjects inside a course and their instructors (REQ-API-090). Every existing
-- course gets one subject with the course title; its sections move there and
-- the instructor who owned the course becomes the instructor of that subject.

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'COURSE_PUBLISHED';
ALTER TYPE "AuditAction" ADD VALUE 'SUBJECT_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'SUBJECT_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'SUBJECT_DELETED';
ALTER TYPE "AuditAction" ADD VALUE 'SUBJECTS_REORDERED';
ALTER TYPE "AuditAction" ADD VALUE 'SUBJECT_INSTRUCTOR_ADDED';
ALTER TYPE "AuditAction" ADD VALUE 'SUBJECT_INSTRUCTOR_REMOVED';

-- CreateTable
CREATE TABLE "course_subjects" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "course_subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subject_instructors" (
    "subject_id" UUID NOT NULL,
    "instructor_id" UUID NOT NULL,
    "added_by_id" UUID,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subject_instructors_pkey" PRIMARY KEY ("subject_id","instructor_id")
);

-- Move the data: one subject per course.
INSERT INTO "course_subjects" ("id", "course_id", "name", "position", "created_at", "updated_at", "deleted_at")
SELECT gen_random_uuid(), "id", btrim(left("title", 100)), 0, "created_at", "updated_at", "deleted_at" FROM "courses";

INSERT INTO "subject_instructors" ("subject_id", "instructor_id")
SELECT s."id", c."instructor_id" FROM "course_subjects" s JOIN "courses" c ON c."id" = s."course_id";

ALTER TABLE "course_sections" ADD COLUMN "subject_id" UUID;
UPDATE "course_sections" x SET "subject_id" = s."id" FROM "course_subjects" s WHERE s."course_id" = x."course_id";
ALTER TABLE "course_sections" ALTER COLUMN "subject_id" SET NOT NULL;

-- The review step ends: courses in review or sent back become drafts.
CREATE TYPE "CourseStatus_new" AS ENUM ('DRAFT', 'PUBLISHED', 'UNPUBLISHED');
ALTER TABLE "courses" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "courses" ALTER COLUMN "status" TYPE "CourseStatus_new"
    USING (CASE WHEN "status"::text IN ('PUBLISHED', 'UNPUBLISHED') THEN "status"::text ELSE 'DRAFT' END::"CourseStatus_new");
DROP TYPE "CourseStatus";
ALTER TYPE "CourseStatus_new" RENAME TO "CourseStatus";
ALTER TABLE "courses" ALTER COLUMN "status" SET DEFAULT 'DRAFT';

ALTER TABLE "courses" RENAME COLUMN "review_reason" TO "unpublish_reason";
UPDATE "courses" SET "unpublish_reason" = NULL WHERE "status" <> 'UNPUBLISHED';

-- The course has no owner any more, only the person who created it.
ALTER TABLE "courses" RENAME COLUMN "instructor_id" TO "created_by_id";
ALTER TABLE "courses" RENAME CONSTRAINT "courses_instructor_id_fkey" TO "courses_created_by_id_fkey";
DROP INDEX "courses_instructor_id_deleted_at_updated_at_idx";
DROP INDEX "course_sections_course_id_deleted_at_position_idx";

-- CreateIndex
CREATE INDEX "courses_created_by_id_idx" ON "courses"("created_by_id");
CREATE INDEX "course_subjects_course_id_deleted_at_position_idx" ON "course_subjects"("course_id", "deleted_at", "position");
CREATE INDEX "subject_instructors_instructor_id_idx" ON "subject_instructors"("instructor_id");
CREATE INDEX "subject_instructors_added_by_id_idx" ON "subject_instructors"("added_by_id");
CREATE INDEX "course_sections_course_id_idx" ON "course_sections"("course_id");
CREATE INDEX "course_sections_subject_id_deleted_at_position_idx" ON "course_sections"("subject_id", "deleted_at", "position");

-- AddForeignKey
ALTER TABLE "course_subjects" ADD CONSTRAINT "course_subjects_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "subject_instructors" ADD CONSTRAINT "subject_instructors_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "course_subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "subject_instructors" ADD CONSTRAINT "subject_instructors_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "subject_instructors" ADD CONSTRAINT "subject_instructors_added_by_id_fkey" FOREIGN KEY ("added_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "course_sections" ADD CONSTRAINT "course_sections_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "course_subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
