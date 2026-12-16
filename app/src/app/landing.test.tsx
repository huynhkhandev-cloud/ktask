import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Providers } from './providers'
import { routes } from './router'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

const open = (path: string) =>
  render(
    <Providers router={createMemoryRouter(routes, { initialEntries: [path] })} />,
  )

const signedInAs = (user: object | null) =>
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input) => {
      const url = String(input)
      if (url === '/api/identity/me') {
        return user ? json(user) : json({ error: 'Unauthorized' }, 401)
      }
      return json({})
    }),
  )

describe('landing page at /', () => {
  beforeEach(() => signedInAs(null))
  afterEach(() => {
    cleanup()
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
    vi.unstubAllGlobals()
  })

  it('greets an anonymous visitor without sending them to sign in', async () => {
    open('/')

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Ship the sprint you actually planned.',
      }),
    ).toBeDefined()
    expect(
      screen.getAllByRole('link', { name: 'Create account' })[0],
    ).toHaveProperty('pathname', '/register')
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveProperty(
      'pathname',
      '/login',
    )
  })

  it('offers a signed-in user the way back into the app', async () => {
    signedInAs({ id: 'u-1', displayName: 'Alice', workspaces: [] })

    open('/')

    const links = await screen.findAllByRole('link', { name: 'Open Ktask' })
    expect(links[0]).toHaveProperty('pathname', '/dashboard')
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull()
  })

  it('switches language from the segmented control', async () => {
    open('/')

    const vietnamese = await screen.findByRole('button', { name: 'Tiếng Việt' })
    fireEvent.click(vietnamese)

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Giao đúng sprint bạn đã lên kế hoạch.',
      }),
    ).toBeDefined()
    expect(vietnamese.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'English' }))
  })

  it('switches to the dark theme from the header switch', async () => {
    open('/')

    const toggle = await screen.findByRole('switch')
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(toggle)

    expect(toggle.getAttribute('aria-checked')).toBe('true')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })
})
