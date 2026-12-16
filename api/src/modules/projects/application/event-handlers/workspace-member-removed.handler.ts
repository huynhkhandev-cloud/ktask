import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { runInWorkspace } from '../../../../core/context/request-context';
import {
  WORKSPACE_EVENTS,
  type WorkspaceMemberRemovedEvent,
} from '../../../workspaces';
import {
  PROJECT_MEMBER_REPOSITORY,
  type ProjectMemberRepository,
} from '../ports/projects.repositories';

@Injectable()
export class WorkspaceMemberRemovedHandler {
  constructor(
    @Inject(PROJECT_MEMBER_REPOSITORY)
    private readonly members: ProjectMemberRepository,
  ) {}

  @OnEvent(WORKSPACE_EVENTS.memberRemoved)
  async handle(event: WorkspaceMemberRemovedEvent): Promise<void> {
    await runInWorkspace(event.workspaceId, () =>
      this.members.deleteAllForUserInWorkspace(event.userId),
    );
  }
}
