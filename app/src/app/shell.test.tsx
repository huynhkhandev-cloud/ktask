import type { CurrentUserResponse } from '@ktask/contracts'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setActiveWorkspaceId } from '../shared/lib/workspace-storage'
import { Providers } from './providers'
import { routes } from './router'

const signedInUser: CurrentUserResponse = {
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
  workspaces: [
    { id: 'ws-1', name: 'Acme', slug: 'acme', role: 'WorkspaceOwner' },
  ],
  currentWorkspaceId: 'ws-1',
  lastWorkspaceId: 'ws-1',
  canCreateWorkspace: true,
  isPlatformAdmin: true,
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

const open = (path: string) =>
  render(
    <Providers router={createMemoryRouter(routes, { initialEntries: [path] })} />,
  )

describe('app shell and auth boot', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    setActiveWorkspaceId(null)
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/identity/me') return json(signedInUser)
      if (url === '/api/notifications') return json({ items: [], unreadCount: 0 })
      if (url === '/api/auth/providers') return json({ providers: ['google', 'github'] })
      if (url === '/api/health') return json({ status: 'ok', database: 'up' })
      if (url.startsWith('/api/projects')) {
        return json({ items: [], total: 0, page: 1, pageSize: 100 })
      }
      if (url.startsWith('/api/project-groups')) return json([])
      return json({})
    })
  })

  afterEach(() => {
    cleanup()
    vi.resetAllMocks()
    vi.unstubAllGlobals()
  })

  it('shows the navigation sections and the current page for a signed-in user', async () => {
    open('/projects')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveProperty(
      'textContent',
      'Projects',
    )
    expect(screen.getByRole('link', { name: 'My Tasks' })).toBeDefined()
    expect(screen.getByRole('link', { name: 'Teams' })).toBeDefined()
    expect(screen.getByRole('link', { name: 'Subscriptions' })).toBeDefined()
  })

  it('shows the not-found page for an unknown address', async () => {
    open('/nowhere')
    expect(await screen.findByText('Page not found')).toBeDefined()
  })

  it('toggles the theme', async () => {
    open('/projects')
    const button = await screen.findByRole('switch', { name: /theme/i })
    const before = document.documentElement.classList.contains('dark')
    fireEvent.click(button)
    expect(document.documentElement.classList.contains('dark')).toBe(!before)
  })

  it('redirects anonymous visitors to /login with OAuth options', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/identity/me') return json({ error: 'Unauthorized' }, 401)
      if (url === '/api/auth/providers') return json({ providers: ['google', 'github'] })
      return json({})
    })

    open('/projects')
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined()
    expect(
      await screen.findByRole('link', { name: 'Continue with Google' }),
    ).toBeDefined()
    expect(
      await screen.findByRole('link', { name: 'Continue with GitHub' }),
    ).toBeDefined()
  })

  it('shows the workspace picker when a user has multiple workspaces and none remembered', async () => {
    const multiWsUser: CurrentUserResponse = {
      ...signedInUser,
      lastWorkspaceId: null,
      currentWorkspaceId: null,
      workspaceRole: null,
      workspaces: [
        { id: 'ws-1', name: 'Acme', slug: 'acme', role: 'WorkspaceOwner' },
        { id: 'ws-2', name: 'Beta', slug: 'beta', role: 'WorkspaceMember' },
      ],
    }
    fetchMock.mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/identity/me') return json(multiWsUser)
      return json({})
    })

    open('/dashboard')
    expect(
      await screen.findByRole('heading', { name: 'Choose a workspace' }),
    ).toBeDefined()
    expect(screen.getByText('Acme')).toBeDefined()
    expect(screen.getByText('Beta')).toBeDefined()
  })

  it('hides admin and personal-task items for a stakeholder', async () => {
    const stakeholder: CurrentUserResponse = {
      ...signedInUser,
      workspaceRole: 'WorkspaceStakeholder',
      isPlatformAdmin: false,
      canCreateWorkspace: false,
      workspaces: [
        { id: 'ws-1', name: 'Acme', slug: 'acme', role: 'WorkspaceStakeholder' },
      ],
    }
    fetchMock.mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/identity/me') return json(stakeholder)
      if (url === '/api/notifications') return json({ items: [], unreadCount: 0 })
      if (url === '/api/health') return json({ status: 'ok', database: 'up' })
      if (url.startsWith('/api/projects')) {
        return json({ items: [], total: 0, page: 1, pageSize: 6 })
      }
      if (url.startsWith('/api/work-items/dashboard-widgets')) return json([])
      return json({})
    })

    open('/teams')
    // Redirected away from /teams to /dashboard
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeDefined()
    expect(screen.queryByRole('link', { name: 'Teams' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'My Tasks' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Reports' })).toBeDefined()
  })

  it('asks an unverified user with no workspace to verify email and offers resend (F19)', async () => {
    const unverifiedUser: CurrentUserResponse = {
      ...signedInUser,
      emailVerified: false,
      isPlatformAdmin: false,
      canCreateWorkspace: false,
      workspaceCreateBlockedReason: 'emailNotVerified',
      maxOwnedWorkspaces: 3,
      workspaceRole: null,
      currentWorkspaceId: null,
      lastWorkspaceId: null,
      workspaces: [],
    }
    let resent = false
    fetchMock.mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/identity/me') return json(unverifiedUser)
      if (url === '/api/auth/email/resend-verification') {
        resent = true
        return json({ accepted: true })
      }
      return json({})
    })

    open('/dashboard')
    expect(
      await screen.findByRole('heading', { name: 'Verify your email to continue' }),
    ).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Create workspace' })).toBeNull()
    const resendBtn = screen.getByRole('button', { name: 'Resend verification email' })
    fireEvent.click(resendBtn)
    expect(
      await screen.findByText(
        'Verification email sent. Check your inbox and open the link to verify.',
      ),
    ).toBeDefined()
    expect(resent).toBe(true)
  })

  it('lets a verified user with no workspace create their first workspace (F19)', async () => {
    const verifiedNoWs: CurrentUserResponse = {
      ...signedInUser,
      emailVerified: true,
      isPlatformAdmin: false,
      canCreateWorkspace: true,
      workspaceCreateBlockedReason: null,
      maxOwnedWorkspaces: 3,
      workspaceRole: null,
      currentWorkspaceId: null,
      lastWorkspaceId: null,
      workspaces: [],
    }
    fetchMock.mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/identity/me') return json(verifiedNoWs)
      return json({})
    })

    open('/dashboard')
    expect(
      await screen.findByRole('heading', { name: 'Create your first workspace' }),
    ).toBeDefined()
    expect(screen.getByRole('button', { name: 'Create workspace' })).toBeDefined()
  })

  it('hides the create button and shows the reason when at the workspace limit (F19)', async () => {
    const atLimitUser: CurrentUserResponse = {
      ...signedInUser,
      emailVerified: true,
      isPlatformAdmin: false,
      canCreateWorkspace: false,
      workspaceCreateBlockedReason: 'limitReached',
      maxOwnedWorkspaces: 3,
      workspaceRole: null,
      currentWorkspaceId: null,
      lastWorkspaceId: null,
      workspaces: [
        { id: 'ws-1', name: 'One', slug: 'one', role: 'WorkspaceOwner' },
        { id: 'ws-2', name: 'Two', slug: 'two', role: 'WorkspaceOwner' },
        { id: 'ws-3', name: 'Three', slug: 'three', role: 'WorkspaceOwner' },
      ],
    }
    fetchMock.mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/identity/me') return json(atLimitUser)
      return json({})
    })

    open('/dashboard')
    expect(
      await screen.findByRole('heading', { name: 'Choose a workspace' }),
    ).toBeDefined()
    expect(screen.queryByRole('button', { name: 'New' })).toBeNull()
    expect(
      screen.getByText('You have reached the limit of 3 workspaces.'),
    ).toBeDefined()
  })
})
