import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  AcceptInvitationInput,
  InvitationPreviewResponse,
  InviteMemberInput,
  PendingInvitationDto,
  UserWorkspaceDto,
} from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import type { Env } from '../../../../core/config/env';
import {
  getWorkspaceId,
  getWorkspaceRole,
  runInWorkspace,
} from '../../../../core/context/request-context';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import {
  MAIL_SENDER,
  type MailSender,
} from '../../../../core/ports/mail-sender';
import type { Principal } from '../../../../core/security/principal';
import { IdentityFacade } from '../../../identity';
import { seatLimitKindFor } from '../../domain/seat-accounting.policy';
import { isWorkspaceAdminOrOwner } from '../../domain/workspace.entity';
import {
  WORKSPACE_INVITATION_REPOSITORY,
  type WorkspaceInvitationRepository,
} from '../ports/workspace-invitation.repository';
import {
  WORKSPACE_MEMBER_REPOSITORY,
  type WorkspaceMemberRepository,
} from '../ports/workspace-member.repository';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepository,
} from '../ports/workspace.repository';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function generateInvitationToken(): { raw: string; hash: string } {
  const raw = randomBytes(32).toString('base64url');
  return { raw, hash: hashToken(raw) };
}
import { buildInvitationMail } from '../../domain/invitation-mail';

@Injectable()
export class InvitationsUseCase {
  private readonly appBaseUrl: string;
  private readonly logger = new Logger(InvitationsUseCase.name);

  constructor(
    private readonly identity: IdentityFacade,
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: WorkspaceMemberRepository,
    @Inject(WORKSPACE_INVITATION_REPOSITORY)
    private readonly invitations: WorkspaceInvitationRepository,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    @Inject(MAIL_SENDER) private readonly mailer: MailSender,
    config: ConfigService<Env, true>,
  ) {
    this.appBaseUrl = config
      .get('APP_BASE_URL', { infer: true })
      .replace(/\/$/, '');
  }

  private ensureAdminOrOwner(): string {
    const workspaceId = getWorkspaceId();
    if (!workspaceId) {
      throw new ForbiddenError('No active workspace selected.');
    }
    if (!isWorkspaceAdminOrOwner(getWorkspaceRole())) {
      throw new ForbiddenError(
        'Only workspace administrators can manage invitations.',
      );
    }
    return workspaceId;
  }

  async list(): Promise<PendingInvitationDto[]> {
    this.ensureAdminOrOwner();
    const now = new Date();
    const rows = await this.invitations.listPending(now);
    const inviterIds = Array.from(new Set(rows.map((r) => r.createdBy)));
    const inviters = await this.identity.findUsersByIds(inviterIds);
    const inviterNameById = new Map(inviters.map((u) => [u.id, u.displayName]));

    return rows.map((inv) => ({
      id: inv.id,
      email: inv.email,
      displayName: inv.displayName,
      role: inv.role,
      invitedAt: inv.createdAt.toISOString(),
      expiresAt: inv.expiresAt.toISOString(),
      invitedByDisplayName: inviterNameById.get(inv.createdBy) ?? 'Unknown',
    }));
  }

  async invite(
    actor: Principal,
    input: InviteMemberInput,
  ): Promise<PendingInvitationDto> {
    const workspaceId = this.ensureAdminOrOwner();
    const workspace = await this.workspaces.findById(workspaceId);
    if (!workspace) throw new NotFoundError('Workspace not found.');

    const email = input.email.trim().toLowerCase();
    const existingUser = await this.identity.findUserByEmail(email);
    if (existingUser) {
      const existingMember = await this.members.findByWorkspaceAndUser(
        workspaceId,
        existingUser.id,
      );
      if (existingMember?.isActive) {
        throw new ConflictError('That person is already a workspace member.');
      }
    }

    const existingInvite = await this.invitations.findPendingByEmail(email);
    if (!existingInvite) {
      await this.entitlements.ensureCanAdd(seatLimitKindFor(input.role), 1);
    } else if (
      seatLimitKindFor(existingInvite.role) !== seatLimitKindFor(input.role)
    ) {
      await this.entitlements.ensureCanAdd(seatLimitKindFor(input.role), 1);
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + INVITATION_TTL_MS);
    const { raw, hash } = generateInvitationToken();

    const saved = existingInvite
      ? await this.invitations.refreshPending(existingInvite.id, {
          displayName: input.displayName ?? null,
          role: input.role,
          tokenHash: hash,
          expiresAt,
          updatedBy: actor.userId,
        })
      : await this.invitations.create({
          id: uuidv7(),
          email,
          displayName: input.displayName ?? null,
          role: input.role,
          tokenHash: hash,
          expiresAt,
          createdBy: actor.userId,
        });

    if (!saved) throw new NotFoundError('Invitation not found.');

    const inviteUrl = `${this.appBaseUrl}/invite/${raw}`;
    // The invitation is already saved: a mail failure must not turn into a 500.
    let delivered = true;
    try {
      await this.mailer.send(
        buildInvitationMail({
          to: email,
          inviterName: actor.displayName,
          workspaceName: workspace.name,
          url: inviteUrl,
        }),
      );
    } catch (error) {
      delivered = false;
      const reason = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`Invitation mail was not delivered: ${reason}`);
    }

