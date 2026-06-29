import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { JobsModule } from '../jobs/jobs.module';
import { OnboardingController } from './onboarding.controller';
import { SetupController } from './setup.controller';
import { OnboardingService } from './onboarding.service';

@Module({ imports: [AiModule, JobsModule], controllers: [OnboardingController, SetupController], providers: [OnboardingService], exports: [OnboardingService] })
export class OnboardingModule {}
