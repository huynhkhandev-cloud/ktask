import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { WsAuthenticator } from '@nestjs/authentication';
import type { Server, Socket } from 'socket.io';
import type { NotificationDto, PresenceUserDto } from '@ktask/contracts';
import type { Env } from '../../../../core/config/env';
import { runInWorkspace } from '../../../../core/context/request-context';
import type { Principal } from '../../../../core/security/principal';
import {
  type ActivityRecordedEvent,
  COLLABORATION_EVENTS,
  type CommentChangedEvent,
} from '../../../collaboration';
import {
  PROJECT_EVENTS,
  type ProjectChangedEvent,
  ProjectsFacade,
} from '../../../projects';
import { WORK_ITEM_EVENTS, type WorkItemEventPayload } from '../../../work-items';
import { WorkspacesFacade } from '../../../workspaces';
import { NOTIFICATION_REALTIME_PUSH } from '../../application/use-cases/notifications.use-case';

interface SocketState {
  user: Principal;
  workspaceId: string | null;
  projectIds: Set<string>;
}

@WebSocketGateway({
  path: '/socket.io',
  cors: { origin: true, credentials: true },
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly trustedOrigins: Set<string>;
  private readonly sockets = new Map<string, SocketState>();

  constructor(
    private readonly wsAuth: WsAuthenticator,
    private readonly workspaces: WorkspacesFacade,
    private readonly projects: ProjectsFacade,
    config: ConfigService<Env, true>,
  ) {
    const appOrigin = new URL(config.get('APP_BASE_URL', { infer: true })).origin;
    this.trustedOrigins = new Set([
      appOrigin,
      ...config.get('TRUSTED_ORIGIN_LIST', { infer: true }),
    ]);
  }

  async handleConnection(client: Socket): Promise<void> {
    const origin = client.handshake.headers.origin;
    if (origin && !this.trustedOrigins.has(origin)) {
      this.logger.warn(`Rejected WebSocket from untrusted origin: ${origin}`);
      client.disconnect(true);
      return;
    }

    const authResult = await this.wsAuth.authenticateConnection(
      client,
      client.request,
      { required: true },
    );
    const principal = authResult?.user as Principal | undefined;
    if (!principal?.userId) {
      client.disconnect(true);
      return;
    }

    const rawWs =
      typeof client.handshake.auth?.workspaceId === 'string'
        ? client.handshake.auth.workspaceId
        : typeof client.handshake.headers['x-workspace-id'] === 'string'
          ? client.handshake.headers['x-workspace-id']
          : null;

    let workspaceId: string | null = null;
    if (rawWs && (await this.workspaces.isActiveMember(rawWs, principal.userId))) {
      workspaceId = rawWs;
    }

    this.sockets.set(client.id, {
      user: principal,
      workspaceId,
      projectIds: new Set(),
    });
    await client.join(`user:${principal.userId}`);
  }

  handleDisconnect(client: Socket): void {
    const state = this.sockets.get(client.id);
    if (!state) return;
    this.sockets.delete(client.id);
    for (const projectId of state.projectIds) {
      this.broadcastPresence(projectId);
    }
  }

  @SubscribeMessage('project:join')
  async handleProjectJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { projectId?: string; workspaceId?: string },
  ): Promise<{ ok: boolean; error?: string; presence?: PresenceUserDto[] }> {
    const state = this.sockets.get(client.id);
    if (!state) return { ok: false, error: 'Unauthorized.' };

    const projectId = payload?.projectId?.trim();
    if (!projectId) return { ok: false, error: 'Project ID is required.' };

    const workspaceId = payload?.workspaceId?.trim() || state.workspaceId;
    if (!workspaceId) {
      return { ok: false, error: 'You are not a member of this project.' };
    }
    const wsRole = await this.workspaces.getRole(workspaceId, state.user.userId);
    if (!wsRole) {
      return { ok: false, error: 'You are not a member of this project.' };
    }
    state.workspaceId = workspaceId;

    const allowed = await runInWorkspace(
      workspaceId,
      async () => {
        try {
          await this.projects.ensurePermission(
            projectId,
            state.user.userId,
            'ProjectRead',
          );
          return true;
        } catch {
          return false;
        }
      },
      wsRole,
    );

    if (!allowed) {
      return { ok: false, error: 'You are not a member of this project.' };
    }

    state.projectIds.add(projectId);
    await client.join(`project:${projectId}`);
    const presence = this.computeProjectPresence(projectId);
    this.broadcastPresence(projectId);
    return { ok: true, presence };
  }

  @SubscribeMessage('project:leave')
  async handleProjectLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { projectId?: string },
  ): Promise<{ ok: boolean }> {
    const state = this.sockets.get(client.id);
    const projectId = payload?.projectId?.trim();
    if (state && projectId && state.projectIds.has(projectId)) {
      state.projectIds.delete(projectId);
      await client.leave(`project:${projectId}`);
      this.broadcastPresence(projectId);
    }
    return { ok: true };
  }

  // ---- Server-to-client domain broadcasts ----

  @OnEvent(NOTIFICATION_REALTIME_PUSH)
  onNotificationPush(payload: {
    userId: string;
    notification: NotificationDto;
  }): void {
    this.server
      ?.to(`user:${payload.userId}`)
      .emit('notification.received', payload.notification);
  }

  @OnEvent(COLLABORATION_EVENTS.commentChanged)
  onCommentChanged(payload: CommentChangedEvent): void {
    this.server
      ?.to(`project:${payload.projectId}`)
      .emit('work_item.comment_changed', payload);
  }

  @OnEvent(COLLABORATION_EVENTS.activityRecorded)
  onActivityRecorded(payload: ActivityRecordedEvent): void {
    this.server
      ?.to(`project:${payload.projectId}`)
      .emit('work_item.activity', payload);
  }

  @OnEvent(WORK_ITEM_EVENTS.deleted)
  onWorkItemDeleted(payload: WorkItemEventPayload): void {
    this.server
      ?.to(`project:${payload.projectId}`)
      .emit('work_item.deleted', {
        projectId: payload.projectId,
        workItemId: payload.workItemId,
      });
  }

  @OnEvent(PROJECT_EVENTS.updated)
  onProjectUpdated(payload: ProjectChangedEvent): void {
    this.server
      ?.to(`project:${payload.projectId}`)
      .emit('project.activity', {
        projectId: payload.projectId,
        action: 'updated',
      });
  }

  private computeProjectPresence(projectId: string): PresenceUserDto[] {
    const unique = new Map<string, PresenceUserDto>();
    for (const state of this.sockets.values()) {
      if (state.projectIds.has(projectId)) {
        unique.set(state.user.userId, {
          userId: state.user.userId,
          displayName: state.user.displayName,
          avatarUrl: state.user.avatarUrl,
        });
      }
    }
    return Array.from(unique.values());
  }

  private broadcastPresence(projectId: string): void {
    this.server?.to(`project:${projectId}`).emit('presence.changed', {
      projectId,
      users: this.computeProjectPresence(projectId),
    });
  }
}
