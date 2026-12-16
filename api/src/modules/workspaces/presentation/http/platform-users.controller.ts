import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  type ListPlatformUsersQuery,
  listPlatformUsersQuerySchema,
  type UpdatePlatformUserInput,
  updatePlatformUserSchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { TolerateStaleWorkspace } from '../../../../core/security/tolerate-stale-workspace.decorator';
import { PlatformUsersUseCase } from '../../application/use-cases/platform-users.use-case';

@Controller('platform/users')
@TolerateStaleWorkspace()
export class PlatformUsersController {
  constructor(private readonly platformUsers: PlatformUsersUseCase) {}

  @Get()
  list(
    @CurrentUser() principal: Principal,
    @Query({ schema: listPlatformUsersQuerySchema })
    query: ListPlatformUsersQuery,
  ) {
    return this.platformUsers.list(principal, query);
  }

  @Patch(':userId')
  update(
    @CurrentUser() principal: Principal,
    @Param('userId') userId: string,
    @Body({ schema: updatePlatformUserSchema }) body: UpdatePlatformUserInput,
  ) {
    return this.platformUsers.update(principal, userId, body);
  }

  @Post(':userId/revoke-sessions')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeSessions(
    @CurrentUser() principal: Principal,
    @Param('userId') userId: string,
  ) {
    await this.platformUsers.revokeSessions(principal, userId);
  }
}
