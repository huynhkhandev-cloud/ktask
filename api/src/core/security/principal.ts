import type { SystemRole } from '@ktask/contracts';

export type PrincipalKind =
  | 'session'
  | 'mcp_token'
  | 'oauth'
  | 'integration_key';

export interface Principal {
  readonly userId: string;
  readonly username: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly displayName: string;
  readonly avatarUrl: string | null;
  readonly systemRole: SystemRole;
  readonly isPlatformAdmin: boolean;
  readonly isActive: boolean;
  readonly lastWorkspaceId: string | null;
  readonly kind: PrincipalKind;
  readonly boundWorkspaceId?: string;
  readonly workspaceIds?: readonly string[];
  readonly scopes?: readonly string[];
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: Principal;
  }
}
