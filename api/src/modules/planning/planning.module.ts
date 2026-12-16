import { Inject, Module, type OnModuleInit } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProjectGuardRegistry } from '../../core/ports/project-guards';
import { IdentityModule } from '../identity';
import { ProjectsModule } from '../projects';
import { WorkItemsModule } from '../work-items';
import {
  BOARD_REPOSITORY,
  RETRO_REPOSITORY,
  SPRINT_CAPACITY_REPOSITORY,
  SPRINT_ITEM_REPOSITORY,
  SPRINT_REPOSITORY,
  type SprintRepository,
} from './application/ports/planning.repositories';
import { PlanningUseCase } from './application/use-cases/planning.use-case';
import {
  MongoBoardRepository,
  MongoRetroRepository,
  MongoSprintCapacityRepository,
  MongoSprintItemRepository,
  MongoSprintRepository,
} from './infrastructure/persistence/mongo-planning.repositories';
import {
  BOARD_MODEL_NAME,
  BoardSchema,
  RETRO_MODEL_NAME,
  RetroSchema,
  SPRINT_CAPACITY_MODEL_NAME,
  SPRINT_ITEM_MODEL_NAME,
  SPRINT_MODEL_NAME,
  SprintCapacitySchema,
  SprintItemSchema,
  SprintSchema,
} from './infrastructure/persistence/planning.schemas';
import { PlanningFacade } from './planning.facade';
import {
  BoardsController,
  RetrosController,
  SprintsController,
} from './presentation/http/planning.controllers';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: BOARD_MODEL_NAME, schema: BoardSchema },
      { name: SPRINT_MODEL_NAME, schema: SprintSchema },
      { name: SPRINT_ITEM_MODEL_NAME, schema: SprintItemSchema },
      { name: SPRINT_CAPACITY_MODEL_NAME, schema: SprintCapacitySchema },
      { name: RETRO_MODEL_NAME, schema: RetroSchema },
    ]),
    IdentityModule,
    ProjectsModule,
    WorkItemsModule,
  ],
  controllers: [BoardsController, SprintsController, RetrosController],
  providers: [
    { provide: BOARD_REPOSITORY, useClass: MongoBoardRepository },
    { provide: SPRINT_REPOSITORY, useClass: MongoSprintRepository },
    { provide: SPRINT_ITEM_REPOSITORY, useClass: MongoSprintItemRepository },
    {
      provide: SPRINT_CAPACITY_REPOSITORY,
      useClass: MongoSprintCapacityRepository,
    },
    { provide: RETRO_REPOSITORY, useClass: MongoRetroRepository },
    PlanningUseCase,
    PlanningFacade,
  ],
  exports: [PlanningFacade],
})
export class PlanningModule implements OnModuleInit {
  constructor(
    private readonly guards: ProjectGuardRegistry,
    @Inject(SPRINT_REPOSITORY) private readonly sprints: SprintRepository,
  ) {}

  onModuleInit(): void {
    this.guards.registerActiveSprintChecker((projectId) =>
      this.sprints.hasActiveOrPlanning(projectId),
    );
  }
}
