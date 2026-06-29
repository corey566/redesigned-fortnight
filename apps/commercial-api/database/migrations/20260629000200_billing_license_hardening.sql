ALTER TABLE "Organization"
  ADD COLUMN "subscriptionPlan" TEXT,
  ADD COLUMN "subscriptionCurrentPeriodEnd" TIMESTAMP(3);

ALTER TABLE "License"
  ADD COLUMN "activationKeyEncrypted" TEXT,
  ADD COLUMN "source" TEXT NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "sourceReference" TEXT;

CREATE UNIQUE INDEX "License_source_sourceReference_key"
  ON "License"("source", "sourceReference")
  WHERE "sourceReference" IS NOT NULL;

CREATE TABLE "StripeEvent" (
  "id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 1,
  "lastError" TEXT,
  "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StripeEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "StripeEvent_status_updatedAt_idx"
  ON "StripeEvent"("status", "updatedAt");
