import { z } from 'zod';
import {
  type Permission,
  PROJECT_ROLES,
  type ProjectRole,
} from './permissions.js';

export const PROJECT_TYPES = ['Scrum', 'Kanban', 'Mixed'] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export const PROJECT_STATUSES = ['Active', 'Archived', 'Completed'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_GROUP_STATUSES = ['Active', 'Archived'] as const;
export type ProjectGroupStatus = (typeof PROJECT_GROUP_STATUSES)[number];

export const WORKFLOW_STATUS_CATEGORIES = [
  'ToDo',
  'InProgress',
  'Done',
] as const;
export type WorkflowStatusCategory =
  (typeof WORKFLOW_STATUS_CATEGORIES)[number];

const HEX6_REGEX = /^#[0-9a-fA-F]{6}$/;
const HEX3_OR_6_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export const projectSettingsSchema = z.object({
  storyPoints: z.boolean().default(true),
  velocity: z.boolean().default(true),
  burndown: z.boolean().default(true),
  scopeChangeDuringSprint: z.boolean().default(true),
  requireScopeChangeReason: z.boolean().default(false),
  cycleTime: z.boolean().default(false),
  leadTime: z.boolean().default(false),
  agingAlerts: z.boolean().default(false),
  swimlanes: z.boolean().default(false),
  urgentLane: z.boolean().default(false),
  unplannedWork: z.boolean().default(false),
  sprintDurationDays: z.number().int().min(1).max(90).default(14),
  agingAlertDays: z.number().int().min(1).max(90).default(3),
});
export type ProjectSettings = z.infer<typeof projectSettingsSchema>;

export const createProjectSchema = z
  .object({
    key: z
      .string()
      .trim()
      .toUpperCase()
      .min(1, 'Project key is required.')
      .max(10, 'Project key must be at most 10 characters.')
      .regex(/^[A-Z0-9]+$/, 'Project key must be alphanumeric.'),
    name: z
      .string()
      .trim()
      .min(1, 'Project name is required.')
      .max(200, 'Project name must be at most 200 characters.'),
    description: z
      .string()
      .max(2000, 'Description must be at most 2000 characters.')
      .optional()
      .nullable(),
    color: z
      .string()
      .regex(HEX6_REGEX, 'Color must be a 6-digit hex code.')
      .optional(),
    type: z.enum(PROJECT_TYPES).default('Scrum'),
    projectGroupId: z.string().trim().min(1).optional().nullable(),
    startDate: z.string().datetime({ offset: true }).optional().nullable(),
    endDate: z.string().datetime({ offset: true }).optional().nullable(),
    definitionOfDone: z.string().max(5000).optional().nullable(),
  })
  .refine(
    (v) =>
      !v.startDate ||
      !v.endDate ||
      new Date(v.endDate).getTime() >= new Date(v.startDate).getTime(),
    { message: 'End date must be on or after start date.', path: ['endDate'] },
  );
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Project name is required.')
      .max(200, 'Project name must be at most 200 characters.')
      .optional(),
    description: z
      .string()
      .max(2000, 'Description must be at most 2000 characters.')
      .optional()
      .nullable(),
    color: z
      .string()
      .regex(HEX6_REGEX, 'Color must be a 6-digit hex code.')
      .optional(),
    type: z.enum(PROJECT_TYPES).optional(),
    status: z.enum(PROJECT_STATUSES).optional(),
    settings: projectSettingsSchema.partial().optional(),
    startDate: z.string().datetime({ offset: true }).optional().nullable(),
    endDate: z.string().datetime({ offset: true }).optional().nullable(),
    definitionOfDone: z.string().max(5000).optional().nullable(),
  })
  .refine(
    (v) =>
      !v.startDate ||
      !v.endDate ||
      new Date(v.endDate).getTime() >= new Date(v.startDate).getTime(),
    { message: 'End date must be on or after start date.', path: ['endDate'] },
  );
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export const listProjectsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
});
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;

export const assignProjectGroupSchema = z.object({
  projectGroupId: z.string().trim().min(1).nullable(),
});
export type AssignProjectGroupInput = z.infer<typeof assignProjectGroupSchema>;

export const addProjectMemberSchema = z.object({
  userId: z.string().trim().min(1, 'User ID is required.'),
  role: z.enum(PROJECT_ROLES as [ProjectRole, ...ProjectRole[]]),
});
export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;

