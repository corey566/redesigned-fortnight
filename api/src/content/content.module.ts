import { Module } from '@nestjs/common';
import { ContentController } from './content.controller';
import { ContentService } from './content.service';
import { ContentRefreshService } from './content-refresh.service';
import { AiModule } from '../ai/ai.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { RenderedVerificationModule } from '../verification/rendered-verification.module';

@Module({
  imports: [AiModule, IntegrationsModule, RenderedVerificationModule],
  controllers: [ContentController],
  providers: [ContentService, ContentRefreshService],
  exports: [ContentService, ContentRefreshService],
})
export class ContentModule {}
