import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity';
import { McpModule } from '../mcp';
import { MetricsModule } from '../metrics';
import { ProjectsModule } from '../projects';
import { WorkspacesModule } from '../workspaces';
import { PublicApiUseCase } from './application/use-cases/public-api.use-case';
import { PublicApiController } from './presentation/http/public-api.controller';

@Module({
  imports: [
    McpModule,
    WorkspacesModule,
    ProjectsModule,
    IdentityModule,
    MetricsModule,
  ],
  controllers: [PublicApiController],
  providers: [PublicApiUseCase],
})
export class PublicApiModule {}
