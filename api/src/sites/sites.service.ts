import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateSiteDto } from './sites.dto';
@Injectable()
export class SitesService {
  constructor(private readonly prisma: PrismaService) {}
  list(workspaceId: string) { return this.prisma.site.findMany({ where: { workspaceId }, include: { cmsConnection: true }, orderBy: { createdAt: 'desc' } }); }
  async get(workspaceId: string, siteId: string) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, workspaceId }, include: { cmsConnection: true, deployments: true } });
    if (!site) throw new NotFoundException('Site not found');
    return site;
  }
  async create(workspaceId: string, dto: CreateSiteDto) {
    if (dto.isPrimary) await this.prisma.site.updateMany({ where: { workspaceId, isPrimary: true }, data: { isPrimary: false } });
    return this.prisma.site.create({ data: { workspaceId, ...dto, language: dto.language ?? 'en' } });
  }
}
