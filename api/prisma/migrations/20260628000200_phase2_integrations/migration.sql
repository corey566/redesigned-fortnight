-- Phase 2: OAuth, webmaster/analytics metrics, URL inspection, media, and sync history

ALTER TABLE "CmsConnection"
ADD COLUMN "settings" JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE "OAuthState" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "integrationName" TEXT NOT NULL,
  "stateHash" TEXT NOT NULL,
  "scopes" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "returnUrl" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OAuthState_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "IntegrationSyncRun" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "integrationId" TEXT NOT NULL,
  "operation" TEXT NOT NULL,
  "status" "RunStatus" NOT NULL DEFAULT 'QUEUED',
  "input" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "metrics" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "error" TEXT,
  "startedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IntegrationSyncRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SearchMetric" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'google_search_console',
  "date" DATE NOT NULL,
  "dimensionKey" TEXT NOT NULL,
  "dimensions" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "clicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "impressions" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "position" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SearchMetric_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AnalyticsMetric" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'google_analytics',
  "date" DATE NOT NULL,
  "dimensionKey" TEXT NOT NULL,
  "dimensions" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "metrics" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AnalyticsMetric_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UrlInspection" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT NOT NULL,
  "inspectedUrl" TEXT NOT NULL,
  "verdict" TEXT,
  "coverageState" TEXT,
  "indexingState" TEXT,
  "robotsTxtState" TEXT,
  "lastCrawlTime" TIMESTAMP(3),
  "pageFetchState" TEXT,
  "googleCanonical" TEXT,
  "userCanonical" TEXT,
  "raw" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "inspectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UrlInspection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MediaAsset" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT NOT NULL,
  "contentItemId" TEXT,
  "provider" TEXT NOT NULL DEFAULT 'strapi',
  "externalId" TEXT,
  "name" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "mimeType" TEXT,
  "sizeBytes" INTEGER,
  "width" INTEGER,
  "height" INTEGER,
  "alternativeText" TEXT,
  "caption" TEXT,
  "provenance" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OAuthState_stateHash_key" ON "OAuthState"("stateHash");
CREATE INDEX "OAuthState_workspaceId_provider_expiresAt_idx" ON "OAuthState"("workspaceId", "provider", "expiresAt");

CREATE INDEX "IntegrationSyncRun_workspaceId_status_createdAt_idx" ON "IntegrationSyncRun"("workspaceId", "status", "createdAt");
CREATE INDEX "IntegrationSyncRun_integrationId_createdAt_idx" ON "IntegrationSyncRun"("integrationId", "createdAt");

CREATE UNIQUE INDEX "SearchMetric_siteId_source_date_dimensionKey_key" ON "SearchMetric"("siteId", "source", "date", "dimensionKey");
CREATE INDEX "SearchMetric_workspaceId_date_idx" ON "SearchMetric"("workspaceId", "date");
CREATE INDEX "SearchMetric_siteId_date_idx" ON "SearchMetric"("siteId", "date");

CREATE UNIQUE INDEX "AnalyticsMetric_siteId_source_date_dimensionKey_key" ON "AnalyticsMetric"("siteId", "source", "date", "dimensionKey");
CREATE INDEX "AnalyticsMetric_workspaceId_date_idx" ON "AnalyticsMetric"("workspaceId", "date");
CREATE INDEX "AnalyticsMetric_siteId_date_idx" ON "AnalyticsMetric"("siteId", "date");

CREATE INDEX "UrlInspection_workspaceId_inspectedAt_idx" ON "UrlInspection"("workspaceId", "inspectedAt");
CREATE INDEX "UrlInspection_siteId_inspectedUrl_inspectedAt_idx" ON "UrlInspection"("siteId", "inspectedUrl", "inspectedAt");

CREATE INDEX "MediaAsset_workspaceId_createdAt_idx" ON "MediaAsset"("workspaceId", "createdAt");
CREATE INDEX "MediaAsset_siteId_contentItemId_idx" ON "MediaAsset"("siteId", "contentItemId");

ALTER TABLE "OAuthState"
ADD CONSTRAINT "OAuthState_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "OAuthState_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "IntegrationSyncRun"
ADD CONSTRAINT "IntegrationSyncRun_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "IntegrationSyncRun_integrationId_fkey" FOREIGN KEY ("integrationId") REFERENCES "Integration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SearchMetric"
ADD CONSTRAINT "SearchMetric_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "SearchMetric_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AnalyticsMetric"
ADD CONSTRAINT "AnalyticsMetric_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "AnalyticsMetric_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "UrlInspection"
ADD CONSTRAINT "UrlInspection_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "UrlInspection_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MediaAsset"
ADD CONSTRAINT "MediaAsset_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "MediaAsset_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "MediaAsset_contentItemId_fkey" FOREIGN KEY ("contentItemId") REFERENCES "ContentItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
