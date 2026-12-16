import { Inject, Injectable } from '@nestjs/common';
import { uuidv7 } from 'uuidv7';
import type {
  AddRetroItemInput,
  BatchAddSprintItemsResponse,
  BoardDto,
  CreateBoardInput,
  CreateRetroInput,
  CreateSprintInput,
  RetroDto,
  SetSprintCapacityInput,
  SprintDto,
  SprintMemberCapacityDto,
  SprintStatus,
  UpdateSprintInput,
} from '@ktask/contracts';
import { UnitOfWork } from '../../../../core/database/unit-of-work';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import { IdentityFacade } from '../../../identity';
import { ProjectsFacade } from '../../../projects';
import { WorkItemsFacade } from '../../../work-items';
import {
  assertSprintsAllowedForProject,
  COMPLETED_SPRINT_ADD_ERROR,
  getRetroColumns,
  isValidRetroColumn,
  validateSprintDateRange,
  validateSprintTransition,
} from '../../domain/planning.policy';
import type { Board, Retrospective, Sprint } from '../../domain/planning.entity';
import {
  BOARD_REPOSITORY,
  type BoardRepository,
  RETRO_REPOSITORY,
  type RetroRepository,
  SPRINT_CAPACITY_REPOSITORY,
  SPRINT_ITEM_REPOSITORY,
  SPRINT_REPOSITORY,
  type SprintCapacityRepository,
  type SprintItemRepository,
  type SprintRepository,
} from '../ports/planning.repositories';

const HOURS_PER_STORY_POINT = 4;

@Injectable()
export class PlanningUseCase {
  constructor(
    @Inject(BOARD_REPOSITORY) private readonly boards: BoardRepository,
    @Inject(SPRINT_REPOSITORY) private readonly sprints: SprintRepository,
    @Inject(SPRINT_ITEM_REPOSITORY)
    private readonly sprintItems: SprintItemRepository,
    @Inject(SPRINT_CAPACITY_REPOSITORY)
    private readonly capacities: SprintCapacityRepository,
    @Inject(RETRO_REPOSITORY) private readonly retros: RetroRepository,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    private readonly identity: IdentityFacade,
    private readonly uow: UnitOfWork,
  ) {}

  // ---- Boards ----

