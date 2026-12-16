import { Injectable } from '@nestjs/common';
import { SessionService } from '@nestjs/authentication';
import type { AuthSessionDto } from '@ktask/contracts';
import { NotFoundError } from '../../../../core/errors/app-error';

@Injectable()
export class SessionsUseCase {
  constructor(private readonly sessions: SessionService) {}

  async list(
    userId: string,
    currentSessionId: string | undefined,
  ): Promise<AuthSessionDto[]> {
    const records = await this.sessions.list(userId);
    return records
      .sort((a, b) => b.lastActiveAt.getTime() - a.lastActiveAt.getTime())
      .map((record) => ({
        id: record.id,
        userAgent:
          typeof record.metadata?.userAgent === 'string'
            ? record.metadata.userAgent
            : null,
        ip: typeof record.metadata?.ip === 'string' ? record.metadata.ip : null,
        createdAt: record.createdAt.toISOString(),
        lastSeenAt: record.lastActiveAt.toISOString(),
        expiresAt: record.expiresAt.toISOString(),
        isCurrent: record.id === currentSessionId,
      }));
  }

  async revoke(userId: string, sessionId: string): Promise<void> {
    const removed = await this.sessions.revoke(sessionId, { userId });
    if (!removed) throw new NotFoundError('Session not found.');
  }
}
