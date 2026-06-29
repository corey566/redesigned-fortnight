import { SetMetadata } from "@nestjs/common";
import type { MembershipRole } from "../auth.types.js";
export const ROLES_KEY = "searchweave:roles";
export const Roles = (...roles: MembershipRole[]) => SetMetadata(ROLES_KEY, roles);
