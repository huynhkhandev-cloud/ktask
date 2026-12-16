import { describe, expect, it } from 'vitest'
import { chooseWorkspace } from './workspace-storage'

describe('chooseWorkspace', () => {
  const ws = (id: string) => ({ id })

  it('returns none when the user belongs to no workspace', () => {
    expect(chooseWorkspace({ workspaces: [] }, null)).toEqual({ kind: 'none' })
  })

  it('prefers the device-stored workspace when still a member', () => {
    expect(
      chooseWorkspace(
        { workspaces: [ws('a'), ws('b')], lastWorkspaceId: 'a' },
        'b',
      ),
    ).toEqual({ kind: 'open', id: 'b' })
  })

  it('opens the only workspace automatically', () => {
    expect(
      chooseWorkspace({ workspaces: [ws('only')], lastWorkspaceId: null }, 'stale'),
    ).toEqual({ kind: 'open', id: 'only' })
  })

  it('uses lastWorkspaceId when several exist and device choice is absent or stale', () => {
    expect(
      chooseWorkspace(
        { workspaces: [ws('a'), ws('b')], lastWorkspaceId: 'b' },
        'stale',
      ),
    ).toEqual({ kind: 'open', id: 'b' })
  })

  it('shows the picker when several workspaces exist and none is remembered', () => {
    expect(
      chooseWorkspace(
        { workspaces: [ws('a'), ws('b')], lastWorkspaceId: null },
        null,
      ),
    ).toEqual({ kind: 'pick' })
  })
})
