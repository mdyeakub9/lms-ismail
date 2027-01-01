-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'TEAM_PHOTO_UPLOADED';

-- CreateTable
CREATE TABLE "team_photos" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "team_photos_pkey" PRIMARY KEY ("id")
);