  async listBoards(actorId: string, projectId: string): Promise<BoardDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const list = await this.boards.listByProject(projectId);
    if (list.length === 0) {
      const project = await this.projects.getProjectSummary(projectId);
      if (project) {
        const created = await this.boards.create({
          id: uuidv7(),
          projectId,
          name: `${project.name} Board`,
          isDefault: true,
          actorId,
        });
        return [this.toBoardDto(created)];
      }
    }
    return list.map((b) => this.toBoardDto(b));
  }

  async getBoard(actorId: string, boardId: string): Promise<BoardDto> {
    const board = await this.boards.findById(boardId);
    if (!board) throw new NotFoundError('Board not found.');
    await this.projects.ensurePermission(board.projectId, actorId, 'ProjectRead');
    return this.toBoardDto(board);
  }

  async createBoard(actorId: string, input: CreateBoardInput): Promise<BoardDto> {
    await this.projects.ensurePermission(
      input.projectId,
      actorId,
      'BoardManage',
    );
    const created = await this.boards.create({
      id: uuidv7(),
      projectId: input.projectId,
      name: input.name,
      isDefault: input.isDefault ?? false,
      actorId,
    });
    return this.toBoardDto(created);
  }

  // ---- Sprints ----

  async listSprints(
    actorId: string,
    projectId: string,
    status?: SprintStatus,
  ): Promise<SprintDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const list = await this.sprints.listByProject(projectId, status);
    return this.enrichSprints(projectId, list, false);
  }

  async getSprint(actorId: string, sprintId: string): Promise<SprintDto> {
    const sprint = await this.sprints.findById(sprintId);
    if (!sprint) throw new NotFoundError('Sprint not found.');
    await this.projects.ensurePermission(sprint.projectId, actorId, 'ProjectRead');
    const [dto] = await this.enrichSprints(sprint.projectId, [sprint], true);
    return dto;
  }

  async createSprint(
    actorId: string,
    projectId: string,
    input: CreateSprintInput,
  ): Promise<SprintDto> {
    await this.projects.ensurePermission(projectId, actorId, 'SprintManage');
    const project = await this.projects.getProjectSummary(projectId);
    if (!project) throw new NotFoundError('Project not found.');
    const kanbanErr = assertSprintsAllowedForProject(project.type);
    if (kanbanErr) throw new BadRequestError(kanbanErr);

    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    const dateErr = validateSprintDateRange(startDate, endDate);
    if (dateErr) throw new BadRequestError(dateErr);

    const sprint = await this.sprints.create({
      id: uuidv7(),
      projectId,
      name: input.name,
      goal: input.goal ?? null,
      startDate,
      endDate,
      actorId,
    });
    const [dto] = await this.enrichSprints(projectId, [sprint], true);
    return dto;
  }

  async updateSprint(
    actorId: string,
    sprintId: string,
    input: UpdateSprintInput,
  ): Promise<SprintDto> {
    const sprint = await this.sprints.findById(sprintId);
    if (!sprint) throw new NotFoundError('Sprint not found.');
    await this.projects.ensurePermission(
      sprint.projectId,
      actorId,
      'SprintManage',
    );
    const startDate = input.startDate ? new Date(input.startDate) : sprint.startDate;
    const endDate = input.endDate ? new Date(input.endDate) : sprint.endDate;
    const dateErr = validateSprintDateRange(startDate, endDate);
    if (dateErr) throw new BadRequestError(dateErr);

    const updated = await this.sprints.update(sprintId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.goal !== undefined ? { goal: input.goal } : {}),
      ...(input.startDate !== undefined ? { startDate } : {}),
      ...(input.endDate !== undefined ? { endDate } : {}),
    });
    if (!updated) throw new NotFoundError('Sprint not found.');
    const [dto] = await this.enrichSprints(updated.projectId, [updated], true);
    return dto;
  }

  async startSprint(actorId: string, sprintId: string): Promise<SprintDto> {
    const sprint = await this.sprints.findById(sprintId);
    if (!sprint) throw new NotFoundError('Sprint not found.');
    await this.projects.ensurePermission(
      sprint.projectId,
      actorId,
      'SprintManage',
    );
    const err = validateSprintTransition(sprint.status, 'start');
    if (err) throw new BadRequestError(err);

    const now = new Date();
    const updated = await this.sprints.update(sprintId, {
      status: 'Active',
      startedAt: now,
      startDate: sprint.startDate ?? now,
    });
    if (!updated) throw new NotFoundError('Sprint not found.');
    const [dto] = await this.enrichSprints(updated.projectId, [updated], true);
    return dto;
  }

  async closeSprint(actorId: string, sprintId: string): Promise<SprintDto> {
    const sprint = await this.sprints.findById(sprintId);
    if (!sprint) throw new NotFoundError('Sprint not found.');
    await this.projects.ensurePermission(
      sprint.projectId,
      actorId,
      'SprintManage',
    );
    const err = validateSprintTransition(sprint.status, 'close');
    if (err) throw new BadRequestError(err);

    const now = new Date();
    const updated = await this.sprints.update(sprintId, {
      status: 'Completed',
      completedAt: now,
      endDate: now,
    });
    if (!updated) throw new NotFoundError('Sprint not found.');
    const [dto] = await this.enrichSprints(updated.projectId, [updated], true);
    return dto;
  }

  async addItemToSprint(
    actorId: string,
    sprintId: string,
    workItemId: string,
  ): Promise<void> {
    const sprint = await this.sprints.findById(sprintId);
    if (!sprint) throw new NotFoundError('Sprint not found.');
    await this.projects.ensurePermission(
      sprint.projectId,
      actorId,
      'WorkItemWrite',
    );
    if (sprint.status === 'Completed') {
      throw new BadRequestError(COMPLETED_SPRINT_ADD_ERROR);
    }

    const item = await this.workItems.findById(workItemId);
    if (!item || item.projectId !== sprint.projectId) {
      throw new BadRequestError(
        'Work item does not belong to the same project as this sprint.',
      );
    }

    await this.uow.withTransaction(async () => {
      await this.sprintItems.assignToSprint(uuidv7(), sprintId, workItemId);
      await this.workItems.setSprintForItem(workItemId, sprintId, actorId);
    });
  }

  async batchAddItemsToSprint(
    actorId: string,
    sprintId: string,
    workItemIds: readonly string[],
  ): Promise<BatchAddSprintItemsResponse> {
    const sprint = await this.sprints.findById(sprintId);
    if (!sprint) throw new NotFoundError('Sprint not found.');
    await this.projects.ensurePermission(
      sprint.projectId,
      actorId,
      'WorkItemWrite',
    );
    if (sprint.status === 'Completed') {
      throw new BadRequestError(COMPLETED_SPRINT_ADD_ERROR);
    }

    const uniqueIds = Array.from(new Set(workItemIds));
    const found = await this.workItems.findByIds(uniqueIds);
    const byId = new Map(found.map((item) => [item.id, item]));

    const added: string[] = [];
    const alreadyInSprint: string[] = [];
    const skipped: string[] = [];

    const toAdd: string[] = [];
    for (const id of uniqueIds) {
      const item = byId.get(id);
      if (!item || item.projectId !== sprint.projectId) {
        skipped.push(id);
        continue;
      }
      if (item.sprintId === sprintId) {
        alreadyInSprint.push(id);
        continue;
      }
      toAdd.push(id);
    }

    if (toAdd.length > 0) {
      await this.uow.withTransaction(async () => {
        for (const id of toAdd) {
          await this.sprintItems.assignToSprint(uuidv7(), sprintId, id);
          await this.workItems.setSprintForItem(id, sprintId, actorId);
        }
      });
      added.push(...toAdd);
    }

    return { added, alreadyInSprint, skipped };
  }

  async removeItemFromSprint(
    actorId: string,
    sprintId: string,
    workItemId: string,
  ): Promise<void> {
    const sprint = await this.sprints.findById(sprintId);
    if (!sprint) throw new NotFoundError('Sprint not found.');
    await this.projects.ensurePermission(
      sprint.projectId,
      actorId,
      'WorkItemWrite',
    );
    await this.uow.withTransaction(async () => {
      await this.sprintItems.removeFromSprint(sprintId, workItemId);
      const item = await this.workItems.findById(workItemId);
      if (item && item.sprintId === sprintId) {
        await this.workItems.setSprintForItem(workItemId, null, actorId);
      }
    });
  }

  async setSprintCapacity(
    actorId: string,
    sprintId: string,
    input: SetSprintCapacityInput,
  ): Promise<SprintMemberCapacityDto[]> {
    const sprint = await this.sprints.findById(sprintId);
    if (!sprint) throw new NotFoundError('Sprint not found.');
    await this.projects.ensurePermission(
      sprint.projectId,
      actorId,
      'SprintManage',
    );

    const dedup = new Map<string, number>();
    for (const entry of input.capacities) {
      dedup.set(entry.userId, entry.capacityHours);
    }
    await this.capacities.replaceForSprint(
      sprintId,
      Array.from(dedup.entries()).map(([userId, capacityHours]) => ({
        id: uuidv7(),
        userId,
        capacityHours,
      })),
    );
    const [dto] = await this.enrichSprints(sprint.projectId, [sprint], true);
    return dto.capacities ?? [];
  }

  // ---- Retrospectives ----

  async listRetros(actorId: string, projectId: string): Promise<RetroDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const list = await this.retros.listByProject(projectId);
    return this.toRetroDtos(list, actorId);
  }

  async getRetro(actorId: string, retroId: string): Promise<RetroDto> {
    const retro = await this.retros.findById(retroId);
    if (!retro) throw new NotFoundError('Retrospective not found.');
    await this.projects.ensurePermission(retro.projectId, actorId, 'ProjectRead');
    const [dto] = await this.toRetroDtos([retro], actorId);
    return dto;
  }

  async createRetro(
    actorId: string,
    projectId: string,
    input: CreateRetroInput,
  ): Promise<RetroDto> {
    await this.projects.ensurePermission(projectId, actorId, 'SprintManage');
    const project = await this.projects.getProjectSummary(projectId);
    if (!project) throw new NotFoundError('Project not found.');
    const kanbanErr = assertSprintsAllowedForProject(project.type);
    if (kanbanErr) throw new BadRequestError(kanbanErr);

    const created = await this.retros.create({
      id: uuidv7(),
      projectId,
      sprintId: input.sprintId ?? null,
      title: input.title,
      template: input.template,
      actorId,
    });
    const [dto] = await this.toRetroDtos([created], actorId);
    return dto;
  }

  async closeRetro(actorId: string, retroId: string): Promise<RetroDto> {
    const retro = await this.retros.findById(retroId);
    if (!retro) throw new NotFoundError('Retrospective not found.');
    await this.projects.ensurePermission(
      retro.projectId,
      actorId,
      'SprintManage',
    );
    const updated = await this.retros.close(retroId, new Date());
    if (!updated) throw new NotFoundError('Retrospective not found.');
    const [dto] = await this.toRetroDtos([updated], actorId);
    return dto;
  }

  async addRetroItem(
    actorId: string,
    retroId: string,
    input: AddRetroItemInput,
  ): Promise<RetroDto> {
    const retro = await this.retros.findById(retroId);
    if (!retro) throw new NotFoundError('Retrospective not found.');
    await this.projects.ensurePermission(
      retro.projectId,
      actorId,
      'RetroContribute',
    );
    if (retro.status === 'Closed') {
      throw new BadRequestError('Cannot add items to a closed retrospective.');
    }
    if (!isValidRetroColumn(retro.template, input.columnKey)) {
      throw new BadRequestError('Invalid retrospective column for template.');
    }
    const updated = await this.retros.addItem(retroId, {
      id: uuidv7(),
      columnKey: input.columnKey,
      content: input.content,
      authorId: actorId,
      voterIds: [],
      createdAt: new Date(),
    });
    if (!updated) throw new NotFoundError('Retrospective not found.');
    const [dto] = await this.toRetroDtos([updated], actorId);
    return dto;
  }

  async deleteRetroItem(
    actorId: string,
    retroId: string,
    itemId: string,
  ): Promise<RetroDto> {
    const retro = await this.retros.findById(retroId);
    if (!retro) throw new NotFoundError('Retrospective not found.');
    await this.projects.ensurePermission(
      retro.projectId,
      actorId,
      'RetroContribute',
    );
    const target = retro.items.find((i) => i.id === itemId);
    if (!target) throw new NotFoundError('Retrospective item not found.');
    if (target.authorId !== actorId) {
      throw new ForbiddenError('Only the author can delete this retrospective item.');
    }
    const updated = await this.retros.removeItem(retroId, itemId);
    if (!updated) throw new NotFoundError('Retrospective not found.');
    const [dto] = await this.toRetroDtos([updated], actorId);
    return dto;
  }

  async voteRetroItem(
    actorId: string,
    retroId: string,
    itemId: string,
  ): Promise<RetroDto> {
    const retro = await this.retros.findById(retroId);
    if (!retro) throw new NotFoundError('Retrospective not found.');
    await this.projects.ensurePermission(
      retro.projectId,
      actorId,
      'RetroContribute',
    );
    if (retro.status === 'Closed') {
      throw new BadRequestError('Cannot vote on a closed retrospective.');
    }
    if (!retro.items.some((i) => i.id === itemId)) {
      throw new NotFoundError('Retrospective item not found.');
    }
    const updated = await this.retros.toggleVote(retroId, itemId, actorId);
    if (!updated) throw new NotFoundError('Retrospective not found.');
    const [dto] = await this.toRetroDtos([updated], actorId);
    return dto;
  }

  // ---- Helpers ----

  private toBoardDto(board: Board): BoardDto {
    return {
      id: board.id,
      projectId: board.projectId,
      name: board.name,
      isDefault: board.isDefault,
      createdAt: board.createdAt.toISOString(),
    };
  }

  private async enrichSprints(
    projectId: string,
    sprints: readonly Sprint[],
    includeCapacities: boolean,
  ): Promise<SprintDto[]> {
    if (sprints.length === 0) return [];
    const [items, doneStatusIds] = await Promise.all([
      this.workItems.listAllForProjects([projectId], { includeArchived: true }),
      this.projects.getStatusIdsByCategory(projectId, 'Done'),
    ]);
    const doneSet = new Set(doneStatusIds);
    const itemsBySprint = new Map<string, typeof items>();
    for (const item of items) {
      if (!item.sprintId) continue;
      const bucket = itemsBySprint.get(item.sprintId) ?? [];
      bucket.push(item);
      itemsBySprint.set(item.sprintId, bucket);
    }

    const memberIds = includeCapacities
      ? await this.projects.getProjectMemberIds(projectId)
      : [];
    const users =
      memberIds.length > 0 ? await this.identity.findUsersByIds(memberIds) : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    const results: SprintDto[] = [];
    for (const sprint of sprints) {
      const sprintWorkItems = itemsBySprint.get(sprint.id) ?? [];
      let totalPoints = 0;
      let completedPoints = 0;
      for (const item of sprintWorkItems) {
        const pts = item.storyPoints ?? 0;
        totalPoints += pts;
        if (doneSet.has(item.statusId)) completedPoints += pts;
      }

      let capacities: SprintMemberCapacityDto[] | undefined;
      if (includeCapacities) {
        const storedCaps = await this.capacities.listBySprint(sprint.id);
        const capMap = new Map(storedCaps.map((c) => [c.userId, c.capacityHours]));
        const allocHours = new Map<string, number>();
        const allocPoints = new Map<string, number>();
        for (const wi of sprintWorkItems) {
          if (!wi.assigneeId) continue;
          const hrs =
            wi.estimateHours ?? (wi.storyPoints ?? 0) * HOURS_PER_STORY_POINT;
          allocHours.set(wi.assigneeId, (allocHours.get(wi.assigneeId) ?? 0) + hrs);
          allocPoints.set(
            wi.assigneeId,
            (allocPoints.get(wi.assigneeId) ?? 0) + (wi.storyPoints ?? 0),
          );
        }

        const allUserIds = new Set<string>([
          ...memberIds,
          ...capMap.keys(),
          ...allocHours.keys(),
        ]);
        capacities = Array.from(allUserIds).map((uid) => {
          const u = userMap.get(uid);
          return {
            userId: uid,
            displayName: u?.displayName ?? 'Member',
            avatarUrl: u?.avatarUrl ?? null,
            capacityHours: capMap.get(uid) ?? 40,
            allocatedHours: Number((allocHours.get(uid) ?? 0).toFixed(2)),
            allocatedPoints: Number((allocPoints.get(uid) ?? 0).toFixed(2)),
          };
        });
      }

      results.push({
        id: sprint.id,
        projectId: sprint.projectId,
        name: sprint.name,
        goal: sprint.goal,
        status: sprint.status,
        startDate: sprint.startDate.toISOString(),
        endDate: sprint.endDate.toISOString(),
        startedAt: sprint.startedAt?.toISOString() ?? null,
        completedAt: sprint.completedAt?.toISOString() ?? null,
        itemCount: sprintWorkItems.length,
        totalPoints: Number(totalPoints.toFixed(2)),
        completedPoints: Number(completedPoints.toFixed(2)),
        ...(capacities ? { capacities } : {}),
        createdAt: sprint.createdAt.toISOString(),
        updatedAt: sprint.updatedAt.toISOString(),
      });
    }
    return results;
  }

  private async toRetroDtos(
    retros: readonly Retrospective[],
    actorId: string,
  ): Promise<RetroDto[]> {
    const authorIds = Array.from(
      new Set(retros.flatMap((r) => r.items.map((i) => i.authorId))),
    );
    const users =
      authorIds.length > 0 ? await this.identity.findUsersByIds(authorIds) : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return retros.map((r) => ({
      id: r.id,
      projectId: r.projectId,
      sprintId: r.sprintId,
      title: r.title,
      template: r.template,
      status: r.status,
      columns: getRetroColumns(r.template),
      items: r.items.map((item) => ({
        id: item.id,
        columnKey: item.columnKey,
        content: item.content,
        authorId: item.authorId,
        authorName: userMap.get(item.authorId)?.displayName ?? 'Member',
        votes: item.voterIds.length,
        votedByMe: item.voterIds.includes(actorId),
        createdAt: item.createdAt.toISOString(),
      })),
      createdBy: r.createdBy,
      createdAt: r.createdAt.toISOString(),
      closedAt: r.closedAt?.toISOString() ?? null,
    }));
  }
}
