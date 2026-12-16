import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import {
  type CreateCommentInput,
  createCommentSchema,
  type ListCommentsQuery,
  listCommentsQuerySchema,
  type UpdateCommentInput,
  updateCommentSchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import {
  CollaborationUseCase,
  type UploadedAttachmentFile,
} from '../../application/use-cases/collaboration.use-case';

@Controller('work-items/:workItemId')
export class CollaborationController {
  constructor(private readonly collab: CollaborationUseCase) {}

  @Get('comments')
  listComments(
    @CurrentUser() user: Principal,
    @Param('workItemId') workItemId: string,
    @Query({ schema: listCommentsQuerySchema }) query: ListCommentsQuery,
  ) {
    return this.collab.listComments(user.userId, workItemId, query.skip, query.take);
  }

  @Post('comments')
  createComment(
    @CurrentUser() user: Principal,
    @Param('workItemId') workItemId: string,
    @Body({ schema: createCommentSchema }) body: CreateCommentInput,
  ) {
    return this.collab.createComment(user.userId, workItemId, body);
  }

  @Put('comments/:commentId')
  updateComment(
    @CurrentUser() user: Principal,
    @Param('workItemId') workItemId: string,
    @Param('commentId') commentId: string,
    @Body({ schema: updateCommentSchema }) body: UpdateCommentInput,
  ) {
    return this.collab.updateComment(user.userId, workItemId, commentId, body);
  }

  @Delete('comments/:commentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteComment(
    @CurrentUser() user: Principal,
    @Param('workItemId') workItemId: string,
    @Param('commentId') commentId: string,
  ) {
    return this.collab.deleteComment(user.userId, workItemId, commentId);
  }

  @Get('activity')
  listActivity(
    @CurrentUser() user: Principal,
    @Param('workItemId') workItemId: string,
  ) {
    return this.collab.listActivity(user.userId, workItemId);
  }

  @Get('attachments')
  listAttachments(
    @CurrentUser() user: Principal,
    @Param('workItemId') workItemId: string,
  ) {
    return this.collab.listAttachments(user.userId, workItemId);
  }

  @Post('attachments')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 120 * 1024 * 1024 },
    }),
  )
  uploadAttachment(
    @CurrentUser() user: Principal,
    @Param('workItemId') workItemId: string,
    @UploadedFile() file: UploadedAttachmentFile | undefined,
  ) {
    return this.collab.uploadAttachment(user.userId, workItemId, file);
  }

  @Public()
  @Get('attachments/:attachmentId/download')
  async downloadAttachment(
    @Param('workItemId') workItemId: string,
    @Param('attachmentId') attachmentId: string,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { attachment, stream, inline } =
      await this.collab.downloadAttachmentSigned(
        workItemId,
        attachmentId,
        exp,
        sig,
      );
    const disposition = inline ? 'inline' : 'attachment';
    const encodedName = encodeURIComponent(attachment.fileName);
    res.setHeader('Content-Type', attachment.contentType);
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${attachment.fileName.replace(/"/g, '')}"; filename*=UTF-8''${encodedName}`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return new StreamableFile(stream.stream);
  }

  @Delete('attachments/:attachmentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAttachment(
    @CurrentUser() user: Principal,
    @Param('workItemId') workItemId: string,
    @Param('attachmentId') attachmentId: string,
  ) {
    return this.collab.deleteAttachment(user.userId, workItemId, attachmentId);
  }
}
