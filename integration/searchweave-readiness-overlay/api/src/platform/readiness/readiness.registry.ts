import {
  CapabilityDefinition,
  CapabilityKey,
} from "./readiness.types";

export const CAPABILITY_REGISTRY: Record<
  CapabilityKey,
  CapabilityDefinition
> = {
  crawler: {
    key: "crawler",
    label: "Crawler",
    description:
      "Crawls websites and collects technical and content signals.",
    licenseFeatures: ["crawler"],
    requiredEnvironment: [
      "CRAWLER_USER_AGENT",
      "CRAWLER_MAX_PAGES",
      "CRAWLER_TIMEOUT_MS",
    ],
    settingsRoute: "/app/settings/crawler",
    docsRoute: "/docs/crawler/configuration",
  },

  competitorAnalysis: {
    key: "competitorAnalysis",
    label: "Competitor analysis",
    description:
      "Compares a main site with competitors and creates gap analysis.",
    licenseFeatures: ["competitorAnalysis"],
    integrations: ["ai"],
    settingsRoute: "/app/settings/ai",
    docsRoute: "/docs/research/competitor-analysis",
  },

  aiGeneration: {
    key: "aiGeneration",
    label: "AI generation",
    description:
      "Generates plans, content, recommendations, and automated decisions.",
    licenseFeatures: ["ai"],
    integrations: ["ai"],
    settingsRoute: "/app/settings/ai",
    docsRoute: "/docs/ai/configuration",
  },

  cloudflare: {
    key: "cloudflare",
    label: "Cloudflare",
    description:
      "Imports zones, manages DNS, and controls supported Cloudflare resources.",
    licenseFeatures: ["cloudflare"],
    integrations: ["cloudflare"],
    settingsRoute: "/app/infrastructure/cloudflare?action=connect",
    docsRoute: "/docs/cloudflare/connect-account",
  },

  domainManagement: {
    key: "domainManagement",
    label: "Domain management",
    description:
      "Assigns domains and subdomains to deployment targets.",
    licenseFeatures: ["domains"],
    integrations: ["cloudflare"],
    settingsRoute: "/app/infrastructure/domains",
    docsRoute: "/docs/domains/assign-server",
  },

  externalDeployment: {
    key: "externalDeployment",
    label: "External deployment",
    description:
      "Builds and deploys niche sites on connected external servers.",
    licenseFeatures: ["externalDeployment"],
    integrations: ["externalServer"],
    settingsRoute: "/app/infrastructure/servers?action=add",
    docsRoute: "/docs/servers/connect-agent",
  },

  publishing: {
    key: "publishing",
    label: "Publishing",
    description:
      "Publishes approved content and site changes to deployment targets.",
    licenseFeatures: ["publishing"],
    integrations: ["publishing"],
    settingsRoute: "/app/settings/publishing",
    docsRoute: "/docs/publishing/configuration",
  },

  googleSearchConsole: {
    key: "googleSearchConsole",
    label: "Google Search Console",
    description:
      "Synchronizes search performance, queries, pages, and indexing signals.",
    licenseFeatures: ["googleSearchConsole"],
    integrations: ["google"],
    settingsRoute: "/app/integrations/google?action=connect",
    docsRoute: "/docs/integrations/google-search-console",
  },

  backups: {
    key: "backups",
    label: "Backups",
    description:
      "Creates and verifies application, database, and site backups.",
    licenseFeatures: ["backups"],
    integrations: ["backupStorage"],
    settingsRoute: "/app/settings/backups",
    docsRoute: "/docs/administration/backups",
  },

  updates: {
    key: "updates",
    label: "Application updates",
    description:
      "Downloads and applies signed SearchWeave releases.",
    licenseFeatures: ["updates"],
    requiredEnvironment: ["UPDATE_CHANNEL"],
    settingsRoute: "/app/settings/updates",
    docsRoute: "/docs/administration/updates",
  },
};
