-- Phase 3: guided onboarding, semantic memory, media provenance,
-- domain planning, branding, deployment rollback, page verification,
-- internal links, site verification, and performance learning.

ALTER TYPE "IntegrationType" ADD VALUE IF NOT EXISTS 'PEXELS';
ALTER TYPE "IntegrationType" ADD VALUE IF NOT EXISTS 'UNSPLASH';
ALTER TYPE "IntegrationType" ADD VALUE IF NOT EXISTS 'PIXABAY';
ALTER TYPE "IntegrationType" ADD VALUE IF NOT EXISTS 'COMFYUI';
ALTER TYPE "IntegrationType" ADD VALUE IF NOT EXISTS 'STABLE_DIFFUSION';
ALTER TYPE "IntegrationType" ADD VALUE IF NOT EXISTS 'OPENAI_IMAGE';
ALTER TYPE "IntegrationType" ADD VALUE IF NOT EXISTS 'S3_COMPATIBLE';
ALTER TYPE "IntegrationType" ADD VALUE IF NOT EXISTS 'SITE_VERIFICATION';

ALTER TYPE "AgentCommandType" ADD VALUE IF NOT EXISTS 'APPLY_SITE_DEPLOYMENT';
ALTER TYPE "AgentCommandType" ADD VALUE IF NOT EXISTS 'CREATE_SITE_SNAPSHOT';
ALTER TYPE "AgentCommandType" ADD VALUE IF NOT EXISTS 'RESTORE_SITE_SNAPSHOT';
ALTER TYPE "AgentCommandType" ADD VALUE IF NOT EXISTS 'STOP_SITE_DEPLOYMENT';
ALTER TYPE "AgentCommandType" ADD VALUE IF NOT EXISTS 'PROVISION_REVERSE_PROXY';

CREATE EXTENSION IF NOT EXISTS vector;

ALTER TABLE "Site" ADD COLUMN "domainId" TEXT;
ALTER TABLE "SiteDeployment" ADD COLUMN "signature" TEXT;
ALTER TABLE "SiteDeployment" ADD COLUMN "activatedAt" TIMESTAMP(3);
ALTER TABLE "MediaAsset" ADD COLUMN "sourceType" TEXT NOT NULL DEFAULT 'OWNED';
ALTER TABLE "MediaAsset" ADD COLUMN "license" JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "MediaAsset" ADD COLUMN "attribution" JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "MediaAsset" ADD COLUMN "checksum" TEXT;
ALTER TABLE "MediaAsset" ADD COLUMN "qualityScore" INTEGER;

