-- One row per change of a budget (037). Those that exist stay in force for every month.
ALTER TABLE "category_budgets" ADD COLUMN "startMonth" DATE NOT NULL DEFAULT '1970-01-01';
ALTER TABLE "category_budgets" ALTER COLUMN "startMonth" DROP DEFAULT;
ALTER TABLE "category_budgets" ADD COLUMN "carryOver" BOOLEAN NOT NULL DEFAULT false;
-- Null: no budget from that month on.
ALTER TABLE "category_budgets" ALTER COLUMN "amountCents" DROP NOT NULL;
ALTER TABLE "category_budgets" DROP CONSTRAINT "category_budgets_pkey";
ALTER TABLE "category_budgets" ADD CONSTRAINT "category_budgets_pkey" PRIMARY KEY ("foyerId", "category", "startMonth");
