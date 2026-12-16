import { z } from 'zod';

export const SPRINT_STATUSES = ['Planning', 'Active', 'Completed'] as const;
export type SprintStatus = (typeof SPRINT_STATUSES)[number];

export const RETRO_TEMPLATES = [
  'StartStopContinue',
  'MadSadGlad',
  'FourLs',
] as const;
export type RetroTemplate = (typeof RETRO_TEMPLATES)[number];

export const RETRO_STATUSES = ['Open', 'Closed'] as const;
export type RetroStatus = (typeof RETRO_STATUSES)[number];

export const createBoardSchema = z.object({
  projectId: z.string().trim().min(1, 'Project ID is required.'),
  name: z
    .string()
    .trim()
    .min(1, 'Board name is required.')
    .max(200, 'Board name must be at most 200 characters.'),
  isDefault: z.boolean().optional(),
});
export type CreateBoardInput = z.infer<typeof createBoardSchema>;

export const createSprintSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Sprint name is required.')
      .max(200, 'Sprint name must be at most 200 characters.'),
    goal: z.string().max(2000).optional().nullable(),
    startDate: z.string().datetime({ offset: true }),
    endDate: z.string().datetime({ offset: true }),
  })
  .refine(
    (v) => new Date(v.endDate).getTime() >= new Date(v.startDate).getTime(),
    { message: 'End date must be on or after start date.', path: ['endDate'] },
  );
export type CreateSprintInput = z.infer<typeof createSprintSchema>;

export const updateSprintSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    goal: z.string().max(2000).nullable().optional(),
    startDate: z.string().datetime({ offset: true }).optional(),
    endDate: z.string().datetime({ offset: true }).optional(),
  })
  .refine(
    (v) =>
      !v.startDate ||
      !v.endDate ||
      new Date(v.endDate).getTime() >= new Date(v.startDate).getTime(),
    { message: 'End date must be on or after start date.', path: ['endDate'] },
  );
export type UpdateSprintInput = z.infer<typeof updateSprintSchema>;

export const addSprintItemSchema = z.object({
  workItemId: z.string().trim().min(1, 'Work item ID is required.'),
});
export type AddSprintItemInput = z.infer<typeof addSprintItemSchema>;

export const batchAddSprintItemsSchema = z.object({
  workItemIds: z
    .array(z.string().trim().min(1))
    .min(1, 'Provide between 1 and 100 work item IDs.')
    .max(100, 'Provide between 1 and 100 work item IDs.'),
});
export type BatchAddSprintItemsInput = z.infer<typeof batchAddSprintItemsSchema>;

export const setSprintCapacitySchema = z.object({
  capacities: z
    .array(
      z.object({
        userId: z.string().trim().min(1),
        capacityHours: z.number().min(0).max(1000),
      }),
    )
    .max(200),
});
export type SetSprintCapacityInput = z.infer<typeof setSprintCapacitySchema>;

export const createRetroSchema = z.object({
  sprintId: z.string().trim().min(1).nullable().optional(),
  title: z.string().trim().min(1, 'Title is required.').max(200),
  template: z.enum(RETRO_TEMPLATES).default('StartStopContinue'),
});
export type CreateRetroInput = z.infer<typeof createRetroSchema>;

export const addRetroItemSchema = z.object({
  columnKey: z.string().trim().min(1).max(50),
  content: z.string().trim().min(1, 'Content is required.').max(2000),
});
export type AddRetroItemInput = z.infer<typeof addRetroItemSchema>;

export interface BoardDto {
  id: string;
  projectId: string;
  name: string;
  isDefault: boolean;
  createdAt: string;
}

export interface SprintMemberCapacityDto {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  capacityHours: number;
  allocatedHours: number;
  allocatedPoints: number;
}

export interface SprintDto {
  id: string;
  projectId: string;
  name: string;
  goal: string | null;
  status: SprintStatus;
  startDate: string;
  endDate: string;
  startedAt: string | null;
  completedAt: string | null;
  itemCount: number;
  totalPoints: number;
  completedPoints: number;
  capacities?: SprintMemberCapacityDto[];
  createdAt: string;
  updatedAt: string;
}

export interface BatchAddSprintItemsResponse {
  added: string[];
  alreadyInSprint: string[];
  skipped: string[];
}

export interface RetroColumnDto {
  key: string;
  label: string;
}

export interface RetroItemDto {
  id: string;
  columnKey: string;
  content: string;
  authorId: string;
  authorName: string;
  votes: number;
  votedByMe: boolean;
  createdAt: string;
}

export interface RetroDto {
  id: string;
  projectId: string;
  sprintId: string | null;
  title: string;
  template: RetroTemplate;
  status: RetroStatus;
  columns: RetroColumnDto[];
  items: RetroItemDto[];
  createdBy: string;
  createdAt: string;
  closedAt: string | null;
}
