import { Body, Controller, Get, MessageEvent, Param, Post, Sse, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Observable } from 'rxjs';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import {
  AnalyticsJobDto,
  BingJobDto,
  ContentRefreshJobDto,
  CrawlJobDto,
  ExperimentEvaluateJobDto,
  ImageGenerateJobDto,
  IndexNowJobDto,
  InternalLinksJobDto,
  MemoryReindexJobDto,
  RenderedVerifyJobDto,
  SearchConsoleJobDto,
  SiteJobDto,
} from './jobs.dto';
import { JobsService } from './jobs.service';

@ApiTags('Jobs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@Controller('workspaces/:workspaceId/jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  list(@Param('workspaceId') workspaceId: string) { return this.jobs.list(workspaceId); }

  @Sse('stream/live')
  stream(@Param('workspaceId') workspaceId: string): Observable<MessageEvent> { return this.jobs.stream(workspaceId); }

  @Get(':jobId')
  get(@Param('workspaceId') workspaceId: string, @Param('jobId') jobId: string) { return this.jobs.get(workspaceId, jobId); }

  @Post(':jobId/cancel')
  cancel(@Param('workspaceId') workspaceId: string, @Param('jobId') jobId: string) { return this.jobs.cancel(workspaceId, jobId); }

  @Post(':jobId/retry')
  retry(@Param('workspaceId') workspaceId: string, @Param('jobId') jobId: string) { return this.jobs.retry(workspaceId, jobId); }

  @Post('crawl')
  crawl(@Param('workspaceId') workspaceId: string, @Body() dto: CrawlJobDto) { return this.jobs.enqueue(workspaceId, 'crawl', { ...dto }); }

  @Post('strapi-sync')
  sync(@Param('workspaceId') workspaceId: string, @Body() dto: SiteJobDto) { return this.jobs.enqueue(workspaceId, 'strapi-sync', { ...dto }); }

  @Post('search-console-sync')
  searchConsoleSync(@Param('workspaceId') workspaceId: string, @Body() dto: SearchConsoleJobDto) {
    return this.jobs.enqueue(workspaceId, 'search-console-sync', { ...dto });
  }

  @Post('analytics-sync')
  analyticsSync(@Param('workspaceId') workspaceId: string, @Body() dto: AnalyticsJobDto) {
    return this.jobs.enqueue(workspaceId, 'analytics-sync', { ...dto });
  }

  @Post('bing-sync')
  bingSync(@Param('workspaceId') workspaceId: string, @Body() dto: BingJobDto) { return this.jobs.enqueue(workspaceId, 'bing-sync', { ...dto }); }

  @Post('content-refresh')
  contentRefresh(@Param('workspaceId') workspaceId: string, @Body() dto: ContentRefreshJobDto) {
    return this.jobs.enqueue(workspaceId, 'content-refresh', { ...dto });
  }

  @Post('indexnow-submit')
  indexNow(@Param('workspaceId') workspaceId: string, @Body() dto: IndexNowJobDto) {
    return this.jobs.enqueue(workspaceId, 'indexnow-submit', { ...dto });
  }

  @Post('analyze-opportunities')
  analyze(@Param('workspaceId') workspaceId: string) { return this.jobs.enqueue(workspaceId, 'analyze-opportunities', {}); }

  @Post('memory-reindex')
  memoryReindex(@Param('workspaceId') workspaceId: string, @Body() dto: MemoryReindexJobDto) {
    return this.jobs.enqueue(workspaceId, 'memory-reindex', { ...dto });
  }

  @Post('image-generate')
  imageGenerate(@Param('workspaceId') workspaceId: string, @Body() dto: ImageGenerateJobDto) {
    return this.jobs.enqueue(workspaceId, 'image-generate', { ...dto });
  }

  @Post('rendered-verify')
  renderedVerify(@Param('workspaceId') workspaceId: string, @Body() dto: RenderedVerifyJobDto) {
    return this.jobs.enqueue(workspaceId, 'rendered-verify', { ...dto });
  }

  @Post('internal-links-scan')
  internalLinksScan(@Param('workspaceId') workspaceId: string, @Body() dto: InternalLinksJobDto) {
    return this.jobs.enqueue(workspaceId, 'internal-links-scan', { ...dto });
  }

  @Post('experiment-evaluate')
  experimentEvaluate(@Param('workspaceId') workspaceId: string, @Body() dto: ExperimentEvaluateJobDto) {
    return this.jobs.enqueue(workspaceId, 'experiment-evaluate', { ...dto });
  }
}
