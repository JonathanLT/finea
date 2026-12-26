-- A category is now a key of the app or the id of one of the foyer's own.
ALTER TABLE "transactions" ALTER COLUMN "category" TYPE TEXT USING "category"::text;
ALTER TABLE "recurring_rules" ALTER COLUMN "category" TYPE TEXT USING "category"::text;
ALTER TABLE "category_budgets" ALTER COLUMN "category" TYPE TEXT USING "category"::text;
DROP TYPE "TransactionCategory";

CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "foyerId" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "name" TEXT NOT NULL,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "categories_foyerId_idx" ON "categories"("foyerId");
ALTER TABLE "categories" ADD CONSTRAINT "categories_foyerId_fkey" FOREIGN KEY ("foyerId") REFERENCES "foyers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TYPE "ActivitySubject" ADD VALUE 'category';
