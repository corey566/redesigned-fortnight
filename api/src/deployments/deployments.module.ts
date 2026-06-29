import { Module } from '@nestjs/common';
import { DeploymentsController } from './deployments.controller';
import { DeploymentsService } from './deployments.service';
import { InfrastructureModule } from '../infrastructure/infrastructure.module';
import { DomainsModule } from '../domains/domains.module';
import { BrandingModule } from '../branding/branding.module';
import { IntegrationsModule } from '../integrations/integrations.module';
@Module({imports:[InfrastructureModule,DomainsModule,BrandingModule,IntegrationsModule],controllers:[DeploymentsController],providers:[DeploymentsService],exports:[DeploymentsService]})
export class DeploymentsModule {}
