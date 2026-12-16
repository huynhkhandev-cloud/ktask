import type { SystemRole } from '@ktask/contracts';

export const PLATFORM_USERS_ADMIN_ONLY_MESSAGE =
  'Only platform administrators can manage users.';

export function validatePlatformUserMutation(input: {
  readonly actorUserId: string;
  readonly targetUserId: string;
  readonly targetIsAllowlistAdmin: boolean;
  readonly isActive?: boolean;
  readonly systemRole?: SystemRole;
}): string | null {
  if (input.actorUserId === input.targetUserId) {
    if (input.isActive === false) {
      return 'You cannot suspend your own account.';
    }
    if (input.systemRole === 'User') {
      return 'You cannot remove your own platform administrator role.';
    }
  }
  if (input.systemRole === 'User' && input.targetIsAllowlistAdmin) {
    return 'This account is granted platform administrator access via PLATFORM_ADMIN_EMAILS.';
  }
  return null;
}
