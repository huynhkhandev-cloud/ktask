import { Module, type OnModuleInit } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsageProviderRegistry } from '../../core/ports/usage-providers';
import { IdentityModule } from '../identity';
import { WorkspacesModule } from '../workspaces';
import { WorkspaceMemberRemovedHandler } from './application/event-handlers/workspace-member-removed.handler';
import {
  LABEL_REPOSITORY,
  PROJECT_GROUP_REPOSITORY,
  PROJECT_MEMBER_REPOSITORY,
  PROJECT_REPOSITORY,
  WORKFLOW_REPOSITORY,
} from './application/ports/projects.repositories';
import { LabelsUseCase } from './application/use-cases/labels.use-case';
import { ProjectAuthorizationService } from './application/use-cases/project-authorization.service';
import { ProjectGroupsUseCase } from './application/use-cases/project-groups.use-case';
import { ProjectMembersUseCase } from './application/use-cases/project-members.use-case';
import { ProjectsUseCase } from './application/use-cases/projects.use-case';
import { WorkflowsUseCase } from './application/use-cases/workflows.use-case';
import {
  MongoLabelRepository,
  MongoProjectGroupRepository,
  MongoProjectMemberRepository,
  MongoProjectRepository,
  MongoWorkflowRepository,
} from './infrastructure/persistence/mongo-projects.repositories';
import {
  LABEL_MODEL_NAME,
  LabelSchema,
  PROJECT_GROUP_MODEL_NAME,
  PROJECT_MEMBER_MODEL_NAME,
  PROJECT_MODEL_NAME,
  ProjectGroupSchema,
  ProjectMemberSchema,
  ProjectSchema,
  WORKFLOW_MODEL_NAME,
  WorkflowSchema,
} from './infrastructure/persistence/projects.schemas';
import { ProjectGroupsController } from './presentation/http/project-groups.controller';
import { ProjectsController } from './presentation/http/projects.controller';
import { ProjectsFacade } from './projects.facade';

@Module({
  imports: [
    IdentityModule,
    WorkspacesModule,
    MongooseModule.forFeature([
      { name: PROJECT_GROUP_MODEL_NAME, schema: ProjectGroupSchema },
      { name: PROJECT_MODEL_NAME, schema: ProjectSchema },
      { name: PROJECT_MEMBER_MODEL_NAME, schema: ProjectMemberSchema },
      { name: WORKFLOW_MODEL_NAME, schema: WorkflowSchema },
      { name: LABEL_MODEL_NAME, schema: LabelSchema },
    ]),
  ],
  controllers: [ProjectsController, ProjectGroupsController],
  providers: [
    MongoProjectRepository,
    { provide: PROJECT_REPOSITORY, useExisting: MongoProjectRepository },
    MongoProjectMemberRepository,
    {
      provide: PROJECT_MEMBER_REPOSITORY,
      useExisting: MongoProjectMemberRepository,
    },
    MongoWorkflowRepository,
    { provide: WORKFLOW_REPOSITORY, useExisting: MongoWorkflowRepository },
    MongoLabelRepository,
    { provide: LABEL_REPOSITORY, useExisting: MongoLabelRepository },
    MongoProjectGroupRepository,
    {
      provide: PROJECT_GROUP_REPOSITORY,
      useExisting: MongoProjectGroupRepository,
    },
    ProjectAuthorizationService,
    ProjectsUseCase,
    ProjectMembersUseCase,
    WorkflowsUseCase,
    LabelsUseCase,
    ProjectGroupsUseCase,
    WorkspaceMemberRemovedHandler,
    ProjectsFacade,
  ],
  exports: [ProjectsFacade],
})
export class ProjectsModule implements OnModuleInit {
  constructor(
    private readonly usage: UsageProviderRegistry,
    private readonly facade: ProjectsFacade,
  ) {}

  onModuleInit(): void {
    this.usage.registerProjectCountReader(async () => {
      const ids = await this.facade.listAllProjectIds();
      return ids.length;
    });
  }
}
