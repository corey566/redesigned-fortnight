import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env';
import { DatabaseModule } from './database/database.module';
import { CommonModule } from './common/common.module';
import { AuthModule } from './auth/auth.module';
import { AuditModule } from './audit/audit.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { SitesModule } from './sites/sites.module';
import { CompetitorsModule } from './competitors/competitors.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { CrawlerModule } from './crawler/crawler.module';
import { OpportunitiesModule } from './opportunities/opportunities.module';
import { JobsModule } from './jobs/jobs.module';
import { AiModule } from './ai/ai.module';
import { AgentModule } from './agent/agent.module';
import { InfrastructureModule } from './infrastructure/infrastructure.module';
import { DocumentationModule } from './documentation/documentation.module';
import { WorkspacesModule } from './workspaces/workspaces.module';
import { ContentModule } from './content/content.module';
import { PerformanceModule } from './performance/performance.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { SemanticModule } from './semantic/semantic.module';
import { MediaModule } from './media/media.module';
import { DomainsModule } from './domains/domains.module';
import { BrandingModule } from './branding/branding.module';
import { DeploymentsModule } from './deployments/deployments.module';
import { RenderedVerificationModule } from './verification/rendered-verification.module';
import { InternalLinksModule } from './internal-links/internal-links.module';
import { ExperimentsModule } from './experiments/experiments.module';
import { HealthController } from './health.controller';

@Module({
 imports:[
  ConfigModule.forRoot({isGlobal:true,validate:validateEnv}),
  ThrottlerModule.forRoot([{ttl:60000,limit:120}]),
  BullModule.forRootAsync({inject:[ConfigService],useFactory:(c:ConfigService)=>{const u=new URL(c.getOrThrow<string>('REDIS_URL'));return{connection:{host:u.hostname,port:Number(u.port||6379),username:u.username||undefined,password:u.password||undefined,db:Number(u.pathname.slice(1)||0),...(u.protocol==='rediss:'?{tls:{}}:{})}}}}),
  ScheduleModule.forRoot(),DatabaseModule,CommonModule,AuditModule,AuthModule,DashboardModule,SitesModule,CompetitorsModule,IntegrationsModule,CrawlerModule,OpportunitiesModule,JobsModule,AiModule,AgentModule,InfrastructureModule,DocumentationModule,WorkspacesModule,ContentModule,PerformanceModule,OnboardingModule,SemanticModule,MediaModule,DomainsModule,BrandingModule,DeploymentsModule,RenderedVerificationModule,InternalLinksModule,ExperimentsModule,
 ],controllers:[HealthController]
})
export class AppModule{}
