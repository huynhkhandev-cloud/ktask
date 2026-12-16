import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import {
  type AddRetroItemInput,
  addRetroItemSchema,
  type AddSprintItemInput,
  addSprintItemSchema,
  type BatchAddSprintItemsInput,
  batchAddSprintItemsSchema,
  type CreateBoardInput,
  createBoardSchema,
  type CreateRetroInput,
  createRetroSchema,
  type CreateSprintInput,
  createSprintSchema,
  type SetSprintCapacityInput,
  setSprintCapacitySchema,
  SPRINT_STATUSES,
  type UpdateSprintInput,
  updateSprintSchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { PlanningUseCase } from '../../application/use-cases/planning.use-case';

const listSprintsQuerySchema = z.object({
  status: z.enum(SPRINT_STATUSES).optional(),
});

const projectIdQuerySchema = z.object({
  projectId: z.string().trim().min(1, 'projectId is required.'),
});

@Controller('boards')
export class BoardsController {
  constructor(private readonly planning: PlanningUseCase) {}

  @Get('project/:projectId')
  listByProject(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
  ) {
    return this.planning.listBoards(user.userId, projectId);
  }

  @Get(':id')
  get(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.planning.getBoard(user.userId, id);
  }

  @Post()
  create(
    @CurrentUser() user: Principal,
    @Body({ schema: createBoardSchema }) body: CreateBoardInput,
  ) {
    return this.planning.createBoard(user.userId, body);
  }
}

@Controller('sprints')
export class SprintsController {
  constructor(private readonly planning: PlanningUseCase) {}

  @Get('project/:projectId')
  listByProject(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Query({ schema: listSprintsQuerySchema })
    query: z.infer<typeof listSprintsQuerySchema>,
  ) {
    return this.planning.listSprints(user.userId, projectId, query.status);
  }

  @Get(':id')
  get(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.planning.getSprint(user.userId, id);
  }

  @Post()
  create(
    @CurrentUser() user: Principal,
    @Query({ schema: projectIdQuerySchema })
    query: z.infer<typeof projectIdQuerySchema>,
    @Body({ schema: createSprintSchema }) body: CreateSprintInput,
  ) {
    return this.planning.createSprint(user.userId, query.projectId, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateSprintSchema }) body: UpdateSprintInput,
  ) {
    return this.planning.updateSprint(user.userId, id, body);
  }

  @Post(':id/start')
  @HttpCode(HttpStatus.OK)
  start(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.planning.startSprint(user.userId, id);
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  close(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.planning.closeSprint(user.userId, id);
  }

  @Post(':id/items')
  @HttpCode(HttpStatus.NO_CONTENT)
  addItem(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: addSprintItemSchema }) body: AddSprintItemInput,
  ) {
    return this.planning.addItemToSprint(user.userId, id, body.workItemId);
  }

  @Post(':id/items/batch')
  @HttpCode(HttpStatus.OK)
  batchAddItems(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: batchAddSprintItemsSchema }) body: BatchAddSprintItemsInput,
  ) {
    return this.planning.batchAddItemsToSprint(user.userId, id, body.workItemIds);
  }

  @Delete(':id/items/:workItemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeItem(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('workItemId') workItemId: string,
  ) {
    return this.planning.removeItemFromSprint(user.userId, id, workItemId);
  }

  @Put(':id/capacity')
  setCapacity(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: setSprintCapacitySchema }) body: SetSprintCapacityInput,
  ) {
    return this.planning.setSprintCapacity(user.userId, id, body);
  }
}

@Controller('retros')
export class RetrosController {
  constructor(private readonly planning: PlanningUseCase) {}

  @Get('project/:projectId')
  listByProject(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
  ) {
    return this.planning.listRetros(user.userId, projectId);
  }

  @Get(':id')
  get(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.planning.getRetro(user.userId, id);
  }

  @Post()
  create(
    @CurrentUser() user: Principal,
    @Query({ schema: projectIdQuerySchema })
    query: z.infer<typeof projectIdQuerySchema>,
    @Body({ schema: createRetroSchema }) body: CreateRetroInput,
  ) {
    return this.planning.createRetro(user.userId, query.projectId, body);
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  close(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.planning.closeRetro(user.userId, id);
  }

  @Post(':id/items')
  addItem(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: addRetroItemSchema }) body: AddRetroItemInput,
  ) {
    return this.planning.addRetroItem(user.userId, id, body);
  }

  @Delete(':id/items/:itemId')
  deleteItem(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
  ) {
    return this.planning.deleteRetroItem(user.userId, id, itemId);
  }

  @Post(':id/items/:itemId/vote')
  @HttpCode(HttpStatus.OK)
  vote(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
  ) {
    return this.planning.voteRetroItem(user.userId, id, itemId);
  }
}
