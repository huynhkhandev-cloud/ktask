import type {
  CurrentUserResponse,
  ProjectDto,
  WorkItemSummaryDto,
} from '@ktask/contracts'
import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Providers } from './providers'
import { routes } from './router'
import { setActiveWorkspaceId } from '../shared/lib/workspace-storage'

const user: CurrentUserResponse = {
  id: 'u-1',
  username: 'alice',
  email: 'alice@ktask.test',
  emailVerified: true,
  displayName: 'Alice Owner',
  avatarUrl: null,
  systemRole: 'User',
  workspaceRole: 'WorkspaceOwner',
  lastLoginAt: '2026-12-10T08:00:00.000Z',
  isActive: true,
  workspaces: [{ id: 'ws-1', name: 'Acme', slug: 'acme', role: 'WorkspaceOwner' }],
  currentWorkspaceId: 'ws-1',
  lastWorkspaceId: 'ws-1',
  canCreateWorkspace: true,
  isPlatformAdmin: false,
}

const sampleProject: ProjectDto = {
  id: 'p-1',
  key: 'CORE',
  name: 'Core Platform',
  description: 'Delivery engine',
  iconUrl: null,
  color: '#FF4B0B',
  type: 'Scrum',
  status: 'Active',
  ownerId: 'u-1',
  projectGroupId: null,
  startDate: null,
  endDate: null,
  settings: {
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
  },
  definitionOfDone: 'Tests green',
  myRole: 'ProjectOwner',
  myPermissions: ['ProjectRead', 'ProjectSettings', 'WorkItemWrite', 'WorkItemDelete'],
  defaultWorkflow: {
    id: 'wf-1',
    projectId: 'p-1',
    name: 'Default',
    isDefault: true,
    statuses: [
      { id: 'st-1', name: 'To Do', color: '#6B7280', order: 0, category: 'ToDo', wipLimit: null },
      { id: 'st-2', name: 'Done', color: '#10B981', order: 1, category: 'Done', wipLimit: null },
    ],
  },
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-10T08:00:00.000Z',
}

const sampleItem: WorkItemSummaryDto = {
  id: 'wi-1',
  projectId: 'p-1',
  number: 1,
  key: 'CORE-1',
  type: 'Story',
  title: 'Ship board columns',
  statusId: 'st-1',
  priority: 'High',
  storyPoints: 5,
  assigneeId: 'u-1',
  assigneeName: 'Alice Owner',
  assigneeAvatar: null,
  reporterId: 'u-1',
  sprintId: null,
  parentId: null,
  dueDate: null,
  estimateHours: 8,
  spentHours: 2,
  order: 0,
  isArchived: false,
  archivedAt: null,
  labelIds: [],
  reopenCount: 1,
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-10T08:00:00.000Z',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

describe('Projects and Work Items UI', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    setActiveWorkspaceId('ws-1')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/identity/me') return json(user)
      if (url === '/api/identity/me/view-preferences') return json([])
      if (url === '/api/notifications') return json({ items: [], unreadCount: 0 })
      if (url.startsWith('/api/sprints/project/')) return json([])
      if (url.startsWith('/api/project-groups')) return json([])
      if (url === '/api/projects/p-1') return json(sampleProject)
      if (url === '/api/projects/p-1/members') return json([])
      if (url === '/api/projects/p-1/labels') return json([])
      if (url === '/api/projects/p-1/workflows') {
        return json([sampleProject.defaultWorkflow])
      }
      if (url.startsWith('/api/projects')) {
        return json({ items: [sampleProject], total: 1, page: 1, pageSize: 100 })
      }
      if (url.startsWith('/api/work-items/project/p-1')) {
        return json({ items: [sampleItem], total: 1, page: 1, pageSize: 200 })
      }
      if (url === '/api/work-items/my-tasks') return json([sampleItem])
      return json({})
    })
  })

  afterEach(() => {
    cleanup()
    vi.resetAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders project cards on /projects', async () => {
    render(
      <Providers
        router={createMemoryRouter(routes, { initialEntries: ['/projects'] })}
      />,
    )
    expect(await screen.findByText('Core Platform')).toBeDefined()
    expect(screen.getAllByText('CORE').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByRole('button', { name: /New project/i })).toBeDefined()
  })

  it('renders project board with workflow columns and work item card', async () => {
    render(
      <Providers
        router={createMemoryRouter(routes, {
          initialEntries: ['/projects/p-1/board'],
        })}
      />,
    )
    expect(await screen.findByText('Ship board columns')).toBeDefined()
    expect(screen.getByText('CORE-1')).toBeDefined()
    expect(screen.getByText(/Reopened 1/)).toBeDefined()
  })

  it('renders /my-tasks with assigned items', async () => {
    render(
      <Providers
        router={createMemoryRouter(routes, { initialEntries: ['/my-tasks'] })}
      />,
    )
    expect(await screen.findByText('Ship board columns')).toBeDefined()
    expect(screen.getByRole('button', { name: /Due today/ })).toBeDefined()
  })
})
