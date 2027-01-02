CREATE TABLE "invitation_sends" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitation_sends_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "invitation_sends_sentAt_idx" ON "invitation_sends"("sentAt");
