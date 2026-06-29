import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../database/prisma.service';

@ApiTags('First Installation')
@Controller('setup')
export class SetupController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('status')
  async status() {
    const initialized = (await this.prisma.user.count()) > 0;
    return {
      initialized,
      next: initialized ? 'login' : 'bootstrap-owner',
      bootstrapEndpoint: '/api/v1/auth/bootstrap',
      loginEndpoint: '/api/v1/auth/login',
      guideEndpoint: '/api/v1/setup/guide',
    };
  }

  @Get('guide')
  guide() {
    return {
      title: 'SearchWeave OS first-run guide',
      description: 'Complete one guided step at a time. Optional integrations can be skipped and connected later.',
      steps: [
        { id: 'bootstrap-owner', title: 'Create the owner account', required: true },
        { id: 'system-check', title: 'Check database, queue, templates and local AI', required: true },
        { id: 'main-site', title: 'Register the main website', required: true },
        { id: 'strapi', title: 'Connect Strapi and map blog fields', required: true },
        { id: 'ai', title: 'Test built-in AI or connect another provider', required: true },
        { id: 'competitors', title: 'Add direct and search competitors', required: true },
        { id: 'search-data', title: 'Connect Google, Bing and IndexNow', required: false },
        { id: 'cloudflare', title: 'Connect Cloudflare for DNS and verification', required: false },
        { id: 'servers', title: 'Register remote deployment or worker servers', required: false },
        { id: 'automation', title: 'Choose the automation and approval policy', required: true },
        { id: 'first-analysis', title: 'Run the initial sync, crawls and comparison', required: true },
      ],
      safety: 'Publishing, DNS, deployment and destructive changes remain governed by workspace policy and approvals.',
    };
  }
}
