import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { WorkspaceRoles } from '../auth/workspace-roles.decorator';
import { WorkspaceRolesGuard } from '../auth/workspace-roles.guard';
import {
  AnalyticsConfigureDto,
  AnalyticsSyncDto,
  BingConnectDto,
  BingSyncDto,
  CloudflareConnectDto,
  CloudflareDnsDto,
  CloudflareHttpsDto,
  ConfigureSearchConsoleDto,
  GoogleAuthorizeDto,
  IndexNowConnectDto,
  IndexNowSubmitDto,
  InspectUrlDto,
  SearchConsoleSyncDto,
  SubmitSitemapDto,
} from './integrations.dto';
import { IntegrationStoreService } from './integration-store.service';
import { GoogleOAuthService } from './google-oauth.service';
import { SearchConsoleService } from './search-console.service';
import { GoogleAnalyticsService } from './google-analytics.service';
import { CloudflareService } from './cloudflare.service';
import { IndexNowService } from './indexnow.service';
import { BingWebmasterService } from './bing-webmaster.service';
import { GoogleSiteVerificationService } from './google-site-verification.service';

@ApiTags('Workspace Integrations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard, WorkspaceRolesGuard)
@WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.ANALYST)
@Controller('workspaces/:workspaceId/integrations')
export class WorkspaceIntegrationsController {
  constructor(
    private readonly store: IntegrationStoreService,
    private readonly googleOAuth: GoogleOAuthService,
    private readonly searchConsole: SearchConsoleService,
    private readonly analytics: GoogleAnalyticsService,
    private readonly cloudflare: CloudflareService,
    private readonly indexNow: IndexNowService,
    private readonly bing: BingWebmasterService,
    private readonly siteVerification: GoogleSiteVerificationService,
  ) {}

  @Get()
  list(@Param('workspaceId') workspaceId: string) { return this.store.list(workspaceId); }

  @Post('google/authorize-url')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  authorizeGoogle(
    @Param('workspaceId') workspaceId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: GoogleAuthorizeDto,
  ) {
    return this.googleOAuth.createAuthorizationUrl(workspaceId, user.id, dto.services, dto.returnUrl);
  }

  @Get('search-console/properties')
  searchConsoleProperties(@Param('workspaceId') workspaceId: string) {
    return this.searchConsole.listProperties(workspaceId);
  }

  @Post('search-console/configure')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  configureSearchConsole(@Param('workspaceId') workspaceId: string, @Body() dto: ConfigureSearchConsoleDto) {
    return this.searchConsole.configure(workspaceId, dto.siteId, dto.siteUrl);
  }

  @Post('search-console/add-property')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  addSearchConsoleProperty(@Param('workspaceId') workspaceId: string, @Body() body: { siteUrl: string }) {
    return this.searchConsole.addProperty(workspaceId, body.siteUrl);
  }

  @Post('search-console/sync')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  syncSearchConsole(@Param('workspaceId') workspaceId: string, @Body() dto: SearchConsoleSyncDto) {
    return this.searchConsole.sync({ workspaceId, ...dto });
  }

  @Post('search-console/sitemap')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  submitSitemap(@Param('workspaceId') workspaceId: string, @Body() dto: SubmitSitemapDto) {
    return this.searchConsole.submitSitemap(workspaceId, dto.siteId, dto.sitemapUrl);
  }

  @Post('search-console/inspect')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  inspectUrl(@Param('workspaceId') workspaceId: string, @Body() dto: InspectUrlDto) {
    return this.searchConsole.inspect(workspaceId, dto.siteId, dto.inspectedUrl, dto.languageCode);
  }

  @Post('analytics/configure')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  configureAnalytics(@Param('workspaceId') workspaceId: string, @Body() dto: AnalyticsConfigureDto) {
    return this.analytics.configure(workspaceId, dto.siteId, dto.propertyId);
  }

  @Post('analytics/sync')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  syncAnalytics(@Param('workspaceId') workspaceId: string, @Body() dto: AnalyticsSyncDto) {
    return this.analytics.sync({ workspaceId, ...dto });
  }

