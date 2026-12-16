import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser, Public } from '@nestjs/authentication';
import {
  type AcceptInvitationInput,
  acceptInvitationSchema,
  type AddMemberInput,
  addMemberSchema,
  type CreateWorkspaceInput,
  createWorkspaceSchema,
  type CurrentUserResponse,
  deleteViewPreferenceQuerySchema,
  type InvitationPreviewResponse,
  type InviteMemberInput,
  inviteMemberSchema,
  type ListUsersQuery,
  listUsersQuerySchema,
  type PagedUsersResponse,
  type PendingInvitationDto,
  type SaveViewPreferenceInput,
  saveViewPreferenceSchema,
  type SelectWorkspaceInput,
  selectWorkspaceSchema,
  type UpdateMemberRoleInput,
  updateMemberRoleSchema,
  type UpdateProfileInput,
  updateProfileSchema,
  type UserProfileResponse,
  type UserWorkspaceDto,
  type ViewPreferenceEntryDto,
  type WorkspaceMemberDto,
} from '@ktask/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { NotFoundError } from '../../../../core/errors/app-error';
import {
  FILE_STORAGE,
  type FileStorage,
} from '../../../../core/ports/file-storage';
import type { Principal } from '../../../../core/security/principal';
import { TolerateStaleWorkspace } from '../../../../core/security/tolerate-stale-workspace.decorator';
import { GetCurrentUserUseCase } from '../../application/use-cases/get-current-user.use-case';
import { InvitationsUseCase } from '../../application/use-cases/invitations.use-case';
import { MembersUseCase } from '../../application/use-cases/members.use-case';
import { UpdateProfileUseCase } from '../../application/use-cases/update-profile.use-case';
import { ViewPreferencesUseCase } from '../../application/use-cases/view-preferences.use-case';
import { WorkspacesUseCase } from '../../application/use-cases/workspaces.use-case';

