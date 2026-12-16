import { Inject, Injectable } from '@nestjs/common';
import type {
  ActivityLogDto,
  CommentDto,
  CreateCommentInput,
  PagedCommentsResponse,
  UpdateCommentInput,
} from '@ktask/contracts';
import {
  ATTACHMENT_REPOSITORY,
  type AttachmentRepository,
} from './application/ports/collaboration.repositories';
import { CollaborationUseCase } from './application/use-cases/collaboration.use-case';

/** Public facade for Billing (storage usage) and MCP. */
@Injectable()
export class CollaborationFacade {
  constructor(
    @Inject(ATTACHMENT_REPOSITORY)
    private readonly attachments: AttachmentRepository,
    private readonly useCase: CollaborationUseCase,
  ) {}

  getWorkspaceStorageBytes(): Promise<number> {
    return this.attachments.sumSizeBytes();
  }

  listComments(
    actorId: string,
    workItemId: string,
  ): Promise<PagedCommentsResponse> {
    return this.useCase.listComments(actorId, workItemId);
  }

  createComment(
    actorId: string,
    workItemId: string,
    input: CreateCommentInput,
  ): Promise<CommentDto> {
    return this.useCase.createComment(actorId, workItemId, input);
  }

  updateComment(
    actorId: string,
    workItemId: string,
    commentId: string,
    input: UpdateCommentInput,
  ): Promise<CommentDto> {
    return this.useCase.updateComment(actorId, workItemId, commentId, input);
  }

  deleteComment(
    actorId: string,
    workItemId: string,
    commentId: string,
  ): Promise<void> {
    return this.useCase.deleteComment(actorId, workItemId, commentId);
  }

  listActivity(actorId: string, workItemId: string): Promise<ActivityLogDto[]> {
    return this.useCase.listActivity(actorId, workItemId);
  }
}
