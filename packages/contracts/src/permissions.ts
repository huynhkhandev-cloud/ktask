export const SYSTEM_ROLES = ['SystemAdmin', 'User'] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

export const WORKSPACE_ROLES = [
  'WorkspaceOwner',
  'WorkspaceAdmin',
  'WorkspaceMember',
  'WorkspaceStakeholder',
] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

const ROLE_RANK = {
  ProjectOwner: 90,
  ProjectManager: 70,
  ScrumMaster: 50,
  Developer: 30,
  QAEngineer: 30,
  BusinessAnalyst: 30,
  Viewer: 10,
  Guest: 0,
  Stakeholder: 15,
} as const;
export type ProjectRole = keyof typeof ROLE_RANK;
export const PROJECT_ROLES = Object.keys(ROLE_RANK) as ProjectRole[];

const MINIMUM_ROLE = {
  ProjectRead: 'Viewer',
  CommentWrite: 'Developer',
  WorkItemWrite: 'Developer',
  RetroContribute: 'Developer',
  AiAssist: 'Developer',
  WikiWrite: 'Developer',
  SprintManage: 'ScrumMaster',
  BoardManage: 'ScrumMaster',
  AiPlanning: 'ScrumMaster',
  DashboardPinManage: 'ScrumMaster',
  ReportManage: 'ScrumMaster',
  WorkItemDelete: 'ProjectManager',
  WorkflowConfig: 'ProjectManager',
  ProjectSettings: 'ProjectManager',
  ProjectMembersManage: 'ProjectManager',
  IntegrationManage: 'ProjectManager',
  WebhookManage: 'ProjectManager',
  AutomationManage: 'ProjectManager',
  AnalyticsSensitive: 'ProjectManager',
  AnalyticsSensitiveView: 'ProjectManager',
  AuditRead: 'ProjectManager',
  ProjectAdmin: 'ProjectOwner',
} as const satisfies Record<string, ProjectRole>;
export type Permission = keyof typeof MINIMUM_ROLE;
export const PERMISSIONS = Object.keys(MINIMUM_ROLE) as Permission[];

/** Roles with a fixed permission set that ignores rank. */
const EXPLICIT: Partial<Record<ProjectRole, readonly Permission[]>> = {
  Stakeholder: ['ProjectRead', 'CommentWrite', 'AnalyticsSensitiveView'],
};

export function allows(role: ProjectRole, permission: Permission): boolean {
  const explicit = EXPLICIT[role];
  if (explicit) return explicit.includes(permission);
  return ROLE_RANK[role] >= ROLE_RANK[MINIMUM_ROLE[permission]];
}
