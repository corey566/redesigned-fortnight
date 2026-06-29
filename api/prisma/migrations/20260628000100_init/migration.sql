-- Initial SearchWeave OS schema generated from prisma/schema.prisma

CREATE TYPE "UserRole" AS ENUM ('OWNER', 'ADMIN', 'SEO_MANAGER', 'CONTENT_MANAGER', 'REVIEWER', 'ANALYST', 'VIEWER');
CREATE TYPE "AutonomyMode" AS ENUM ('ADVISORY', 'APPROVAL', 'CONTROLLED', 'AUTONOMOUS');
CREATE TYPE "SiteType" AS ENUM ('MAIN', 'NICHE_ROOT', 'NICHE_SUBDOMAIN');
CREATE TYPE "SiteStatus" AS ENUM ('DRAFT', 'CONNECTING', 'ACTIVE', 'PAUSED', 'DEPLOYING', 'ERROR', 'ARCHIVED');
CREATE TYPE "CompetitorStatus" AS ENUM ('ACTIVE', 'PAUSED', 'ARCHIVED');
CREATE TYPE "OpportunityType" AS ENUM ('CONTENT_GAP', 'CONTENT_REFRESH', 'INTERNAL_LINK', 'TECHNICAL_SEO', 'METADATA', 'IMAGE', 'SCHEMA', 'NICHE_SITE', 'BACKLINK_EARNED');
CREATE TYPE "OpportunityStatus" AS ENUM ('NEW', 'REVIEWED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED');
CREATE TYPE "Priority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE "ContentStatus" AS ENUM ('IDEA', 'BRIEF', 'DRAFT', 'REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "RunStatus" AS ENUM ('QUEUED', 'RUNNING', 'WAITING_APPROVAL', 'SUCCEEDED', 'FAILED', 'CANCELLED');
CREATE TYPE "IntegrationStatus" AS ENUM ('DISCONNECTED', 'CONNECTING', 'CONNECTED', 'DEGRADED', 'ERROR');
CREATE TYPE "IntegrationType" AS ENUM ('STRAPI', 'GOOGLE_SEARCH_CONSOLE', 'GOOGLE_ANALYTICS', 'CLOUDFLARE', 'BING_WEBMASTER', 'INDEXNOW', 'GITHUB', 'SMTP', 'WEBHOOK', 'OBJECT_STORAGE', 'CUSTOM');
CREATE TYPE "AiProviderType" AS ENUM ('INTERNAL_OLLAMA', 'OLLAMA', 'OPENAI', 'ANTHROPIC', 'GEMINI', 'OPENAI_COMPATIBLE');
CREATE TYPE "MessageRole" AS ENUM ('SYSTEM', 'USER', 'ASSISTANT', 'TOOL');
CREATE TYPE "RiskLevel" AS ENUM ('READ', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'EXECUTED', 'FAILED');
CREATE TYPE "ServerStatus" AS ENUM ('PENDING', 'ONLINE', 'OFFLINE', 'DEGRADED', 'REVOKED');
CREATE TYPE "AgentCommandType" AS ENUM ('HEALTH_CHECK', 'READ_LOGS', 'DOCKER_COMPOSE_PULL', 'DOCKER_COMPOSE_UP', 'DOCKER_COMPOSE_RESTART', 'VERIFY_HTTP');
CREATE TYPE "CommandStatus" AS ENUM ('QUEUED', 'CLAIMED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

CREATE TABLE "User" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "email" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "role" "UserRole" NOT NULL DEFAULT 'OWNER',
  "disabled" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "User_email_key" UNIQUE ("email")
);

CREATE TABLE "Workspace" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "projectId" TEXT,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "timezone" TEXT NOT NULL DEFAULT 'Asia/Colombo',
  "autonomyMode" "AutonomyMode" NOT NULL DEFAULT 'CONTROLLED',
  "automationPaused" BOOLEAN NOT NULL DEFAULT FALSE,
  "allowHighRiskAuto" BOOLEAN NOT NULL DEFAULT FALSE,
  "settings" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Workspace_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Workspace_projectId_key" UNIQUE ("projectId"),
  CONSTRAINT "Workspace_slug_key" UNIQUE ("slug")
);

CREATE TABLE "WorkspaceMembership" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" "UserRole" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkspaceMembership_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WorkspaceMembership_workspaceId_userId_key" UNIQUE ("workspaceId", "userId")
);

