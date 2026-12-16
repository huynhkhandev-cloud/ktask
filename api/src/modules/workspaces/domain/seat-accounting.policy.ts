import type { WorkspaceRole } from '@ktask/contracts';

export type SeatLimitKind = 'Seats' | 'Stakeholders';

/**
 * `WorkspaceStakeholder` counts against the stakeholder limit; all other roles
 * count against billable seats (docs/features/02-workspaces-members.md).
 */
export function seatLimitKindFor(role: WorkspaceRole): SeatLimitKind {
  return role === 'WorkspaceStakeholder' ? 'Stakeholders' : 'Seats';
}
