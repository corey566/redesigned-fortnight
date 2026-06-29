import { Module } from '@nestjs/common';
import { BrandingController } from './branding.controller';
import { BrandingService } from './branding.service';
import { AiModule } from '../ai/ai.module';
@Module({imports:[AiModule],controllers:[BrandingController],providers:[BrandingService],exports:[BrandingService]})
export class BrandingModule {}