CREATE TABLE "Site" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "hostname" TEXT NOT NULL,
  "type" "SiteType" NOT NULL DEFAULT 'MAIN',
  "status" "SiteStatus" NOT NULL DEFAULT 'DRAFT',
  "isPrimary" BOOLEAN NOT NULL DEFAULT FALSE,
  "topic" TEXT,
  "language" TEXT NOT NULL DEFAULT 'en',
  "country" TEXT,
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Site_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Site_workspaceId_url_key" UNIQUE ("workspaceId", "url")
);

CREATE TABLE "CmsConnection" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "siteId" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'strapi',
  "baseUrl" TEXT NOT NULL,
  "contentTypeUid" TEXT NOT NULL DEFAULT 'blogs',
  "version" TEXT NOT NULL DEFAULT '5',
  "apiTokenEncrypted" TEXT NOT NULL,
  "fieldMapping" JSONB NOT NULL,
  "status" "IntegrationStatus" NOT NULL DEFAULT 'CONNECTING',
  "lastCheckedAt" TIMESTAMP(3),
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CmsConnection_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CmsConnection_siteId_key" UNIQUE ("siteId")
);

CREATE TABLE "Competitor" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "domain" TEXT NOT NULL,
  "status" "CompetitorStatus" NOT NULL DEFAULT 'ACTIVE',
  "kind" TEXT NOT NULL DEFAULT 'search',
  "country" TEXT,
  "language" TEXT NOT NULL DEFAULT 'en',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Competitor_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Competitor_workspaceId_domain_key" UNIQUE ("workspaceId", "domain")
);

CREATE TABLE "ContentItem" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "siteId" TEXT NOT NULL,
  "externalId" TEXT,
  "documentId" TEXT,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "summary" TEXT,
  "bodyText" TEXT,
  "bodyJson" JSONB,
  "seo" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "media" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
  "sourceHash" TEXT,
  "qualityReport" JSONB,
  "lastSyncedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ContentItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ContentItem_siteId_slug_key" UNIQUE ("siteId", "slug")
);

CREATE TABLE "ContentRevision" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "contentItemId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "bodyText" TEXT,
  "bodyJson" JSONB,
  "seo" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "qualityReport" JSONB,
  "changeReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContentRevision_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ContentRevision_contentItemId_version_key" UNIQUE ("contentItemId", "version")
);

CREATE TABLE "CrawlRun" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT,
  "competitorId" TEXT,
  "targetUrl" TEXT NOT NULL,
  "status" "RunStatus" NOT NULL DEFAULT 'QUEUED',
  "maxPages" INTEGER NOT NULL DEFAULT 100,
  "pagesCrawled" INTEGER NOT NULL DEFAULT 0,
  "metrics" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "error" TEXT,
  "startedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrawlRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CrawlPage" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "crawlRunId" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "statusCode" INTEGER NOT NULL,
  "title" TEXT,
  "metaDescription" TEXT,
  "canonical" TEXT,
  "h1" TEXT,
  "headings" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "wordCount" INTEGER NOT NULL DEFAULT 0,
  "internalLinks" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "externalLinks" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "images" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "structuredData" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "contentHash" TEXT,
  "responseMs" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrawlPage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CrawlPage_crawlRunId_url_key" UNIQUE ("crawlRunId", "url")
);

CREATE TABLE "Opportunity" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "siteId" TEXT,
  "competitorId" TEXT,
  "type" "OpportunityType" NOT NULL,
  "status" "OpportunityStatus" NOT NULL DEFAULT 'NEW',
  "priority" "Priority" NOT NULL DEFAULT 'MEDIUM',
  "title" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "evidence" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "actionPlan" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Opportunity_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Integration" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "type" "IntegrationType" NOT NULL,
  "provider" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "status" "IntegrationStatus" NOT NULL DEFAULT 'DISCONNECTED',
  "config" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "secretsEncrypted" TEXT,
  "lastSyncAt" TIMESTAMP(3),
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Integration_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Integration_workspaceId_type_name_key" UNIQUE ("workspaceId", "type", "name")
);

CREATE TABLE "AiProvider" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "type" "AiProviderType" NOT NULL,
  "name" TEXT NOT NULL,
  "baseUrl" TEXT,
  "model" TEXT NOT NULL,
  "embeddingModel" TEXT,
  "apiKeyEncrypted" TEXT,
  "isDefault" BOOLEAN NOT NULL DEFAULT FALSE,
  "enabled" BOOLEAN NOT NULL DEFAULT TRUE,
  "config" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiProvider_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AiProvider_workspaceId_name_key" UNIQUE ("workspaceId", "name")
);

