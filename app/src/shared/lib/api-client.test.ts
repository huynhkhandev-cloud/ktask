import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch, configureApiClient } from './api-client';

const respond = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });

describe('apiFetch', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const onUnauthorized = vi.fn();
  const onWorkspaceDenied = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    configureApiClient({
      getWorkspaceId: () => 'ws-1',
      onUnauthorized,
      onWorkspaceDenied,
    });
  });
  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllGlobals();
  });

  it('sends the cookie and the workspace header', async () => {
    fetchMock.mockResolvedValue(respond(200, { ok: true }));
    await expect(apiFetch('/health')).resolves.toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/health');
    expect(init?.credentials).toBe('include');
    expect(new Headers(init?.headers).get('x-workspace-id')).toBe('ws-1');
  });

  it('returns undefined for an empty body', async () => {
    fetchMock.mockResolvedValue(respond(204));
    await expect(apiFetch('/x')).resolves.toBeUndefined();
  });

  it('prefers field messages over the generic error', async () => {
    fetchMock.mockResolvedValue(
      respond(400, {
        error: 'Validation failed',
        errors: [{ field: 'name', message: 'Name is required.' }],
      }),
    );
    await expect(apiFetch('/x')).rejects.toEqual(
      new ApiError('Name is required.', 400),
    );
  });

  it('reports an expired session once for a burst of requests', async () => {
    fetchMock.mockImplementation(async () => respond(401, { error: 'No.' }));
    await Promise.allSettled([apiFetch('/a'), apiFetch('/b')]);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('reports a workspace the user lost access to', async () => {
    fetchMock.mockResolvedValue(
      respond(403, { error: 'No.', code: 'workspace_access_denied' }),
    );
    await expect(apiFetch('/x')).rejects.toThrow('No.');
    expect(onWorkspaceDenied).toHaveBeenCalledTimes(1);
  });

  it('copes with a response that is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html>', { status: 502 }));
    await expect(apiFetch('/x')).rejects.toThrow('HTTP 502');
  });
});
