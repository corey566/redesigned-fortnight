import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { OnboardingPreferencesDto, UpdateOnboardingStepDto } from './onboarding.dto';
import { OnboardingService } from './onboarding.service';

@ApiTags('Guided Onboarding')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@Controller('workspaces/:workspaceId/onboarding')
export class OnboardingController {
  constructor(private readonly service: OnboardingService) {}
  @Get() get(@Param('workspaceId') workspaceId: string) { return this.service.get(workspaceId); }
  @Post('start') start(@Param('workspaceId') workspaceId: string, @Body() dto: OnboardingPreferencesDto) { return this.service.start(workspaceId, { ...dto }); }
  @Post('steps') step(@Param('workspaceId') workspaceId: string, @Body() dto: UpdateOnboardingStepDto) { return this.service.updateStep(workspaceId, dto.step, dto.completed ?? true, dto.data ?? {}); }
  @Post('discover') discover(@Param('workspaceId') workspaceId: string) { return this.service.discover(workspaceId); }
  @Post('initial-analysis')
  initialAnalysis(@Param('workspaceId') workspaceId: string, @Body() body: { mainSiteMaxPages?: number; competitorMaxPages?: number; competitorLimit?: number }) {
    return this.service.runInitialAnalysis(workspaceId, body ?? {});
  }

  @Post('complete') complete(@Param('workspaceId') workspaceId: string) { return this.service.complete(workspaceId); }
  @Post('reset') reset(@Param('workspaceId') workspaceId: string) { return this.service.reset(workspaceId); }
}
