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
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  type CreateWikiPageInput,
  createWikiPageSchema,
  type MoveWikiPageInput,
  moveWikiPageSchema,
  type UpdateWikiPageInput,
  updateWikiPageSchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { WikiUseCase } from '../../application/use-cases/wiki.use-case';

@Controller('projects/:projectId/wiki')
export class WikiController {
  constructor(private readonly wiki: WikiUseCase) {}

  @Get()
  getTree(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
  ) {
    return this.wiki.getTree(user.userId, projectId);
  }

  @Get(':pageId')
  getPage(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('pageId') pageId: string,
  ) {
    return this.wiki.getPage(user.userId, projectId, pageId);
  }

  @Post()
  createPage(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Body({ schema: createWikiPageSchema }) body: CreateWikiPageInput,
  ) {
    return this.wiki.createPage(user.userId, projectId, body);
  }

  @Put(':pageId')
  updatePage(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('pageId') pageId: string,
    @Body({ schema: updateWikiPageSchema }) body: UpdateWikiPageInput,
  ) {
    return this.wiki.updatePage(user.userId, projectId, pageId, body);
  }

  @Post(':pageId/move')
  @HttpCode(HttpStatus.OK)
  movePage(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('pageId') pageId: string,
    @Body({ schema: moveWikiPageSchema }) body: MoveWikiPageInput,
  ) {
    return this.wiki.movePage(user.userId, projectId, pageId, body);
  }

  @Delete(':pageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deletePage(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('pageId') pageId: string,
  ) {
    return this.wiki.deletePage(user.userId, projectId, pageId);
  }
}
