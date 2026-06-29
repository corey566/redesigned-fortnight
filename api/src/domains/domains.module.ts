import { Module } from '@nestjs/common';
import { DomainsController } from './domains.controller';
import { DomainsService } from './domains.service';
import { AiModule } from '../ai/ai.module';
@Module({imports:[AiModule],controllers:[DomainsController],providers:[DomainsService],exports:[DomainsService]})
export class DomainsModule {}
