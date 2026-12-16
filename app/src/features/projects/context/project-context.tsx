import type {
  LabelDto,
  Permission,
  ProjectDto,
  ProjectMemberDto,
  WorkflowDto,
  WorkflowStatusDto,
} from '@ktask/contracts'
import { createContext, useContext } from 'react'

export interface ProjectContextValue {
  project: ProjectDto
  workflow: WorkflowDto | null
  statuses: WorkflowStatusDto[]
  members: ProjectMemberDto[]
  labels: LabelDto[]
  hasPermission: (permission: Permission) => boolean
  workspaceId: string | null
}

export const ProjectContext = createContext<ProjectContextValue | null>(null)

export function useProjectContext(): ProjectContextValue {
  const ctx = useContext(ProjectContext)
  if (!ctx) {
    throw new Error('useProjectContext must be used inside ProjectShell')
  }
  return ctx
}
