import type {
  ProjectGroupStatus,
  ProjectRole,
  ProjectSettings,
  ProjectStatus,
  ProjectType,
  WorkflowStatusCategory,
} from '@ktask/contracts';

export interface ProjectGroup {
  readonly id: string;
  readonly workspaceId: string;
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
  readonly color: string;
  readonly status: ProjectGroupStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface Project {
  readonly id: string;
  readonly workspaceId: string;
  readonly key: string;
  readonly name: string;
  readonly description: string | null;
  readonly iconUrl: string | null;
  readonly color: string;
  readonly type: ProjectType;
  readonly status: ProjectStatus;
  readonly ownerId: string;
  readonly projectGroupId: string | null;
  readonly startDate: Date | null;
  readonly endDate: Date | null;
  readonly settings: ProjectSettings;
  readonly definitionOfDone: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface ProjectMember {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly userId: string;
  readonly role: ProjectRole;
  readonly joinedAt: Date;
}

export interface WorkflowStatus {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly order: number;
  readonly category: WorkflowStatusCategory;
  readonly wipLimit: number | null;
}

export interface Workflow {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly name: string;
  readonly isDefault: boolean;
  readonly statuses: readonly WorkflowStatus[];
}

export interface Label {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly name: string;
  readonly color: string;
}

/** Exact settings defaults per ProjectType (docs/features/03-projects.md). */
export function defaultProjectSettings(type: ProjectType): ProjectSettings {
  switch (type) {
    case 'Scrum':
      return {
        storyPoints: true,
        velocity: true,
        burndown: true,
        scopeChangeDuringSprint: true,
        requireScopeChangeReason: false,
        cycleTime: false,
        leadTime: false,
        agingAlerts: false,
        swimlanes: false,
        urgentLane: false,
        unplannedWork: false,
        sprintDurationDays: 14,
        agingAlertDays: 3,
      };
    case 'Kanban':
      return {
        storyPoints: false,
        velocity: false,
        burndown: false,
        scopeChangeDuringSprint: false,
        requireScopeChangeReason: false,
        cycleTime: true,
        leadTime: true,
        agingAlerts: true,
        swimlanes: false,
        urgentLane: false,
        unplannedWork: false,
        sprintDurationDays: 14,
        agingAlertDays: 3,
      };
    case 'Mixed':
      return {
        storyPoints: true,
        velocity: true,
        burndown: true,
        scopeChangeDuringSprint: true,
        requireScopeChangeReason: true,
        cycleTime: true,
        leadTime: true,
        agingAlerts: true,
        swimlanes: true,
        urgentLane: true,
        unplannedWork: true,
        sprintDurationDays: 14,
        agingAlertDays: 3,
      };
  }
}

export function defaultWorkflowStatusTemplates(): ReadonlyArray<{
  name: string;
  color: string;
  order: number;
  category: WorkflowStatusCategory;
}> {
  return [
    { name: 'To Do', color: '#6B7280', order: 0, category: 'ToDo' },
    { name: 'In Progress', color: '#3B82F6', order: 1, category: 'InProgress' },
    { name: 'In Review', color: '#F59E0B', order: 2, category: 'InProgress' },
    { name: 'Done', color: '#10B981', order: 3, category: 'Done' },
    { name: 'Closed', color: '#64748B', order: 4, category: 'Done' },
  ];
}