CREATE TABLE "AgentConversation" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "context" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AgentConversation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AgentMessage" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "conversationId" TEXT NOT NULL,
  "role" "MessageRole" NOT NULL,
  "content" TEXT NOT NULL,
  "toolCallId" TEXT,
  "toolCalls" JSONB,
  "provider" TEXT,
  "model" TEXT,
  "usage" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AgentMessage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Workflow" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "enabled" BOOLEAN NOT NULL DEFAULT TRUE,
  "triggerType" TEXT NOT NULL,
  "schedule" TEXT,
  "definition" JSONB NOT NULL,
  "lastRunAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Workflow_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Workflow_workspaceId_name_key" UNIQUE ("workspaceId", "name")
);

CREATE TABLE "WorkflowRun" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workflowId" TEXT NOT NULL,
  "status" "RunStatus" NOT NULL DEFAULT 'QUEUED',
  "input" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "output" JSONB,
  "error" TEXT,
  "startedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkflowRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JobRecord" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "queueJobId" TEXT,
  "status" "RunStatus" NOT NULL DEFAULT 'QUEUED',
  "progress" INTEGER NOT NULL DEFAULT 0,
  "payload" JSONB NOT NULL,
  "result" JSONB,
  "error" TEXT,
  "startedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "JobRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Approval" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "requestedById" TEXT NOT NULL,
  "actionType" TEXT NOT NULL,
  "targetType" TEXT,
  "targetId" TEXT,
  "riskLevel" "RiskLevel" NOT NULL,
  "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "reason" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "result" JSONB,
  "expiresAt" TIMESTAMP(3),
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Approval_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Server" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "hostname" TEXT NOT NULL,
  "status" "ServerStatus" NOT NULL DEFAULT 'PENDING',
  "agentTokenHash" TEXT NOT NULL,
  "commandSecretEncrypted" TEXT NOT NULL,
  "publicKey" TEXT,
  "capabilities" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "metrics" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "managedRoot" TEXT NOT NULL DEFAULT '/opt/seo-sites',
  "lastSeenAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Server_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Server_workspaceId_hostname_key" UNIQUE ("workspaceId", "hostname")
);

CREATE TABLE "AgentCommand" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "serverId" TEXT NOT NULL,
  "type" "AgentCommandType" NOT NULL,
  "status" "CommandStatus" NOT NULL DEFAULT 'QUEUED',
  "payload" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "result" JSONB,
  "error" TEXT,
  "signature" TEXT NOT NULL,
  "claimedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AgentCommand_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SiteTemplate" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "manifest" JSONB NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SiteTemplate_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SiteTemplate_workspaceId_slug_version_key" UNIQUE ("workspaceId", "slug", "version")
);

CREATE TABLE "SiteDeployment" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "siteId" TEXT NOT NULL,
  "serverId" TEXT NOT NULL,
  "templateId" TEXT NOT NULL,
  "status" "RunStatus" NOT NULL DEFAULT 'QUEUED',
  "hostname" TEXT NOT NULL,
  "manifest" JSONB NOT NULL,
  "result" JSONB,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SiteDeployment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DocumentationPage" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "bodyMarkdown" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "published" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DocumentationPage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DocumentationPage_workspaceId_slug_key" UNIQUE ("workspaceId", "slug")
);

