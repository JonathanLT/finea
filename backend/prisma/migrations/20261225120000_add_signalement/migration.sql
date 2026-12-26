-- CreateEnum
CREATE TYPE "SignalementSeverity" AS ENUM ('financier', 'erreur', 'performance');

-- CreateTable
CREATE TABLE "signalements" (
    "id" TEXT NOT NULL,
    "severity" "SignalementSeverity" NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "foyerId" TEXT,
    "recordReference" TEXT,
    "occurrenceCount" INTEGER NOT NULL DEFAULT 1,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signalements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "signalements_fingerprint_key" ON "signalements"("fingerprint");