export const updateProjectMemberRoleSchema = z.object({
  role: z.enum(PROJECT_ROLES as [ProjectRole, ...ProjectRole[]]),
});
export type UpdateProjectMemberRoleInput = z.infer<
  typeof updateProjectMemberRoleSchema
>;

export const createWorkflowStatusSchema = z.object({
  name: z.string().trim().min(1, 'Status name is required.').max(100),
  color: z
    .string()
    .regex(HEX3_OR_6_REGEX, 'Color must be a valid hex code.')
    .default('#6B7280'),
  category: z.enum(WORKFLOW_STATUS_CATEGORIES),
  wipLimit: z.number().int().min(1).max(1000).nullable().optional(),
});
export type CreateWorkflowStatusInput = z.infer<
  typeof createWorkflowStatusSchema
>;

export const updateWorkflowStatusSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  color: z.string().regex(HEX3_OR_6_REGEX).optional(),
  category: z.enum(WORKFLOW_STATUS_CATEGORIES).optional(),
});
export type UpdateWorkflowStatusInput = z.infer<
  typeof updateWorkflowStatusSchema
>;

export const reorderWorkflowStatusesSchema = z.object({
  orderedStatusIds: z.array(z.string().trim().min(1)).min(1),
});
export type ReorderWorkflowStatusesInput = z.infer<
  typeof reorderWorkflowStatusesSchema
>;

export const updateWipLimitSchema = z.object({
  wipLimit: z.number().int().min(1).max(1000).nullable(),
});
export type UpdateWipLimitInput = z.infer<typeof updateWipLimitSchema>;

export const createLabelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Label name is required.')
    .max(50, 'Label name must be at most 50 characters.'),
  color: z
    .string()
    .regex(HEX3_OR_6_REGEX, 'Label color must be #RGB or #RRGGBB.'),
});
export type CreateLabelInput = z.infer<typeof createLabelSchema>;

export const updateLabelSchema = createLabelSchema.partial();
export type UpdateLabelInput = z.infer<typeof updateLabelSchema>;

export const createProjectGroupSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, 'Group code is required.')
    .max(20, 'Group code must be at most 20 characters.')
    .regex(
      /^[A-Z0-9-]+$/,
      'Group code may only contain letters, numbers and hyphens.',
    ),
  name: z
    .string()
    .trim()
    .min(1, 'Group name is required.')
    .max(200, 'Group name must be at most 200 characters.'),
  description: z.string().max(2000).optional().nullable(),
  color: z
    .string()
    .regex(HEX6_REGEX, 'Color must be a 6-digit hex code.')
    .default('#FF4B0B'),
});
export type CreateProjectGroupInput = z.infer<typeof createProjectGroupSchema>;

export const updateProjectGroupSchema = createProjectGroupSchema
  .extend({
    status: z.enum(PROJECT_GROUP_STATUSES).optional(),
  })
  .partial();
export type UpdateProjectGroupInput = z.infer<typeof updateProjectGroupSchema>;

export interface WorkflowStatusDto {
  id: string;
  name: string;
  color: string;
  order: number;
  category: WorkflowStatusCategory;
  wipLimit: number | null;
}

export interface WorkflowDto {
  id: string;
  projectId: string;
  name: string;
  isDefault: boolean;
  statuses: WorkflowStatusDto[];
}

export interface LabelDto {
  id: string;
  projectId: string;
  name: string;
  color: string;
}

export interface ProjectGroupDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  color: string;
  status: ProjectGroupStatus;
  projectCount?: number;
}

export interface ProjectMemberDto {
  id: string;
  projectId: string;
  userId: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  role: ProjectRole;
  joinedAt: string;
}

export interface ProjectDto {
  id: string;
  key: string;
  name: string;
  description: string | null;
  iconUrl: string | null;
  color: string;
  type: ProjectType;
  status: ProjectStatus;
  ownerId: string;
  projectGroupId: string | null;
  startDate: string | null;
  endDate: string | null;
  settings: ProjectSettings;
  definitionOfDone: string | null;
  myRole: ProjectRole | null;
  myPermissions?: Permission[] | null;
  defaultWorkflow?: WorkflowDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface PagedProjectsResponse {
  items: ProjectDto[];
  total: number;
  page: number;
  pageSize: number;
}