  @Post('analytics/report')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.ANALYST)
  analyticsReport(
    @Param('workspaceId') workspaceId: string,
    @Body() body: { siteId: string; report: Record<string, unknown> },
  ) {
    return this.analytics.runReport(workspaceId, body.siteId, body.report);
  }

  @Post('cloudflare/connect')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  connectCloudflare(@Param('workspaceId') workspaceId: string, @Body() dto: CloudflareConnectDto) {
    return this.cloudflare.connect(workspaceId, dto.apiToken, dto.zoneId, dto.zoneName);
  }

  @Get('cloudflare/zones')
  cloudflareZones(@Param('workspaceId') workspaceId: string) { return this.cloudflare.listZones(workspaceId); }

  @Get('cloudflare/dns')
  cloudflareDns(@Param('workspaceId') workspaceId: string, @Query('zoneId') zoneId?: string) {
    return this.cloudflare.listDnsRecords(workspaceId, zoneId);
  }

  @Post('cloudflare/dns')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  cloudflareUpsertDns(@Param('workspaceId') workspaceId: string, @Body() dto: CloudflareDnsDto) {
    return this.cloudflare.upsertDnsRecord(workspaceId, dto);
  }

  @Get('cloudflare/https')
  cloudflareHttps(@Param('workspaceId') workspaceId: string, @Query('zoneId') zoneId?: string) {
    return this.cloudflare.getHttpsSettings(workspaceId, zoneId);
  }

  @Post('cloudflare/https')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  cloudflareConfigureHttps(@Param('workspaceId') workspaceId: string, @Body() dto: CloudflareHttpsDto) {
    return this.cloudflare.configureHttps(workspaceId, dto);
  }

  @Delete('cloudflare/zones/:zoneId/dns/:recordId')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  cloudflareDeleteDns(
    @Param('workspaceId') workspaceId: string,
    @Param('zoneId') zoneId: string,
    @Param('recordId') recordId: string,
  ) {
    return this.cloudflare.deleteDnsRecord(workspaceId, zoneId, recordId);
  }

  @Post('indexnow/connect')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  connectIndexNow(@Param('workspaceId') workspaceId: string, @Body() dto: IndexNowConnectDto) {
    return this.indexNow.connect(workspaceId, dto.key, dto.endpoint, dto.keyLocation);
  }

  @Post('indexnow/submit')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  submitIndexNow(@Param('workspaceId') workspaceId: string, @Body() dto: IndexNowSubmitDto) {
    return this.indexNow.submit(workspaceId, dto.urls);
  }


  @Get('site-verification')
  siteVerifications(@Param('workspaceId') workspaceId: string) { return this.siteVerification.list(workspaceId); }

  @Post('site-verification/token')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  createVerificationToken(@Param('workspaceId') workspaceId: string, @Body() body: { siteId: string; method?: 'DNS_TXT' | 'DNS_CNAME' }) {
    return this.siteVerification.createToken(workspaceId, body.siteId, body.method ?? 'DNS_TXT');
  }

  @Post('site-verification/:verificationId/cloudflare')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  configureVerificationDns(@Param('workspaceId') workspaceId: string, @Param('verificationId') verificationId: string, @Body() body: { zoneId: string }) {
    return this.siteVerification.configureCloudflareDns(workspaceId, verificationId, body.zoneId);
  }

  @Post('site-verification/:verificationId/verify')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  verifySite(@Param('workspaceId') workspaceId: string, @Param('verificationId') verificationId: string) {
    return this.siteVerification.verify(workspaceId, verificationId);
  }

  @Post('site-verification/:verificationId/complete')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  completeSiteVerification(
    @Param('workspaceId') workspaceId: string,
    @Param('verificationId') verificationId: string,
    @Body() body: { sitemapUrl?: string },
  ) {
    return this.siteVerification.completeRegistration(workspaceId, verificationId, body.sitemapUrl);
  }

  @Post('bing/connect')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  connectBing(@Param('workspaceId') workspaceId: string, @Body() dto: BingConnectDto) {
    return this.bing.connect(workspaceId, dto.apiKey, dto.siteUrl);
  }

  @Get('bing/sites')
  bingSites(@Param('workspaceId') workspaceId: string) { return this.bing.listSites(workspaceId); }

  @Post('bing/sync')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  syncBing(@Param('workspaceId') workspaceId: string, @Body() dto: BingSyncDto) {
    return this.bing.sync(workspaceId, dto.siteId, dto.siteUrl);
  }
}
