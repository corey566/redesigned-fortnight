export type CommercialPlan = "professional" | "agency" | "enterprise";

export interface PlanEntitlements {
  edition: CommercialPlan;
  features: string[];
  limits: Record<string, number>;
  maximumActivations: number;
  offlineGraceDays: number;
}

export const PLAN_ENTITLEMENTS: Record<CommercialPlan, PlanEntitlements> = {
  professional: {
    edition: "professional",
    features: [
      "crawler",
      "ai",
      "cloudflare",
      "domains",
      "publishing",
      "backups",
      "updates",
    ],
    limits: {
      workspaces: 3,
      users: 5,
      domains: 25,
      servers: 5,
      nicheSites: 50,
    },
    maximumActivations: 1,
    offlineGraceDays: 10,
  },
  agency: {
    edition: "agency",
    features: [
      "crawler",
      "competitorAnalysis",
      "ai",
      "cloudflare",
      "domains",
      "externalDeployment",
      "publishing",
      "googleSearchConsole",
      "backups",
      "updates",
    ],
    limits: {
      workspaces: 10,
      users: 25,
      domains: 100,
      servers: 20,
      nicheSites: 250,
    },
    maximumActivations: 5,
    offlineGraceDays: 10,
  },
  enterprise: {
    edition: "enterprise",
    features: ["*"],
    limits: {
      workspaces: 100,
      users: 500,
      domains: 1000,
      servers: 100,
      nicheSites: 5000,
    },
    maximumActivations: 20,
    offlineGraceDays: 14,
  },
};

export function isCommercialPlan(value: string): value is CommercialPlan {
  return value === "professional" || value === "agency" || value === "enterprise";
}
