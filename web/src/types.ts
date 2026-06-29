export type User = {
  id: string;
  email: string;
  name: string;
  role: string;
};

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  autonomyMode: 'ADVISORY' | 'APPROVAL_REQUIRED' | 'CONTROLLED' | 'AUTONOMOUS';
  automationPaused: boolean;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceMembership = {
  role: string;
  workspace: Workspace;
};

export type SetupStatus = {
  initialized: boolean;
  next: 'login' | 'bootstrap-owner';
  bootstrapEndpoint: string;
  loginEndpoint: string;
  guideEndpoint: string;
};

export type Site = {
  id: string;
  name: string;
  url: string;
  hostname: string;
  type: 'MAIN' | 'NICHE_ROOT' | 'NICHE_SUBDOMAIN';
  status: string;
  isPrimary: boolean;
  topic?: string | null;
  language?: string;
  country?: string | null;
  cmsConnection?: {
    status: string;
    provider: string;
    baseUrl: string;
    contentTypeUid: string;
    lastCheckedAt?: string | null;
    lastError?: string | null;
  } | null;
};

export type Competitor = {
  id: string;
  name: string;
  domain: string;
  kind: string;
  country?: string | null;
  language?: string | null;
  status: string;
  createdAt: string;
};

export type Opportunity = {
  id: string;
  type: string;
  title: string;
  description?: string | null;
  status: string;
  priority: string | number;
  score: number;
  evidence?: unknown;
  createdAt: string;
};

export type ContentItem = {
  id: string;
  title: string;
  slug?: string | null;
  status: string;
  summary?: string | null;
  bodyText?: string | null;
  bodyJson?: unknown;
  seo?: { metaTitle?: string | null; metaDescription?: string | null; canonical?: string | null; [key: string]: unknown } | null;
  qualityReport?: unknown;
  updatedAt: string;
  siteId: string;
  site?: { id: string; name: string; url: string };
};

export type JobRecord = {
  id: string;
  type: string;
  status: string;
  progress?: number | null;
  error?: string | null;
  createdAt: string;
  startedAt?: string | null;
  finishedAt?: string | null;
};

export type Integration = {
  id: string;
  type: string;
  name: string;
  status: string;
  lastSyncAt?: string | null;
  lastError?: string | null;
  config?: Record<string, unknown>;
  provider?: string;
  hasSecrets?: boolean;
};

export type DashboardData = {
  workspaceId: string;
  seoPerformance: {
    clicks: number;
    impressions: number;
    ctr: number;
    averagePosition: number;
    changes: Record<string, number>;
  };
  analytics: Record<string, number>;
  seoHealth: { score: number; pagesCrawled: number; technicalIssues: number };
  sites: Array<{ status: string; _count: number }>;
  competitors: number;
  opportunities: Array<{ type: string; status: string; _count: number }>;
  contentPipeline: Array<{ status: string; _count: number }>;
  jobs: Array<{ status: string; _count: number }>;
  servers: Array<{ status: string; _count: number }>;
  integrations: Integration[];
  recentActivity: Array<Record<string, unknown>>;
  generatedAt: string;
};

export type OnboardingStep = {
  id: string;
  title: string;
  description: string;
  required: boolean;
  completed: boolean;
  data: Record<string, unknown>;
};

export type OnboardingData = {
  status: string;
  currentStep: string;
  percent: number;
  requiredComplete: boolean;
  recommendedNextStep: string;
  steps: OnboardingStep[];
  live: Record<string, unknown>;
};

export type DocumentationPage = {
  id?: string;
  slug: string;
  title: string;
  summary?: string | null;
  category?: string | null;
  bodyMarkdown: string;
  sortOrder?: number;
};
