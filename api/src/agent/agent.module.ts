import { Module } from '@nestjs/common';
import { AgentService } from './agent.service';
import { AgentController } from './agent.controller';
import { ToolRegistryService } from './tool-registry.service';
import { PolicyService } from './policy.service';
import { AiModule } from '../ai/ai.module';
import { DashboardModule } from '../dashboard/dashboard.module';
import { OpportunitiesModule } from '../opportunities/opportunities.module';
import { JobsModule } from '../jobs/jobs.module';
import { OnboardingModule } from '../onboarding/onboarding.module';
import { SemanticModule } from '../semantic/semantic.module';
import { DomainsModule } from '../domains/domains.module';
import { BrandingModule } from '../branding/branding.module';
import { DeploymentsModule } from '../deployments/deployments.module';
import { InternalLinksModule } from '../internal-links/internal-links.module';
import { ExperimentsModule } from '../experiments/experiments.module';
import { MediaModule } from '../media/media.module';
import { IntegrationsModule } from '../integrations/integrations.module';

@Module({
  imports: [AiModule, DashboardModule, OpportunitiesModule, JobsModule, OnboardingModule, SemanticModule, DomainsModule, BrandingModule, DeploymentsModule, InternalLinksModule, ExperimentsModule, MediaModule, IntegrationsModule],
  providers: [AgentService, ToolRegistryService, PolicyService],
  controllers: [AgentController],
})
export class AgentModule {}
