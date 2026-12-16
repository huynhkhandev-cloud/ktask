import { ERROR_CODES, type ErrorBody, WORKSPACE_HEADER } from '@ktask/contracts'

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly details?: Record<string, unknown>

  constructor(
    message: string,
    status: number,
    code?: string,
    details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

interface ApiClientHooks {
  getWorkspaceId: () => string | null
  onUnauthorized: () => void
  onWorkspaceDenied: () => void
}

let hooks: ApiClientHooks = {
  getWorkspaceId: () => null,
  onUnauthorized: () => {},
  onWorkspaceDenied: () => {},
}
// Latched so a burst of parallel 401s sends the user to sign in only once.
let hasReportedUnauthorized = false

export function configureApiClient(next: ApiClientHooks): void {
  hooks = next
  hasReportedUnauthorized = false
}

export function resetUnauthorizedLatch(): void {
  hasReportedUnauthorized = false
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function toApiError(status: number, text: string): ApiError {
  const body = parseJson(text) as
    | (Partial<ErrorBody> & Record<string, unknown>)
    | undefined
  const fields = body?.errors?.map((item) => item.message).join('\n')
  const details = body
    ? Object.fromEntries(
        Object.entries(body).filter(
          ([key]) => key !== 'error' && key !== 'code' && key !== 'errors',
        ),
      )
    : undefined
  return new ApiError(
    fields || body?.error || `HTTP ${status}`,
    status,
    body?.code,
    details && Object.keys(details).length > 0 ? details : undefined,
  )
}

function report(error: ApiError, skipUnauthorized: boolean): void {
  if (error.status === 401 && !skipUnauthorized && !hasReportedUnauthorized) {
    hasReportedUnauthorized = true
    hooks.onUnauthorized()
  }
  if (error.code === ERROR_CODES.workspaceAccessDenied) hooks.onWorkspaceDenied()
}

export interface ApiRequestInit extends RequestInit {
  skipUnauthorizedHandler?: boolean
}

export async function apiFetch<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  const { skipUnauthorizedHandler = false, ...fetchInit } = init
  const headers = new Headers(fetchInit.headers)
  const workspaceId = hooks.getWorkspaceId()
  if (workspaceId) headers.set(WORKSPACE_HEADER, workspaceId)
  if (typeof fetchInit.body === 'string' && !headers.has('content-type')) {
    headers.set('content-type', 'application/json')
  }

  const response = await fetch(`/api${path}`, {
    ...fetchInit,
    headers,
    credentials: 'include',
  })
  const text = await response.text()
  if (!response.ok) {
    const error = toApiError(response.status, text)
    report(error, skipUnauthorizedHandler)
    throw error
  }
  return (text ? JSON.parse(text) : undefined) as T
}
