-- AlterTable
ALTER TABLE "foyers" ADD COLUMN     "defaultSavingsGoalId" TEXT;

-- AlterTable
ALTER TABLE "goal_entries" ADD COLUMN     "sourceTransactionId" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE UNIQUE INDEX "foyers_defaultSavingsGoalId_key" ON "foyers"("defaultSavingsGoalId");

-- CreateIndex
CREATE UNIQUE INDEX "goal_entries_sourceTransactionId_key" ON "goal_entries"("sourceTransactionId");

-- AddForeignKey
ALTER TABLE "foyers" ADD CONSTRAINT "foyers_defaultSavingsGoalId_fkey" FOREIGN KEY ("defaultSavingsGoalId") REFERENCES "savings_goals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goal_entries" ADD CONSTRAINT "goal_entries_sourceTransactionId_fkey" FOREIGN KEY ("sourceTransactionId") REFERENCES "transactions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
