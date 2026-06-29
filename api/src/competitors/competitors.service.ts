import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateCompetitorDto } from './competitors.dto';
@Injectable()
export class CompetitorsService {
  constructor(private readonly prisma: PrismaService) {}
  list(workspaceId: string) { return this.prisma.competitor.findMany({ where: { workspaceId }, orderBy: { createdAt: 'desc' } }); }
  create(workspaceId: string, dto: CreateCompetitorDto) {
    const domain = dto.domain.replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase();
    return this.prisma.competitor.create({ data: { workspaceId, name: dto.name, domain, kind: dto.kind ?? 'search', country: dto.country, language: dto.language ?? 'en' } });
  }
}
