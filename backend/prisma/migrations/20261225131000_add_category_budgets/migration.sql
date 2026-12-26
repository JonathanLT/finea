-- CreateTable
CREATE TABLE "category_budgets" (
    "foyerId" TEXT NOT NULL,
    "category" "TransactionCategory" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "category_budgets_pkey" PRIMARY KEY ("foyerId","category")
);

-- AddForeignKey
ALTER TABLE "category_budgets" ADD CONSTRAINT "category_budgets_foyerId_fkey" FOREIGN KEY ("foyerId") REFERENCES "foyers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
