import { Module } from '@nestjs/common';
import { IntegrationsController } from './integrations.controller';
import { WorkspaceIntegrationsController } from './workspace-integrations.controller';
import { GoogleOAuthController } from './google-oauth.controller';
import { StrapiService } from './strapi.service';
import { IntegrationStoreService } from './integration-store.service';
import { GoogleOAuthService } from './google-oauth.service';
import { SearchConsoleService } from './search-console.service';
import { GoogleAnalyticsService } from './google-analytics.service';
import { CloudflareService } from './cloudflare.service';
import { IndexNowService } from './indexnow.service';
import { BingWebmasterService } from './bing-webmaster.service';
import { GoogleSiteVerificationService } from './google-site-verification.service';

@Module({
  controllers: [IntegrationsController, WorkspaceIntegrationsController, GoogleOAuthController],
  providers: [
    StrapiService,
    IntegrationStoreService,
    GoogleOAuthService,
    SearchConsoleService,
    GoogleAnalyticsService,
    CloudflareService,
    IndexNowService,
    BingWebmasterService,
    GoogleSiteVerificationService,
  ],
  exports: [
    StrapiService,
    IntegrationStoreService,
    SearchConsoleService,
    GoogleAnalyticsService,
    CloudflareService,
    IndexNowService,
    BingWebmasterService,
    GoogleSiteVerificationService,
  ],
})
export class IntegrationsModule {}
