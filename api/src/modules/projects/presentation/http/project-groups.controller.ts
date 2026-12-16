import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  type CreateProjectGroupInput,
  createProjectGroupSchema,
  type ProjectGroupDto,
  type UpdateProjectGroupInput,
  updateProjectGroupSchema,
} from '@ktask/contracts';
import { z } from 'zod';
import type { Principal } from '../../../../core/security/principal';
import { ProjectGroupsUseCase } from '../../application/use-cases/project-groups.use-case';

const listGroupsQuerySchema = z.object({
  includeArchived: z.stringbool().default(false),
});

@Controller('project-groups')
export class ProjectGroupsController {
  constructor(private readonly groups: ProjectGroupsUseCase) {}

  @Get()
  list(
    @Query({ schema: listGroupsQuerySchema })
    query: z.infer<typeof listGroupsQuerySchema>,
  ): Promise<ProjectGroupDto[]> {
    return this.groups.list(query.includeArchived);
  }

  @Get(':id')
  getById(@Param('id') id: string): Promise<ProjectGroupDto> {
    return this.groups.getById(id);
  }

  @Post()
  create(
    @CurrentUser() user: Principal,
    @Body({ schema: createProjectGroupSchema }) body: CreateProjectGroupInput,
  ): Promise<ProjectGroupDto> {
    return this.groups.create(user.userId, body);
  }

  @Put(':id')
  update(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateProjectGroupSchema }) body: UpdateProjectGroupInput,
  ): Promise<ProjectGroupDto> {
    return this.groups.update(user.userId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<void> {
    await this.groups.delete(user.userId, id);
  }
}
