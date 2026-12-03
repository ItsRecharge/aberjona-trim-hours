-- AlterTable
ALTER TABLE "ChapterSettings" ADD COLUMN "eventDigestSentOn" TEXT;

-- AlterTable
ALTER TABLE "Event" ADD COLUMN "announcedAt" DATETIME;

-- AlterTable
ALTER TABLE "Timeslot" ADD COLUMN "label" TEXT;

-- Existing events were already announced by the old instant email; never re-send them.
UPDATE "Event" SET "announcedAt" = "createdAt";
