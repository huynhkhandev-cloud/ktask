const STORAGE_KEY = 'ktask.activeWorkspaceId'

let active: string | null | undefined

export function getActiveWorkspaceId(): string | null {
  if (active === undefined) {
    active = typeof window === 'undefined' ? null : window.localStorage.getItem(STORAGE_KEY)
  }
  return active ?? null
}

export function setActiveWorkspaceId(id: string | null): void {
  active = id
  if (typeof window === 'undefined') return
  if (id) window.localStorage.setItem(STORAGE_KEY, id)
  else window.localStorage.removeItem(STORAGE_KEY)
}

export type WorkspaceChoice =
  | { kind: 'none' }
  | { kind: 'open'; id: string }
  | { kind: 'pick' }

/**
 * Picks which workspace to open after sign-in (docs/04-frontend-foundation.md):
 * stored on this device -> the only one -> server-remembered lastWorkspaceId -> picker.
 */
export function chooseWorkspace(
  me: { workspaces?: readonly { id: string }[]; lastWorkspaceId?: string | null },
  stored: string | null = getActiveWorkspaceId(),
): WorkspaceChoice {
  const ids = (me.workspaces ?? []).map((w) => w.id)
  if (ids.length === 0) return { kind: 'none' }
  if (stored && ids.includes(stored)) return { kind: 'open', id: stored }
  if (ids.length === 1) return { kind: 'open', id: ids[0] }
  if (me.lastWorkspaceId && ids.includes(me.lastWorkspaceId)) {
    return { kind: 'open', id: me.lastWorkspaceId }
  }
  return { kind: 'pick' }
}

/** Switching workspace reloads the app so no query cache or socket state survives. */
export function reloadIntoWorkspace(id: string, path = '/dashboard'): void {
  setActiveWorkspaceId(id)
  window.location.assign(path)
}
