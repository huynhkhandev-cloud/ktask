import type { RetroTemplate, SprintStatus } from '@ktask/contracts';
import type {
  Board,
  RetroItem,
  Retrospective,
  Sprint,
  SprintItem,
  SprintMemberCapacity,
} from '../../domain/planning.entity';

export const BOARD_REPOSITORY = Symbol('BoardRepository');
export const SPRINT_REPOSITORY = Symbol('SprintRepository');
export const SPRINT_ITEM_REPOSITORY = Symbol('SprintItemRepository');
export const SPRINT_CAPACITY_REPOSITORY = Symbol('SprintCapacityRepository');
export const RETRO_REPOSITORY = Symbol('RetroRepository');

export interface BoardRepository {
  listByProject(projectId: string): Promise<Board[]>;
  findById(id: string): Promise<Board | null>;
  create(input: {
    id: string;
    projectId: string;
    name: string;
    isDefault: boolean;
    actorId: string;
  }): Promise<Board>;
}

export interface SprintRepository {
  listByProject(projectId: string, status?: SprintStatus): Promise<Sprint[]>;
  listByProjects(projectIds: readonly string[]): Promise<Sprint[]>;
  findById(id: string): Promise<Sprint | null>;
  hasActiveOrPlanning(projectId: string): Promise<boolean>;
  create(input: {
    id: string;
    projectId: string;
    name: string;
    goal: string | null;
    startDate: Date;
    endDate: Date;
    actorId: string;
  }): Promise<Sprint>;
  update(
    id: string,
    patch: Partial<{
      name: string;
      goal: string | null;
      startDate: Date;
      endDate: Date;
      status: SprintStatus;
      startedAt: Date | null;
      completedAt: Date | null;
    }>,
  ): Promise<Sprint | null>;
}

export interface SprintItemRepository {
  listBySprint(sprintId: string): Promise<SprintItem[]>;
  listBySprints(sprintIds: readonly string[]): Promise<SprintItem[]>;
  findByWorkItemId(workItemId: string): Promise<SprintItem | null>;
  assignToSprint(id: string, sprintId: string, workItemId: string): Promise<void>;
  removeFromSprint(sprintId: string, workItemId: string): Promise<boolean>;
}

export interface SprintCapacityRepository {
  listBySprint(sprintId: string): Promise<SprintMemberCapacity[]>;
  replaceForSprint(
    sprintId: string,
    entries: ReadonlyArray<{ id: string; userId: string; capacityHours: number }>,
  ): Promise<SprintMemberCapacity[]>;
}

export interface RetroRepository {
  listByProject(projectId: string): Promise<Retrospective[]>;
  findById(id: string): Promise<Retrospective | null>;
  create(input: {
    id: string;
    projectId: string;
    sprintId: string | null;
    title: string;
    template: RetroTemplate;
    actorId: string;
  }): Promise<Retrospective>;
  addItem(retroId: string, item: RetroItem): Promise<Retrospective | null>;
  removeItem(retroId: string, itemId: string): Promise<Retrospective | null>;
  toggleVote(
    retroId: string,
    itemId: string,
    userId: string,
  ): Promise<Retrospective | null>;
  close(retroId: string, closedAt: Date): Promise<Retrospective | null>;
}
