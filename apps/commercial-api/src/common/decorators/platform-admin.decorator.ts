import { SetMetadata } from "@nestjs/common";
export const PLATFORM_ADMIN_KEY = "searchweave:platform-admin";
export const PlatformAdmin = () => SetMetadata(PLATFORM_ADMIN_KEY, true);
