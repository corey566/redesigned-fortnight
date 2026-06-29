import { Module } from '@nestjs/common';
import { WorkspaceAccessController, WorkspacesController } from './workspaces.controller';
import { WorkspacesService } from './workspaces.service';

@Module({
  controllers: [WorkspaceAccessController, WorkspacesController],
  providers: [WorkspacesService],
})
export class WorkspacesModule {}
