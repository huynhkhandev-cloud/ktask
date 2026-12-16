import { Inject, Module, type OnModuleInit } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProjectGuardRegistry } from '../../core/ports/project-guards';
import { IdentityModule } from '../identity';
import { ProjectsModule } from '../projects';
import {
  REOPEN_REPOSITORY,
  STATUS_TRANSITION_REPOSITORY,
  TIME_LOG_REPOSITORY,
  WORK_ITEM_LINK_REPOSITORY,
  WORK_ITEM_REPOSITORY,
  WORK_ITEM_TEMPLATE_REPOSITORY,
  type WorkItemRepository,
} from './application/ports/work-items.repositories';
import { ReporterResolverService } from './application/use-cases/reporter-resolver.service';
import { WorkItemExtrasUseCase } from './application/use-cases/work-item-extras.use-case';
import { WorkItemsUseCase } from './application/use-cases/work-items.use-case';
import {
  MongoReopenRepository,
  MongoStatusTransitionRepository,
  MongoTimeLogRepository,
  MongoWorkItemLinkRepository,
  MongoWorkItemRepository,
  MongoWorkItemTemplateRepository,
} from './infrastructure/persistence/mongo-work-items.repositories';
import {
  REOPEN_MODEL_NAME,
  STATUS_TRANSITION_MODEL_NAME,
  TIME_LOG_MODEL_NAME,
  TimeLogSchema,
  WORK_ITEM_LINK_MODEL_NAME,
  WORK_ITEM_MODEL_NAME,
  WORK_ITEM_TEMPLATE_MODEL_NAME,
  WorkItemLinkSchema,
  WorkItemReopenSchema,
  WorkItemSchema,
  WorkItemStatusTransitionSchema,
  WorkItemTemplateSchema,
} from './infrastructure/persistence/work-items.schemas';
import { WorkItemsController } from './presentation/http/work-items.controller';
import { WorkItemsFacade } from './work-items.facade';

@Module({
  imports: [
    IdentityModule,
    ProjectsModule,
    MongooseModule.forFeature([
      { name: WORK_ITEM_MODEL_NAME, schema: WorkItemSchema },
      { name: WORK_ITEM_LINK_MODEL_NAME, schema: WorkItemLinkSchema },
      { name: TIME_LOG_MODEL_NAME, schema: TimeLogSchema },
      {
        name: STATUS_TRANSITION_MODEL_NAME,
        schema: WorkItemStatusTransitionSchema,
      },
      { name: REOPEN_MODEL_NAME, schema: WorkItemReopenSchema },
      { name: WORK_ITEM_TEMPLATE_MODEL_NAME, schema: WorkItemTemplateSchema },
    ]),
  ],
  controllers: [WorkItemsController],
  providers: [
    MongoWorkItemRepository,
    { provide: WORK_ITEM_REPOSITORY, useExisting: MongoWorkItemRepository },
    MongoWorkItemLinkRepository,
    {
      provide: WORK_ITEM_LINK_REPOSITORY,
      useExisting: MongoWorkItemLinkRepository,
    },
    MongoTimeLogRepository,
    { provide: TIME_LOG_REPOSITORY, useExisting: MongoTimeLogRepository },
    MongoStatusTransitionRepository,
    {
      provide: STATUS_TRANSITION_REPOSITORY,
      useExisting: MongoStatusTransitionRepository,
    },
    MongoReopenRepository,
    { provide: REOPEN_REPOSITORY, useExisting: MongoReopenRepository },
    MongoWorkItemTemplateRepository,
    {
      provide: WORK_ITEM_TEMPLATE_REPOSITORY,
      useExisting: MongoWorkItemTemplateRepository,
    },
    ReporterResolverService,
    WorkItemsUseCase,
    WorkItemExtrasUseCase,
    WorkItemsFacade,
  ],
  exports: [WorkItemsFacade],
})
export class WorkItemsModule implements OnModuleInit {
  constructor(
    private readonly guards: ProjectGuardRegistry,
    @Inject(WORK_ITEM_REPOSITORY) private readonly items: WorkItemRepository,
  ) {}

  onModuleInit(): void {
    this.guards.registerStatusUsageChecker((projectId, statusId) =>
      this.items.hasItemsInStatus(projectId, statusId),
    );
  }
}
