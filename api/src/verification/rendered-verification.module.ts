import { Module } from '@nestjs/common';
import { RenderedVerificationController } from './rendered-verification.controller';
import { RenderedVerificationService } from './rendered-verification.service';
@Module({controllers:[RenderedVerificationController],providers:[RenderedVerificationService],exports:[RenderedVerificationService]})
export class RenderedVerificationModule {}
