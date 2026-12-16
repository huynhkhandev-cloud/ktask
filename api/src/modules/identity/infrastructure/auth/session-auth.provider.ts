import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import type { Env } from '../../../../core/config/env';
import {
  FILE_STORAGE,
  type FileStorage,
} from '../../../../core/ports/file-storage';
import type { Principal } from '../../../../core/security/principal';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../application/ports/user.repository';
import { computeIsPlatformAdmin } from '../../domain/user.entity';

@Injectable()
export class SessionAuthProvider extends SessionCookieProvider<Principal> {
  private readonly platformAdminEmails: readonly string[];

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    config: ConfigService<Env, true>,
    registry: AuthenticationRegistry,
  ) {
    super();
    this.platformAdminEmails = config.get('PLATFORM_ADMIN_EMAIL_LIST', {
      infer: true,
    });
    registry.registerProvider(this, { order: 0 });
  }

  async validate(session: SessionRecord): Promise<Principal | null> {
    const user = await this.users.findById(session.userId);
    if (!user || !user.isActive) return null;
    return {
      userId: user.id,
      username: user.username,
      email: user.email,
      emailVerified: user.emailVerifiedAt !== null,
      displayName: user.displayName,
      avatarUrl: this.storage.resolveUrl(user.avatarUrl),
      systemRole: user.systemRole,
      isPlatformAdmin: computeIsPlatformAdmin(user, this.platformAdminEmails),
      isActive: user.isActive,
      lastWorkspaceId: user.lastWorkspaceId,
      kind: 'session',
    };
  }
}
