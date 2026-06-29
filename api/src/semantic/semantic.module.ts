import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { SemanticController } from './semantic.controller';
import { SemanticService } from './semantic.service';

@Module({ imports: [AiModule], controllers: [SemanticController], providers: [SemanticService], exports: [SemanticService] })
export class SemanticModule {}