    return {
      id: saved.id,
      email: saved.email,
      displayName: saved.displayName,
      role: saved.role,
      invitedAt: saved.createdAt.toISOString(),
      expiresAt: saved.expiresAt.toISOString(),
      invitedByDisplayName: actor.displayName,
      ...(delivered ? {} : { undeliveredInviteUrl: inviteUrl }),
    };
  }

  async revoke(actor: Principal, id: string): Promise<void> {
    this.ensureAdminOrOwner();
    const deleted = await this.invitations.softDeleteById(
      id,
      actor.userId,
      new Date(),
    );
    if (!deleted) throw new NotFoundError('Invitation not found.');
  }

  async preview(token: string): Promise<InvitationPreviewResponse> {
    const invitation = await this.invitations.findByTokenHashGlobal(
      hashToken(token),
    );
    if (!invitation) throw new NotFoundError('Invitation not found.');
    const workspace = await this.workspaces.findById(invitation.workspaceId);
    if (!workspace || !workspace.isActive) {
      throw new NotFoundError('Workspace not found.');
    }
    const now = new Date();
    return {
      workspaceName: workspace.name,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt.toISOString(),
      expired: invitation.expiresAt.getTime() <= now.getTime(),
      accepted: invitation.acceptedAt !== null,
    };
  }

  async acceptByToken(
    principal: Principal,
    input: AcceptInvitationInput,
  ): Promise<UserWorkspaceDto> {
    const invitation = await this.invitations.findByTokenHashGlobal(
      hashToken(input.token),
    );
    if (!invitation) throw new NotFoundError('Invitation not found.');
    if (invitation.acceptedAt !== null) {
      throw new ConflictError('This invitation has already been accepted.');
    }
    const now = new Date();
    if (invitation.expiresAt.getTime() <= now.getTime()) {
      throw new AppError('This invitation has expired.', 400);
    }
    // No verified-email check here: holding the secret invitation token is the
    // proof, and verification mail may not reach the invitee at all. The account
    // stays unverified, so this grants nothing outside the inviting workspace.
    if (principal.email.toLowerCase() !== invitation.email.toLowerCase()) {
      throw new ForbiddenError(
        'This invitation was sent to a different email address.',
      );
    }

    const workspace = await this.workspaces.findById(invitation.workspaceId);
    if (!workspace || !workspace.isActive) {
      throw new NotFoundError('Workspace not found.');
    }

    const claimed = await this.invitations.markAcceptedGlobal(
      invitation.id,
      now,
    );
    if (!claimed) {
      throw new ConflictError('This invitation has already been accepted.');
    }

    await this.grantMembership(
      invitation.workspaceId,
      principal.userId,
      invitation.role,
      now,
    );

    if (!principal.lastWorkspaceId) {
      await this.identity.updateLastWorkspaceId(
        principal.userId,
        workspace.id,
      );
    }

    return {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      role: invitation.role,
    };
  }

  async acceptPendingForVerifiedEmail(
    userId: string,
    email: string,
  ): Promise<void> {
    const now = new Date();
    const pending = await this.invitations.listPendingByEmailGlobal(
      email.trim().toLowerCase(),
      now,
    );
    if (pending.length === 0) return;

    for (const invitation of pending) {
      const workspace = await this.workspaces.findById(invitation.workspaceId);
      if (!workspace || !workspace.isActive) continue;
      const claimed = await this.invitations.markAcceptedGlobal(
        invitation.id,
        now,
      );
      if (!claimed) continue;
      await this.grantMembership(
        invitation.workspaceId,
        userId,
        invitation.role,
        now,
      );
    }
  }

  private async grantMembership(
    workspaceId: string,
    userId: string,
    role: PendingInvitationDto['role'],
    now: Date,
  ): Promise<void> {
    const existing = await this.members.findByWorkspaceAndUser(
      workspaceId,
      userId,
    );
    if (existing?.isActive) return;

    await runInWorkspace(workspaceId, () =>
      this.entitlements.ensureCanAdd(seatLimitKindFor(role), 1),
    );

    if (existing) {
      await this.members.reactivate(workspaceId, userId, role);
    } else {
      await this.members.create({
        id: uuidv7(),
        workspaceId,
        userId,
        role,
        joinedAt: now,
      });
    }
  }
}
