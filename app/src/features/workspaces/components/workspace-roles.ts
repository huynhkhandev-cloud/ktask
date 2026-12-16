import type { WorkspaceRole } from '@ktask/contracts'

export const ASSIGNABLE_ROLES: Array<Exclude<WorkspaceRole, 'WorkspaceOwner'>> = [
  'WorkspaceAdmin',
  'WorkspaceMember',
  'WorkspaceStakeholder',
]

export const ROLE_COLORS: Record<WorkspaceRole, string> = {
  WorkspaceOwner: '#d63a00',
  WorkspaceAdmin: '#7c3aed',
  WorkspaceMember: '#2a78d6',
  WorkspaceStakeholder: '#64748b',
}

export const WORKSPACE_ROLE_LIST = Object.keys(ROLE_COLORS) as WorkspaceRole[]