CREATE TABLE "AuditLog" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "workspaceId" TEXT,
  "userId" TEXT,
  "action" TEXT NOT NULL,
  "entityType" TEXT,
  "entityId" TEXT,
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "ipAddress" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "WorkspaceMembership" ADD CONSTRAINT "WorkspaceMembership_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkspaceMembership" ADD CONSTRAINT "WorkspaceMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Site" ADD CONSTRAINT "Site_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CmsConnection" ADD CONSTRAINT "CmsConnection_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Competitor" ADD CONSTRAINT "Competitor_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ContentItem" ADD CONSTRAINT "ContentItem_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ContentRevision" ADD CONSTRAINT "ContentRevision_contentItemId_fkey" FOREIGN KEY ("contentItemId") REFERENCES "ContentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrawlRun" ADD CONSTRAINT "CrawlRun_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrawlRun" ADD CONSTRAINT "CrawlRun_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrawlRun" ADD CONSTRAINT "CrawlRun_competitorId_fkey" FOREIGN KEY ("competitorId") REFERENCES "Competitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrawlPage" ADD CONSTRAINT "CrawlPage_crawlRunId_fkey" FOREIGN KEY ("crawlRunId") REFERENCES "CrawlRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Opportunity" ADD CONSTRAINT "Opportunity_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Opportunity" ADD CONSTRAINT "Opportunity_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Opportunity" ADD CONSTRAINT "Opportunity_competitorId_fkey" FOREIGN KEY ("competitorId") REFERENCES "Competitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Integration" ADD CONSTRAINT "Integration_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiProvider" ADD CONSTRAINT "AiProvider_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AgentConversation" ADD CONSTRAINT "AgentConversation_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AgentConversation" ADD CONSTRAINT "AgentConversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AgentMessage" ADD CONSTRAINT "AgentMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AgentConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Workflow" ADD CONSTRAINT "Workflow_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkflowRun" ADD CONSTRAINT "WorkflowRun_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "Workflow"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobRecord" ADD CONSTRAINT "JobRecord_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Approval" ADD CONSTRAINT "Approval_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Approval" ADD CONSTRAINT "Approval_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Server" ADD CONSTRAINT "Server_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AgentCommand" ADD CONSTRAINT "AgentCommand_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SiteTemplate" ADD CONSTRAINT "SiteTemplate_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SiteDeployment" ADD CONSTRAINT "SiteDeployment_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SiteDeployment" ADD CONSTRAINT "SiteDeployment_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SiteDeployment" ADD CONSTRAINT "SiteDeployment_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "SiteTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentationPage" ADD CONSTRAINT "DocumentationPage_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "WorkspaceMembership_userId_idx" ON "WorkspaceMembership"("userId");
CREATE INDEX "Site_workspaceId_status_idx" ON "Site"("workspaceId", "status");
CREATE INDEX "Competitor_workspaceId_status_idx" ON "Competitor"("workspaceId", "status");
CREATE INDEX "ContentItem_siteId_status_idx" ON "ContentItem"("siteId", "status");
CREATE INDEX "CrawlRun_workspaceId_status_idx" ON "CrawlRun"("workspaceId", "status");
CREATE INDEX "CrawlRun_siteId_idx" ON "CrawlRun"("siteId");
CREATE INDEX "CrawlRun_competitorId_idx" ON "CrawlRun"("competitorId");
CREATE INDEX "CrawlPage_crawlRunId_statusCode_idx" ON "CrawlPage"("crawlRunId", "statusCode");
CREATE INDEX "Opportunity_workspaceId_status_priority_idx" ON "Opportunity"("workspaceId", "status", "priority");
CREATE INDEX "Opportunity_siteId_idx" ON "Opportunity"("siteId");
CREATE INDEX "Integration_workspaceId_status_idx" ON "Integration"("workspaceId", "status");
CREATE INDEX "AiProvider_workspaceId_enabled_isDefault_idx" ON "AiProvider"("workspaceId", "enabled", "isDefault");
CREATE INDEX "AgentConversation_workspaceId_userId_updatedAt_idx" ON "AgentConversation"("workspaceId", "userId", "updatedAt");
CREATE INDEX "AgentMessage_conversationId_createdAt_idx" ON "AgentMessage"("conversationId", "createdAt");
CREATE INDEX "WorkflowRun_workflowId_status_idx" ON "WorkflowRun"("workflowId", "status");
CREATE INDEX "JobRecord_workspaceId_status_createdAt_idx" ON "JobRecord"("workspaceId", "status", "createdAt");
CREATE INDEX "Approval_workspaceId_status_createdAt_idx" ON "Approval"("workspaceId", "status", "createdAt");
CREATE INDEX "Server_workspaceId_status_idx" ON "Server"("workspaceId", "status");
CREATE INDEX "AgentCommand_serverId_status_createdAt_idx" ON "AgentCommand"("serverId", "status", "createdAt");
CREATE INDEX "SiteTemplate_enabled_category_idx" ON "SiteTemplate"("enabled", "category");
CREATE INDEX "SiteDeployment_siteId_status_idx" ON "SiteDeployment"("siteId", "status");
CREATE INDEX "SiteDeployment_serverId_status_idx" ON "SiteDeployment"("serverId", "status");
CREATE INDEX "DocumentationPage_category_sortOrder_idx" ON "DocumentationPage"("category", "sortOrder");
CREATE INDEX "AuditLog_workspaceId_createdAt_idx" ON "AuditLog"("workspaceId", "createdAt");
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");
