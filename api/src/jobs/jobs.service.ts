import { InjectQueue } from '@nestjs/bullmq';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Queue } from 'bullmq';
import { distinctUntilChanged, from, interval, map, startWith, switchMap } from 'rxjs';
import { PrismaService } from '../database/prisma.service';
import { jsonInput } from '../common/prisma-json';

export const AUTOMATION_QUEUE = 'automation';

@Injectable()
export class JobsService {
  constructor(
    @InjectQueue(AUTOMATION_QUEUE) private readonly queue: Queue,
    private readonly prisma: PrismaService,
  ) {}

  async enqueue(
    workspaceId: string,
    type: string,
    payload: Record<string, unknown>,
    options: { ignorePause?: boolean; delay?: number } = {},
  ) {
    const workspace = await this.prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace) throw new NotFoundException('Workspace not found');
    if (workspace.automationPaused && !options.ignorePause) {
      throw new ConflictException('Workspace automation is paused');
    }
    const record = await this.prisma.jobRecord.create({
      data: { workspaceId, type, payload: jsonInput(payload), status: 'QUEUED' },
    });
    const job = await this.queue.add(
      type,
      { ...payload, workspaceId, recordId: record.id },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: 500,
        removeOnFail: 500,
        delay: options.delay,
      },
    );
    return this.prisma.jobRecord.update({
      where: { id: record.id },
      data: { queueJobId: String(job.id) },
    });
  }

  list(workspaceId: string) {
    return this.prisma.jobRecord.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async get(workspaceId: string, id: string) {
    const record = await this.prisma.jobRecord.findFirst({ where: { id, workspaceId } });
    if (!record) throw new NotFoundException('Job not found');
    return record;
  }

  async cancel(workspaceId: string, id: string) {
    const record = await this.get(workspaceId, id);
    if (record.queueJobId) {
      const job = await this.queue.getJob(record.queueJobId);
      if (job) {
        const state = await job.getState();
        if (['waiting', 'delayed', 'paused'].includes(state)) await job.remove();
      }
    }
    return this.prisma.jobRecord.update({
      where: { id: record.id },
      data: { status: 'CANCELLED', finishedAt: new Date(), error: 'Cancelled by user' },
    });
  }

  async retry(workspaceId: string, id: string) {
    const record = await this.get(workspaceId, id);
    if (!['FAILED', 'CANCELLED'].includes(record.status)) {
      throw new ConflictException('Only failed or cancelled jobs can be retried');
    }
    return this.enqueue(workspaceId, record.type, record.payload as Record<string, unknown>, { ignorePause: true });
  }

  stream(workspaceId: string) {
    return interval(2000).pipe(
      startWith(0),
      switchMap(() => from(this.prisma.jobRecord.findMany({
        where: { workspaceId },
        orderBy: { updatedAt: 'desc' },
        take: 30,
      }))),
      map((jobs) => ({ data: { type: 'jobs.snapshot', jobs, at: new Date().toISOString() } })),
      distinctUntilChanged((a, b) => JSON.stringify(a.data.jobs) === JSON.stringify(b.data.jobs)),
    );
  }

  async progress(recordId: string, progress: number, result?: Record<string, unknown>) {
    return this.prisma.jobRecord.update({
      where: { id: recordId },
      data: { progress: Math.max(0, Math.min(100, Math.round(progress))), ...(result ? { result: jsonInput(result) } : {}) },
    });
  }
}
