import { Inject, Injectable } from '@nestjs/common';
import type { WorkspaceRole } from '@ktask/contracts';
import { runInWorkspace } from '../../core/context/request-context';
import type {
  ResolvedWorkspaceMembership,
  WorkspaceMembershipReader,
} from '../../core/ports/workspace-resolver';
import {
  WORKSPACE_INVITATION_REPOSITORY,
  type WorkspaceInvitationRepository,
} from './application/ports/workspace-invitation.repository';
import {
  WORKSPACE_MEMBER_REPOSITORY,
  type WorkspaceMemberRepository,
} from './application/ports/workspace-member.repository';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepository,
} from './application/ports/workspace.repository';

/** Public surface of the Workspaces module for sibling modules and core guards. */
@Injectable()
export class WorkspacesFacade implements WorkspaceMembershipReader {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: WorkspaceMemberRepository,
    @Inject(WORKSPACE_INVITATION_REPOSITORY)
    private readonly invitations: WorkspaceInvitationRepository,
  ) {}

  async listActiveForUser(
    userId: string,
  ): Promise<ResolvedWorkspaceMembership[]> {
    const memberships = await this.members.listActiveByUserId(userId);
    if (memberships.length === 0) return [];
    const workspaceList = await this.workspaces.findByIds(
      memberships.map((m) => m.workspaceId),
    );
    const activeWorkspaces = new Map(
      workspaceList.filter((w) => w.isActive).map((w) => [w.id, w]),
    );
    const out: ResolvedWorkspaceMembership[] = [];
    for (const membership of memberships) {
      const ws = activeWorkspaces.get(membership.workspaceId);
      if (!ws) continue;
      out.push({
        workspaceId: ws.id,
        name: ws.name,
        slug: ws.slug,
        role: membership.role,
      });
    }
    return out;
  }

  async getRole(
    workspaceId: string,
    userId: string,
  ): Promise<WorkspaceRole | null> {
    const member = await this.members.findByWorkspaceAndUser(
      workspaceId,
      userId,
    );
    return member?.isActive ? member.role : null;
  }

  async isActiveMember(workspaceId: string, userId: string): Promise<boolean> {
    return (await this.getRole(workspaceId, userId)) !== null;
  }

  async listActiveMembers(workspaceId: string) {
    return this.members.listByWorkspaceId(workspaceId, { activeOnly: true });
  }

  async listAllActiveWorkspaces() {
    return this.workspaces.listAllActive();
  }

  async getWorkspaceById(workspaceId: string) {
    return this.workspaces.findById(workspaceId);
  }

  /** Live billable seat and stakeholder usage (including unexpired pending invitations). */
  async getLiveSeatUsage(
    workspaceId: string,
    now: Date = new Date(),
  ): Promise<{ seats: number; stakeholders: number }> {
    const [activeMembers, pendingInvites] = await Promise.all([
      this.members.listByWorkspaceId(workspaceId, { activeOnly: true }),
      runInWorkspace(workspaceId, () => this.invitations.listPending(now)),
    ]);
    let seats = 0;
    let stakeholders = 0;
    for (const m of activeMembers) {
      if (m.role === 'WorkspaceStakeholder') stakeholders += 1;
      else seats += 1;
    }
    for (const inv of pendingInvites) {
      if (inv.role === 'WorkspaceStakeholder') stakeholders += 1;
      else seats += 1;
    }
    return { seats, stakeholders };
  }

  async getWorkspaceOwnerId(workspaceId: string): Promise<string | null> {
    const members = await this.members.listByWorkspaceId(workspaceId, {
      activeOnly: true,
    });
    return members.find((m) => m.role === 'WorkspaceOwner')?.userId ?? null;
  }
}