CREATE TABLE "Domain" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "parentDomainId" TEXT,
  "hostname" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
  "provider" TEXT,
  "dnsZoneId" TEXT,
  "registrar" TEXT,
  "expiresAt" TIMESTAMP(3),
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Domain_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OnboardingProgress" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'NOT_STARTED',
  "currentStep" TEXT NOT NULL DEFAULT 'welcome',
  "steps" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "discovered" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "preferences" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OnboardingProgress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SemanticDocument" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT,
  "contentItemId" TEXT,
  "sourceType" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "title" TEXT,
  "content" TEXT NOT NULL,
  "contentHash" TEXT NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "embedding" vector(768),
  "embeddingModel" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SemanticDocument_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DomainPlan" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "mainSiteId" TEXT,
  "mode" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "parentDomain" TEXT,
  "proposedHostname" TEXT NOT NULL,
  "alternatives" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "rationale" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "confidence" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "config" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DomainPlan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BrandKit" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT,
  "name" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "strategy" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "tokens" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "logoBrief" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "assets" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BrandKit_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeploymentSnapshot" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "deploymentId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "label" TEXT NOT NULL,
  "manifest" JSONB NOT NULL,
  "files" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "checksum" TEXT,
  "storagePath" TEXT,
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "restoredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeploymentSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ImageRequest" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT,
  "contentItemId" TEXT,
  "resultAssetId" TEXT,
  "provider" TEXT NOT NULL,
  "prompt" TEXT NOT NULL,
  "negativePrompt" TEXT,
  "width" INTEGER,
  "height" INTEGER,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "provenance" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ImageRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InternalLinkSuggestion" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT NOT NULL,
  "sourceContentItemId" TEXT NOT NULL,
  "targetContentItemId" TEXT NOT NULL,
  "anchor" TEXT NOT NULL,
  "insertionAfterText" TEXT,
  "proposedHtml" TEXT NOT NULL,
  "confidence" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'PROPOSED',
  "evidence" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "appliedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InternalLinkSuggestion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RenderedPageCheck" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT NOT NULL,
  "contentItemId" TEXT,
  "url" TEXT NOT NULL,
  "statusCode" INTEGER NOT NULL,
  "title" TEXT,
  "metaDescription" TEXT,
  "h1" TEXT,
  "canonical" TEXT,
  "schemaCount" INTEGER NOT NULL DEFAULT 0,
  "imageCount" INTEGER NOT NULL DEFAULT 0,
  "internalLinkCount" INTEGER NOT NULL DEFAULT 0,
  "score" INTEGER NOT NULL DEFAULT 0,
  "expected" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "actual" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "issues" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RenderedPageCheck_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SiteVerification" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "method" TEXT NOT NULL,
  "token" TEXT,
  "dnsRecordId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "raw" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SiteVerification_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SeoExperiment" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT NOT NULL,
  "contentItemId" TEXT,
  "opportunityId" TEXT,
  "kind" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PLANNED',
  "hypothesis" TEXT NOT NULL,
  "successMetric" TEXT NOT NULL,
  "baseline" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "action" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "outcome" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "score" DOUBLE PRECISION,
  "startedAt" TIMESTAMP(3),
  "evaluateAfter" TIMESTAMP(3),
  "evaluatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SeoExperiment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LearningProfile" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "weights" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "evidence" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LearningProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Domain_workspaceId_hostname_key" ON "Domain"("workspaceId", "hostname");
CREATE INDEX "Domain_workspaceId_status_idx" ON "Domain"("workspaceId", "status");
CREATE INDEX "Domain_parentDomainId_idx" ON "Domain"("parentDomainId");
CREATE INDEX "Site_domainId_idx" ON "Site"("domainId");
CREATE UNIQUE INDEX "OnboardingProgress_workspaceId_key" ON "OnboardingProgress"("workspaceId");
CREATE UNIQUE INDEX "SemanticDocument_workspaceId_sourceType_sourceId_key" ON "SemanticDocument"("workspaceId", "sourceType", "sourceId");
CREATE INDEX "SemanticDocument_workspaceId_sourceType_idx" ON "SemanticDocument"("workspaceId", "sourceType");
CREATE INDEX "SemanticDocument_siteId_idx" ON "SemanticDocument"("siteId");
CREATE INDEX "SemanticDocument_embedding_hnsw_idx" ON "SemanticDocument" USING hnsw ("embedding" vector_cosine_ops);
CREATE UNIQUE INDEX "DomainPlan_workspaceId_proposedHostname_key" ON "DomainPlan"("workspaceId", "proposedHostname");
CREATE INDEX "DomainPlan_workspaceId_status_confidence_idx" ON "DomainPlan"("workspaceId", "status", "confidence");
CREATE INDEX "BrandKit_workspaceId_status_idx" ON "BrandKit"("workspaceId", "status");
CREATE INDEX "BrandKit_siteId_idx" ON "BrandKit"("siteId");
CREATE UNIQUE INDEX "DeploymentSnapshot_deploymentId_version_key" ON "DeploymentSnapshot"("deploymentId", "version");
CREATE INDEX "DeploymentSnapshot_deploymentId_createdAt_idx" ON "DeploymentSnapshot"("deploymentId", "createdAt");
CREATE INDEX "ImageRequest_workspaceId_status_createdAt_idx" ON "ImageRequest"("workspaceId", "status", "createdAt");
CREATE INDEX "ImageRequest_siteId_createdAt_idx" ON "ImageRequest"("siteId", "createdAt");
CREATE UNIQUE INDEX "InternalLinkSuggestion_sourceContentItemId_targetContentItemId_anchor_key" ON "InternalLinkSuggestion"("sourceContentItemId", "targetContentItemId", "anchor");
CREATE INDEX "InternalLinkSuggestion_workspaceId_status_confidence_idx" ON "InternalLinkSuggestion"("workspaceId", "status", "confidence");
CREATE INDEX "InternalLinkSuggestion_siteId_createdAt_idx" ON "InternalLinkSuggestion"("siteId", "createdAt");
CREATE INDEX "RenderedPageCheck_workspaceId_checkedAt_idx" ON "RenderedPageCheck"("workspaceId", "checkedAt");
CREATE INDEX "RenderedPageCheck_siteId_url_checkedAt_idx" ON "RenderedPageCheck"("siteId", "url", "checkedAt");
CREATE UNIQUE INDEX "SiteVerification_siteId_provider_method_key" ON "SiteVerification"("siteId", "provider", "method");
CREATE INDEX "SiteVerification_workspaceId_status_idx" ON "SiteVerification"("workspaceId", "status");
CREATE INDEX "SeoExperiment_workspaceId_status_evaluateAfter_idx" ON "SeoExperiment"("workspaceId", "status", "evaluateAfter");
CREATE INDEX "SeoExperiment_siteId_createdAt_idx" ON "SeoExperiment"("siteId", "createdAt");
CREATE UNIQUE INDEX "LearningProfile_workspaceId_key" ON "LearningProfile"("workspaceId");

