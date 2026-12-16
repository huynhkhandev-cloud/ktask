export type WorkspaceCreateDecision =
  | 'allowed'
  | 'emailNotVerified'
  | 'limitReached';

export interface WorkspaceCreatorCandidate {
  readonly isPlatformAdmin: boolean;
  readonly emailVerified: boolean;
}

/**
 * F19 self-service workspace creation policy — shared by `POST /workspaces`
 * and `GET /identity/me` (`canCreateWorkspace`).
 */
export function canCreateWorkspace(
  principal: WorkspaceCreatorCandidate,
  ownedCount: number,
  limit: number,
): WorkspaceCreateDecision {
  if (principal.isPlatformAdmin) return 'allowed';
  if (!principal.emailVerified) return 'emailNotVerified';
  if (ownedCount >= limit) return 'limitReached';
  return 'allowed';
}
