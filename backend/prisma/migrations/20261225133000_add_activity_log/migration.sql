-- CreateEnum
CREATE TYPE "ActivityAction" AS ENUM ('created', 'updated', 'deleted', 'invited', 'joined', 'removed', 'left', 'imported', 'import_undone');

-- CreateEnum
CREATE TYPE "ActivitySubject" AS ENUM ('transaction', 'recurring_rule', 'savings_goal', 'budget', 'member', 'import', 'foyer');

-- CreateTable
CREATE TABLE "activity_entries" (
    "id" TEXT NOT NULL,
    "foyerId" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "action" "ActivityAction" NOT NULL,
    "subject" "ActivitySubject" NOT NULL,
    "details" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "activity_entries_foyerId_createdAt_idx" ON "activity_entries"("foyerId", "createdAt");

-- AddForeignKey
ALTER TABLE "activity_entries" ADD CONSTRAINT "activity_entries_foyerId_fkey" FOREIGN KEY ("foyerId") REFERENCES "foyers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
