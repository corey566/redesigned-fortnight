import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

const CONTENT_STATUSES = ['IDEA', 'BRIEF', 'DRAFT', 'REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED'] as const;
type ContentStatusValue = (typeof CONTENT_STATUSES)[number];

@Injectable()
export class ContentService {
  constructor(private readonly prisma: PrismaService) {}

  list(workspaceId: string, siteId?: string, status?: string) {
    const normalizedStatus = status ? this.parseStatus(status) : undefined;
    return this.prisma.contentItem.findMany({
      where: {
        site: { workspaceId },
        ...(siteId ? { siteId } : {}),
        ...(normalizedStatus ? { status: normalizedStatus } : {}),
      },
      orderBy: { updatedAt: 'desc' },
      take: 200,
      include: { site: { select: { id: true, name: true, url: true } } },
    });
  }

  async get(workspaceId: string, id: string) {
    const item = await this.prisma.contentItem.findFirst({
      where: { id, site: { workspaceId } },
      include: {
        site: true,
        revisions: { orderBy: { version: 'desc' } },
        mediaAssets: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!item) throw new NotFoundException('Content item not found');
    return item;
  }

  async revisions(workspaceId: string, id: string) {
    await this.get(workspaceId, id);
    return this.prisma.contentRevision.findMany({ where: { contentItemId: id }, orderBy: { version: 'desc' } });
  }

  private parseStatus(value: string): ContentStatusValue {
    const normalized = value.trim().toUpperCase();
    if (!(CONTENT_STATUSES as readonly string[]).includes(normalized)) {
      throw new BadRequestException(`Unsupported content status: ${value}`);
    }
    return normalized as ContentStatusValue;
  }
}
