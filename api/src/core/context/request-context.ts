import { AsyncLocalStorage } from 'node:async_hooks';
import type { WorkspaceRole } from '@ktask/contracts';

export interface RequestContext {
  readonly requestId?: string;
  readonly workspaceId?: string;
  readonly workspaceRole?: WorkspaceRole;
  /** Set only by bypassWorkspaceIsolation. */
  readonly bypass?: boolean;
}

interface Holder {
  current: RequestContext;
}

const storage = new AsyncLocalStorage<Holder>();

export const getRequestContext = (): RequestContext =>
  storage.getStore()?.current ?? {};

export const getRequestId = (): string | undefined =>
  getRequestContext().requestId;

export const getWorkspaceId = (): string | undefined =>
  getRequestContext().workspaceId;

export const getWorkspaceRole = (): WorkspaceRole | undefined =>
  getRequestContext().workspaceRole;

export function runWithContext<T>(context: RequestContext, fn: () => T): T {
  return storage.run({ current: context }, fn);
}

// Queries are lazy: they must be awaited inside the context, or they run outside it.
const runScoped = <T>(
  patch: Partial<RequestContext>,
  fn: () => PromiseLike<T>,
) =>
  runWithContext({ ...getRequestContext(), ...patch }, async () => await fn());

export const runInWorkspace = <T>(
  workspaceId: string,
  fn: () => PromiseLike<T>,
  workspaceRole?: WorkspaceRole,
): Promise<T> => runScoped({ workspaceId, workspaceRole, bypass: false }, fn);

/** Reads and writes every workspace. Use only for sign-in, platform and job code. */
export const bypassWorkspaceIsolation = <T>(
  fn: () => PromiseLike<T>,
): Promise<T> => runScoped({ bypass: true }, fn);

/** Binds the current request to a workspace once it has been resolved. */
export function setRequestWorkspace(
  workspaceId: string,
  workspaceRole?: WorkspaceRole,
): void {
  const holder = storage.getStore();
  if (!holder) throw new Error('No request context to bind a workspace to.');
  holder.current = { ...holder.current, workspaceId, workspaceRole };
}
