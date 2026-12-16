import type { OAuthProvider, SystemRole } from '@ktask/contracts';

export interface User {
  readonly id: string;
  readonly username: string;
  readonly email: string;
  readonly emailVerifiedAt: Date | null;
  readonly displayName: string;
  readonly avatarUrl: string | null;
  readonly systemRole: SystemRole;
  readonly isActive: boolean;
  readonly lastLoginAt: Date | null;
  readonly lastWorkspaceId: string | null;
  readonly failedLoginAttempts: number;
  readonly lockedUntil: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface UserWithCredentials {
  readonly user: User;
  readonly passwordHash: string | null;
}

export interface ExternalIdentity {
  readonly id: string;
  readonly userId: string;
  readonly provider: OAuthProvider;
  readonly providerUserId: string;
  readonly email: string | null;
  readonly linkedAt: Date;
}

export type PendingAuthTokenPurpose =
  | 'oauth_register_pending'
  | 'oauth_link_pending';

export interface PendingOAuthRegistrationPayload {
  readonly provider: OAuthProvider;
  readonly providerUserId: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly displayName: string | null;
  readonly avatarUrl: string | null;
  readonly returnTo: string;
}

export interface PendingOAuthLinkPayload {
  readonly provider: OAuthProvider;
  readonly providerUserId: string;
  readonly email: string;
  readonly targetUserId: string;
  readonly returnTo: string;
}

export interface PendingAuthTokenRecord<
  TPayload = Record<string, unknown>,
> {
  readonly id: string;
  readonly purpose: PendingAuthTokenPurpose;
  readonly tokenHash: string;
  readonly userId: string | null;
  readonly payload: TPayload;
  readonly expiresAt: Date;
  readonly consumedAt: Date | null;
  readonly createdAt: Date;
}

export function computeIsPlatformAdmin(
  user: Pick<User, 'systemRole' | 'email' | 'emailVerifiedAt'>,
  allowlistEmails: readonly string[],
): boolean {
  if (user.systemRole === 'SystemAdmin') return true;
  if (!user.emailVerifiedAt) return false;
  return allowlistEmails.includes(user.email.toLowerCase());
}
