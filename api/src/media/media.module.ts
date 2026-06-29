import { Module } from '@nestjs/common';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { IntegrationsModule } from '../integrations/integrations.module';
import { AiModule } from '../ai/ai.module';
@Module({imports:[IntegrationsModule,AiModule],controllers:[MediaController],providers:[MediaService],exports:[MediaService]})
export class MediaModule {}