ALTER TABLE "Domain" ADD CONSTRAINT "Domain_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Domain" ADD CONSTRAINT "Domain_parentDomainId_fkey" FOREIGN KEY ("parentDomainId") REFERENCES "Domain"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Site" ADD CONSTRAINT "Site_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "Domain"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OnboardingProgress" ADD CONSTRAINT "OnboardingProgress_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SemanticDocument" ADD CONSTRAINT "SemanticDocument_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SemanticDocument" ADD CONSTRAINT "SemanticDocument_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SemanticDocument" ADD CONSTRAINT "SemanticDocument_contentItemId_fkey" FOREIGN KEY ("contentItemId") REFERENCES "ContentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DomainPlan" ADD CONSTRAINT "DomainPlan_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DomainPlan" ADD CONSTRAINT "DomainPlan_mainSiteId_fkey" FOREIGN KEY ("mainSiteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BrandKit" ADD CONSTRAINT "BrandKit_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BrandKit" ADD CONSTRAINT "BrandKit_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeploymentSnapshot" ADD CONSTRAINT "DeploymentSnapshot_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "SiteDeployment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ImageRequest" ADD CONSTRAINT "ImageRequest_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ImageRequest" ADD CONSTRAINT "ImageRequest_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ImageRequest" ADD CONSTRAINT "ImageRequest_contentItemId_fkey" FOREIGN KEY ("contentItemId") REFERENCES "ContentItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ImageRequest" ADD CONSTRAINT "ImageRequest_resultAssetId_fkey" FOREIGN KEY ("resultAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "InternalLinkSuggestion" ADD CONSTRAINT "InternalLinkSuggestion_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InternalLinkSuggestion" ADD CONSTRAINT "InternalLinkSuggestion_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InternalLinkSuggestion" ADD CONSTRAINT "InternalLinkSuggestion_sourceContentItemId_fkey" FOREIGN KEY ("sourceContentItemId") REFERENCES "ContentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InternalLinkSuggestion" ADD CONSTRAINT "InternalLinkSuggestion_targetContentItemId_fkey" FOREIGN KEY ("targetContentItemId") REFERENCES "ContentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RenderedPageCheck" ADD CONSTRAINT "RenderedPageCheck_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RenderedPageCheck" ADD CONSTRAINT "RenderedPageCheck_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RenderedPageCheck" ADD CONSTRAINT "RenderedPageCheck_contentItemId_fkey" FOREIGN KEY ("contentItemId") REFERENCES "ContentItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SiteVerification" ADD CONSTRAINT "SiteVerification_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SiteVerification" ADD CONSTRAINT "SiteVerification_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SeoExperiment" ADD CONSTRAINT "SeoExperiment_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SeoExperiment" ADD CONSTRAINT "SeoExperiment_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SeoExperiment" ADD CONSTRAINT "SeoExperiment_contentItemId_fkey" FOREIGN KEY ("contentItemId") REFERENCES "ContentItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SeoExperiment" ADD CONSTRAINT "SeoExperiment_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LearningProfile" ADD CONSTRAINT "LearningProfile_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
