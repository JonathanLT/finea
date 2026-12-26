-- AlterTable
ALTER TABLE "users" ADD COLUMN "notifyUpcoming" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "notifyAlerts" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "notifyMonthly" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "sent_notifications" (
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sent_notifications_pkey" PRIMARY KEY ("userId","key")
);

-- AddForeignKey
ALTER TABLE "sent_notifications" ADD CONSTRAINT "sent_notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
