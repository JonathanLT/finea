-- Without an account, a movement belongs to the main one: nothing that exists changes.
CREATE TYPE "AccountKind" AS ENUM ('current', 'savings');
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "foyerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "AccountKind" NOT NULL,
    "openingBalanceCents" INTEGER NOT NULL DEFAULT 0,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "accounts_foyerId_idx" ON "accounts"("foyerId");
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_foyerId_fkey" FOREIGN KEY ("foyerId") REFERENCES "foyers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TYPE "TransactionType" ADD VALUE 'transfer';
ALTER TYPE "ActivitySubject" ADD VALUE 'account';

ALTER TABLE "transactions" ADD COLUMN "accountId" TEXT, ADD COLUMN "toAccountId" TEXT;
ALTER TABLE "recurring_rules" ADD COLUMN "accountId" TEXT, ADD COLUMN "toAccountId" TEXT;

ALTER TABLE "transactions" ADD CONSTRAINT "transactions_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_toAccountId_fkey" FOREIGN KEY ("toAccountId") REFERENCES "accounts"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "recurring_rules" ADD CONSTRAINT "recurring_rules_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "recurring_rules" ADD CONSTRAINT "recurring_rules_toAccountId_fkey" FOREIGN KEY ("toAccountId") REFERENCES "accounts"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
