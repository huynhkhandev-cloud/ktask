import { Module, type OnModuleInit } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { UsageProviderRegistry } from '../../core/ports/usage-providers';
import { WORKSPACE_MEMBERSHIP_READER } from '../../core/ports/workspace-resolver';
import { WorkspaceResolutionGuard } from '../../core/security/workspace-resolution.guard';
import { IdentityModule } from '../identity';
import { AcceptPendingInvitationsHandler } from './application/event-handlers/accept-pending-invitations.handler';
import { VIEW_PREFERENCE_REPOSITORY } from './application/ports/view-preference.repository';
import { WORKSPACE_INVITATION_REPOSITORY } from './application/ports/workspace-invitation.repository';
import { WORKSPACE_MEMBER_REPOSITORY } from './application/ports/workspace-member.repository';
import { WORKSPACE_REPOSITORY } from './application/ports/workspace.repository';
import { GetCurrentUserUseCase } from './application/use-cases/get-current-user.use-case';
import { InvitationsUseCase } from './application/use-cases/invitations.use-case';
import { MembersUseCase } from './application/use-cases/members.use-case';
import { PlatformUsersUseCase } from './application/use-cases/platform-users.use-case';
import { UpdateProfileUseCase } from './application/use-cases/update-profile.use-case';
import { ViewPreferencesUseCase } from './application/use-cases/view-preferences.use-case';
import { WorkspacesUseCase } from './application/use-cases/workspaces.use-case';
import { MongoViewPreferenceRepository } from './infrastructure/persistence/mongo-view-preference.repository';
import { MongoWorkspaceInvitationRepository } from './infrastructure/persistence/mongo-workspace-invitation.repository';
import { MongoWorkspaceMemberRepository } from './infrastructure/persistence/mongo-workspace-member.repository';
import { MongoWorkspaceRepository } from './infrastructure/persistence/mongo-workspace.repository';
import {
  VIEW_PREFERENCE_MODEL_NAME,
  ViewPreferenceSchema,
} from './infrastructure/persistence/view-preference.schema';
import {
  WORKSPACE_INVITATION_MODEL_NAME,
  WorkspaceInvitationSchema,
} from './infrastructure/persistence/workspace-invitation.schema';
import {
  WORKSPACE_MEMBER_MODEL_NAME,
  WorkspaceMemberSchema,
} from './infrastructure/persistence/workspace-member.schema';
import {
  WORKSPACE_MODEL_NAME,
  WorkspaceSchema,
} from './infrastructure/persistence/workspace.schema';
import { IdentityController } from './presentation/http/identity.controller';
import { PlatformUsersController } from './presentation/http/platform-users.controller';
import { WorkspacesFacade } from './workspaces.facade';

@Module({
  imports: [
    IdentityModule,
    MongooseModule.forFeature([
      { name: WORKSPACE_MODEL_NAME, schema: WorkspaceSchema },
      { name: WORKSPACE_MEMBER_MODEL_NAME, schema: WorkspaceMemberSchema },
      {
        name: WORKSPACE_INVITATION_MODEL_NAME,
        schema: WorkspaceInvitationSchema,
      },
      { name: VIEW_PREFERENCE_MODEL_NAME, schema: ViewPreferenceSchema },
    ]),
  ],
  controllers: [IdentityController, PlatformUsersController],
  providers: [
    MongoWorkspaceRepository,
    { provide: WORKSPACE_REPOSITORY, useExisting: MongoWorkspaceRepository },
    MongoWorkspaceMemberRepository,
    {
      provide: WORKSPACE_MEMBER_REPOSITORY,
      useExisting: MongoWorkspaceMemberRepository,
    },
    MongoWorkspaceInvitationRepository,
    {
      provide: WORKSPACE_INVITATION_REPOSITORY,
      useExisting: MongoWorkspaceInvitationRepository,
    },
    MongoViewPreferenceRepository,
    {
      provide: VIEW_PREFERENCE_REPOSITORY,
      useExisting: MongoViewPreferenceRepository,
    },
    GetCurrentUserUseCase,
    UpdateProfileUseCase,
    WorkspacesUseCase,
    MembersUseCase,
    PlatformUsersUseCase,
    InvitationsUseCase,
    ViewPreferencesUseCase,
    AcceptPendingInvitationsHandler,
    WorkspacesFacade,
    { provide: WORKSPACE_MEMBERSHIP_READER, useExisting: WorkspacesFacade },
    { provide: APP_GUARD, useClass: WorkspaceResolutionGuard },
  ],
  exports: [WorkspacesFacade, WORKSPACE_MEMBERSHIP_READER],
})
export class WorkspacesModule implements OnModuleInit {
  constructor(
    private readonly usage: UsageProviderRegistry,
    private readonly facade: WorkspacesFacade,
  ) { }

  onModuleInit(): void {
    this.usage.registerWorkspaceProviders({
      getLiveSeatUsage: (wsId, now) => this.facade.getLiveSeatUsage(wsId, now),
      getWorkspaceOwnerId: (wsId) => this.facade.getWorkspaceOwnerId(wsId),
      getWorkspaceById: async (wsId) => {
        const ws = await this.facade.getWorkspaceById(wsId);
        return ws ? { id: ws.id, name: ws.name } : null;
      },
      listAllActiveWorkspaces: async () => {
        const all = await this.facade.listAllActiveWorkspaces();
        return all.map((w) => ({ id: w.id, name: w.name }));
      },
    });
  }
}
