-- CreateIndex
CREATE INDEX "foyer_memberships_foyerId_idx" ON "foyer_memberships"("foyerId");

-- CreateIndex
CREATE INDEX "goal_entries_foyerId_date_idx" ON "goal_entries"("foyerId", "date");

-- CreateIndex
CREATE INDEX "goal_entries_goalId_idx" ON "goal_entries"("goalId");

-- CreateIndex
CREATE INDEX "invitations_foyerId_idx" ON "invitations"("foyerId");

-- CreateIndex
CREATE INDEX "recurring_rules_foyerId_idx" ON "recurring_rules"("foyerId");

-- CreateIndex
CREATE INDEX "savings_goals_foyerId_idx" ON "savings_goals"("foyerId");

-- CreateIndex
CREATE INDEX "transactions_foyerId_date_idx" ON "transactions"("foyerId", "date");
