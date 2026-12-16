import { Inject, Injectable } from '@nestjs/common';
import type {
  BatchAddSprintItemsResponse,
  CreateSprintInput,
  SprintDto,
  SprintStatus,
  UpdateSprintInput,
} from '@ktask/contracts';
import {
  SPRINT_CAPACITY_REPOSITORY,
  SPRINT_ITEM_REPOSITORY,
  SPRINT_REPOSITORY,
  type SprintCapacityRepository,
  type SprintItemRepository,
  type SprintRepository,
} from './application/ports/planning.repositories';
import { PlanningUseCase } from './application/use-cases/planning.use-case';
import type {
  Sprint,
  SprintItem,
  SprintMemberCapacity,
} from './domain/planning.entity';

/** Public facade for Analytics, Testing, AI, MCP. */
@Injectable()
export class PlanningFacade {
  constructor(
    @Inject(SPRINT_REPOSITORY) private readonly sprints: SprintRepository,
    @Inject(SPRINT_ITEM_REPOSITORY)
    private readonly sprintItems: SprintItemRepository,
    @Inject(SPRINT_CAPACITY_REPOSITORY)
    private readonly capacities: SprintCapacityRepository,
    private readonly useCase: PlanningUseCase,
  ) {}

  findSprintById(id: string): Promise<Sprint | null> {
    return this.sprints.findById(id);
  }

  listSprintsByProject(
    projectId: string,
    status?: SprintStatus,
  ): Promise<Sprint[]> {
    return this.sprints.listByProject(projectId, status);
  }

  listSprintsByProjects(projectIds: readonly string[]): Promise<Sprint[]> {
    return this.sprints.listByProjects(projectIds);
  }

  listSprintItems(sprintId: string): Promise<SprintItem[]> {
    return this.sprintItems.listBySprint(sprintId);
  }

  listCapacities(sprintId: string): Promise<SprintMemberCapacity[]> {
    return this.capacities.listBySprint(sprintId);
  }

  // ---- User-scoped UseCase delegation for MCP & AI ----

  listSprintsForUser(
    actorId: string,
    projectId: string,
    status?: SprintStatus,
  ): Promise<SprintDto[]> {
    return this.useCase.listSprints(actorId, projectId, status);
  }

  getSprintForUser(actorId: string, sprintId: string): Promise<SprintDto> {
    return this.useCase.getSprint(actorId, sprintId);
  }

  createSprintForUser(
    actorId: string,
    projectId: string,
    input: CreateSprintInput,
  ): Promise<SprintDto> {
    return this.useCase.createSprint(actorId, projectId, input);
  }

  updateSprintForUser(
    actorId: string,
    sprintId: string,
    input: UpdateSprintInput,
  ): Promise<SprintDto> {
    return this.useCase.updateSprint(actorId, sprintId, input);
  }

  startSprintForUser(actorId: string, sprintId: string): Promise<SprintDto> {
    return this.useCase.startSprint(actorId, sprintId);
  }

  closeSprintForUser(actorId: string, sprintId: string): Promise<SprintDto> {
    return this.useCase.closeSprint(actorId, sprintId);
  }

  addItemsToSprintForUser(
    actorId: string,
    sprintId: string,
    workItemIds: readonly string[],
  ): Promise<BatchAddSprintItemsResponse> {
    return this.useCase.batchAddItemsToSprint(actorId, sprintId, workItemIds);
  }

  removeItemFromSprintForUser(
    actorId: string,
    sprintId: string,
    workItemId: string,
  ): Promise<void> {
    return this.useCase.removeItemFromSprint(actorId, sprintId, workItemId);
  }
}
