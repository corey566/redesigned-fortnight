import { Module } from '@nestjs/common';
import { InternalLinksController } from './internal-links.controller';
import { InternalLinksService } from './internal-links.service';
import { SemanticModule } from '../semantic/semantic.module';
import { IntegrationsModule } from '../integrations/integrations.module';
@Module({imports:[SemanticModule,IntegrationsModule],controllers:[InternalLinksController],providers:[InternalLinksService],exports:[InternalLinksService]})
export class InternalLinksModule {}
