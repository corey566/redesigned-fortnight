export type MembershipRole = "OWNER" | "ADMIN" | "BILLING" | "SUPPORT" | "VIEWER";

export interface AuthContext {
  userId: string;
  organizationId: string;
  email: string;
  displayName: string;
  role: MembershipRole;
  isPlatformAdmin: boolean;
  sessionId: string;
}

declare module "express-serve-static-core" {
  interface Request {
    auth?: AuthContext;
  }
}
