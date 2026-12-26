-- AlterTable
ALTER TABLE "users" ADD COLUMN "language" TEXT;

-- AlterTable
ALTER TABLE "foyers" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'EUR';
