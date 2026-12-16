import type {
  RetroStatus,
  RetroTemplate,
  SprintStatus,
} from '@ktask/contracts';

export interface Board {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly name: string;
  readonly isDefault: boolean;
  readonly createdBy: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface Sprint {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly name: string;
  readonly goal: string | null;
  readonly status: SprintStatus;
  readonly startDate: Date;
  readonly endDate: Date;
  readonly startedAt: Date | null;
  readonly completedAt: Date | null;
  readonly createdBy: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface SprintItem {
  readonly id: string;
  readonly workspaceId: string;
  readonly sprintId: string;
  readonly workItemId: string;
  readonly addedAt: Date;
}

export interface SprintMemberCapacity {
  readonly id: string;
  readonly workspaceId: string;
  readonly sprintId: string;
  readonly userId: string;
  readonly capacityHours: number;
}

export interface RetroItem {
  readonly id: string;
  readonly columnKey: string;
  readonly content: string;
  readonly authorId: string;
  readonly voterIds: readonly string[];
  readonly createdAt: Date;
}

export interface Retrospective {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly sprintId: string | null;
  readonly title: string;
  readonly template: RetroTemplate;
  readonly status: RetroStatus;
  readonly items: readonly RetroItem[];
  readonly createdBy: string;
  readonly createdAt: Date;
  readonly closedAt: Date | null;
}