@Controller('identity')
export class IdentityController {
  constructor(
    private readonly getCurrentUser: GetCurrentUserUseCase,
    private readonly updateProfileUseCase: UpdateProfileUseCase,
    private readonly workspacesUseCase: WorkspacesUseCase,
    private readonly membersUseCase: MembersUseCase,
    private readonly invitationsUseCase: InvitationsUseCase,
    private readonly viewPreferencesUseCase: ViewPreferencesUseCase,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  @TolerateStaleWorkspace()
  @Get('me')
  me(@CurrentUser() user: Principal): Promise<CurrentUserResponse> {
    return this.getCurrentUser.execute(user.userId);
  }

  @TolerateStaleWorkspace()
  @Patch('me')
  updateMe(
    @CurrentUser() user: Principal,
    @Body({ schema: updateProfileSchema }) body: UpdateProfileInput,
  ): Promise<CurrentUserResponse> {
    return this.updateProfileUseCase.updateDisplayName(user.userId, body);
  }

  @TolerateStaleWorkspace()
  @Put('me/last-workspace')
  @HttpCode(204)
  async setLastWorkspace(
    @CurrentUser() user: Principal,
    @Body({ schema: selectWorkspaceSchema }) body: SelectWorkspaceInput,
  ): Promise<void> {
    await this.workspacesUseCase.selectLastWorkspace(user.userId, body);
  }

  @TolerateStaleWorkspace()
  @Post('me/avatar')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  uploadAvatar(
    @CurrentUser() user: Principal,
    @UploadedFile()
    file:
      | {
          buffer: Buffer;
          mimetype: string;
          originalname: string;
          size: number;
        }
      | undefined,
  ): Promise<CurrentUserResponse> {
    return this.updateProfileUseCase.uploadAvatar(user.userId, file);
  }

  @TolerateStaleWorkspace()
  @Get('files/*path')
  async serveFile(
    @Param('path') rawPath: string | string[],
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const key = Array.isArray(rawPath) ? rawPath.join('/') : rawPath;
    if (!key.startsWith('avatars/')) {
      throw new NotFoundError('File not found.');
    }
    const found = await this.storage.getStream(key);
    if (!found) throw new NotFoundError('File not found.');
    response.setHeader('Content-Type', found.contentType);
    response.setHeader('Cache-Control', 'private, max-age=3600');
    return new StreamableFile(found.stream);
  }

  @TolerateStaleWorkspace()
  @Post('workspaces')
  createWorkspace(
    @CurrentUser() user: Principal,
    @Body({ schema: createWorkspaceSchema }) body: CreateWorkspaceInput,
  ): Promise<UserWorkspaceDto> {
    return this.workspacesUseCase.create(user, body);
  }

  @Get('users')
  listUsers(
    @Query({ schema: listUsersQuerySchema }) query: ListUsersQuery,
  ): Promise<PagedUsersResponse> {
    return this.membersUseCase.listUsers(query);
  }

  @Get('users/:userId')
  getUser(@Param('userId') userId: string): Promise<UserProfileResponse> {
    return this.membersUseCase.getUserProfile(userId);
  }

  @Get('members')
  listMembers(): Promise<WorkspaceMemberDto[]> {
    return this.membersUseCase.listMembers();
  }

  @Post('members')
  addMember(
    @Body({ schema: addMemberSchema }) body: AddMemberInput,
  ): Promise<WorkspaceMemberDto> {
    return this.membersUseCase.addMember(body);
  }

  @Patch('members/:id/role')
  updateMemberRole(
    @Param('id') memberId: string,
    @Body({ schema: updateMemberRoleSchema }) body: UpdateMemberRoleInput,
  ): Promise<WorkspaceMemberDto> {
    return this.membersUseCase.updateRole(memberId, body);
  }

  @Delete('members/:id')
  @HttpCode(204)
  async removeMember(
    @CurrentUser() user: Principal,
    @Param('id') memberId: string,
  ): Promise<void> {
    await this.membersUseCase.removeMember(user.userId, memberId);
  }

  @Public()
  @Get('invitations/preview/:token')
  previewInvitation(
    @Param('token') token: string,
  ): Promise<InvitationPreviewResponse> {
    return this.invitationsUseCase.preview(token);
  }

  @TolerateStaleWorkspace()
  @Post('invitations/accept')
  @HttpCode(200)
  acceptInvitation(
    @CurrentUser() user: Principal,
    @Body({ schema: acceptInvitationSchema }) body: AcceptInvitationInput,
  ): Promise<UserWorkspaceDto> {
    return this.invitationsUseCase.acceptByToken(user, body);
  }

  @Get('invitations')
  listInvitations(): Promise<PendingInvitationDto[]> {
    return this.invitationsUseCase.list();
  }

  @Post('invitations')
  createInvitation(
    @CurrentUser() user: Principal,
    @Body({ schema: inviteMemberSchema }) body: InviteMemberInput,
  ): Promise<PendingInvitationDto> {
    return this.invitationsUseCase.invite(user, body);
  }

  @Delete('invitations/:id')
  @HttpCode(204)
  async revokeInvitation(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<void> {
    await this.invitationsUseCase.revoke(user, id);
  }

  @Get('me/view-preferences')
  listViewPreferences(
    @CurrentUser() user: Principal,
  ): Promise<ViewPreferenceEntryDto[]> {
    return this.viewPreferencesUseCase.list(user.userId);
  }

  @Put('me/view-preferences')
  saveViewPreference(
    @CurrentUser() user: Principal,
    @Body({ schema: saveViewPreferenceSchema }) body: SaveViewPreferenceInput,
  ): Promise<ViewPreferenceEntryDto> {
    return this.viewPreferencesUseCase.save(user.userId, body);
  }

  @Delete('me/view-preferences')
  @HttpCode(204)
  async deleteViewPreference(
    @CurrentUser() user: Principal,
    @Query({ schema: deleteViewPreferenceQuerySchema })
    query: z.infer<typeof deleteViewPreferenceQuerySchema>,
  ): Promise<void> {
    await this.viewPreferencesUseCase.reset(user.userId, query.projectId);
  }
}
