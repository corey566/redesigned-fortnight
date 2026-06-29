import { BadGatewayException, BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { IntegrationStoreService } from './integration-store.service';

const GSC_SCOPE = 'https://www.googleapis.com/auth/webmasters';
const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';
const SITE_VERIFICATION_SCOPE = 'https://www.googleapis.com/auth/siteverification';

@Injectable()
export class GoogleOAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly integrations: IntegrationStoreService,
  ) {}

  async createAuthorizationUrl(
    workspaceId: string,
    userId: string,
    services: string[] = ['search_console', 'analytics'],
    returnUrl?: string,
  ) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    const redirectUri = this.redirectUri();
    if (!clientId || !this.config.get<string>('GOOGLE_CLIENT_SECRET')) {
      throw new ServiceUnavailableException('Google OAuth client credentials are not configured');
    }
    const safeReturnUrl = this.safeReturnUrl(returnUrl);
    const scopes = new Set<string>(['openid', 'email']);
    if (services.includes('search_console')) scopes.add(GSC_SCOPE);
    if (services.includes('analytics')) scopes.add(GA_SCOPE);
    if (services.includes('site_verification')) scopes.add(SITE_VERIFICATION_SCOPE);
    const state = randomBytes(32).toString('base64url');
    await this.prisma.oAuthState.create({
      data: {
        workspaceId,
        userId,
        provider: 'google',
        integrationName: services.join(','),
        stateHash: this.hash(state),
        scopes: [...scopes],
        returnUrl: safeReturnUrl,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      access_type: 'offline',
      include_granted_scopes: 'true',
      prompt: 'consent',
      scope: [...scopes].join(' '),
      state,
    });
    return { authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params}`, expiresInSeconds: 600 };
  }

  async handleCallback(code: string, state: string) {
    if (!code || !state) throw new BadRequestException('Missing OAuth code or state');
    const oauthState = await this.prisma.oAuthState.findUnique({ where: { stateHash: this.hash(state) } });
    if (!oauthState || oauthState.consumedAt || oauthState.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('OAuth state is invalid or expired');
    }
    const token = await this.exchangeCode(code);
    const scopeText = String(token.scope ?? '');
    const sharedSecrets = {
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      expiresAt: Date.now() + Number(token.expires_in ?? 3600) * 1000,
      scope: scopeText,
      tokenType: token.token_type ?? 'Bearer',
    };
    const requested = oauthState.integrationName.split(',');
    if (requested.includes('search_console') || scopeText.includes('webmasters')) {
      await this.integrations.upsert({
        workspaceId: oauthState.workspaceId,
        type: 'GOOGLE_SEARCH_CONSOLE',
        provider: 'google',
        name: 'Google Search Console',
        config: {},
        secrets: sharedSecrets,
      });
    }
    if (requested.includes('analytics') || scopeText.includes('analytics.readonly')) {
      await this.integrations.upsert({
        workspaceId: oauthState.workspaceId,
        type: 'GOOGLE_ANALYTICS',
        provider: 'google',
        name: 'Google Analytics',
        config: {},
        secrets: sharedSecrets,
      });
    }
    if (requested.includes('site_verification') || scopeText.includes('siteverification')) {
      await this.integrations.upsert({
        workspaceId: oauthState.workspaceId,
        type: 'SITE_VERIFICATION' as any,
        provider: 'google',
        name: 'Google Site Verification',
        config: {},
        secrets: sharedSecrets,
      });
    }
    await this.prisma.oAuthState.update({ where: { id: oauthState.id }, data: { consumedAt: new Date() } });
    return { connected: requested, workspaceId: oauthState.workspaceId, returnUrl: oauthState.returnUrl };
  }

  async accessToken(workspaceId: string, type: 'GOOGLE_SEARCH_CONSOLE' | 'GOOGLE_ANALYTICS' | 'SITE_VERIFICATION') {
    const integration = await this.integrations.get(workspaceId, type);
    const secrets = this.integrations.readSecrets(integration.secretsEncrypted) as Record<string, any>;
    const expiresAt = Number(secrets.expiresAt ?? 0);
    if (secrets.accessToken && expiresAt > Date.now() + 60_000) {
      return { token: String(secrets.accessToken), integration };
    }
    if (!secrets.refreshToken) throw new BadGatewayException('Google refresh token is unavailable; reconnect Google');
    const refreshed = await this.refreshToken(String(secrets.refreshToken));
    await this.integrations.upsert({
      workspaceId,
      type,
      provider: 'google',
      name: integration.name,
      status: 'CONNECTED',
      config: integration.config as Record<string, unknown>,
      secrets: {
        ...secrets,
        accessToken: refreshed.access_token,
        expiresAt: Date.now() + Number(refreshed.expires_in ?? 3600) * 1000,
        scope: refreshed.scope ?? secrets.scope,
      },
    });
    return { token: String(refreshed.access_token), integration };
  }

  private async exchangeCode(code: string) {
    return this.tokenRequest({
      code,
      client_id: this.required('GOOGLE_CLIENT_ID'),
      client_secret: this.required('GOOGLE_CLIENT_SECRET'),
      redirect_uri: this.redirectUri(),
      grant_type: 'authorization_code',
    });
  }

  private async refreshToken(refreshToken: string) {
    return this.tokenRequest({
      refresh_token: refreshToken,
      client_id: this.required('GOOGLE_CLIENT_ID'),
      client_secret: this.required('GOOGLE_CLIENT_SECRET'),
      grant_type: 'refresh_token',
    });
  }

  private async tokenRequest(body: Record<string, string>) {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body),
    });
    const json = (await response.json()) as Record<string, any>;
    if (!response.ok) throw new BadGatewayException(`Google OAuth failed: ${json.error_description ?? json.error ?? response.status}`);
    return json;
  }

  private safeReturnUrl(returnUrl?: string) {
    if (!returnUrl) return undefined;
    const allowed = new URL(this.config.get<string>('APP_UI_URL', 'http://localhost:3000'));
    const candidate = new URL(returnUrl);
    if (candidate.origin !== allowed.origin) {
      throw new BadRequestException('OAuth return URL must use the configured application UI origin');
    }
    return candidate.toString();
  }

  private redirectUri() {
    return this.config.get<string>('GOOGLE_REDIRECT_URI')
      ?? `${this.required('PUBLIC_BASE_URL').replace(/\/$/, '')}/${this.config.get<string>('API_PREFIX', 'api/v1')}/integrations/google/callback`;
  }

  private required(key: string) {
    const value = this.config.get<string>(key);
    if (!value) throw new ServiceUnavailableException(`${key} is not configured`);
    return value;
  }

  private hash(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }
}
