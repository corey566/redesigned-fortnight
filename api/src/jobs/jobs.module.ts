import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { AUTOMATION_QUEUE, JobsService } from './jobs.service';
import { JobsProcessor } from './jobs.processor';
import { JobsController } from './jobs.controller';
import { IntegrationSchedulerService } from './integration-scheduler.service';
import { CrawlerModule } from '../crawler/crawler.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { OpportunitiesModule } from '../opportunities/opportunities.module';
import { ContentModule } from '../content/content.module';
import { SemanticModule } from '../semantic/semantic.module';
import { MediaModule } from '../media/media.module';
import { RenderedVerificationModule } from '../verification/rendered-verification.module';
import { InternalLinksModule } from '../internal-links/internal-links.module';
import { ExperimentsModule } from '../experiments/experiments.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: AUTOMATION_QUEUE }),
    CrawlerModule,
    IntegrationsModule,
    OpportunitiesModule,
    ContentModule,
    SemanticModule,
    MediaModule,
    RenderedVerificationModule,
    InternalLinksModule,
    ExperimentsModule,
  ],
  providers: [JobsService, JobsProcessor, IntegrationSchedulerService],
  controllers: [JobsController],
  exports: [JobsService],
})
export class JobsModule {}
