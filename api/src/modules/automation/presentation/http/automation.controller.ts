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
import {
  type CreateAutomationRuleInput,
  createAutomationRuleSchema,
  type UpdateAutomationRuleInput,
  updateAutomationRuleSchema,
} from '@ktask/contracts';
import { BadRequestError } from '../../../../core/errors/app-error';
import type { Principal } from '../../../../core/security/principal';
import { AutomationUseCase } from '../../application/use-cases/automation.use-case';

@Controller('automation/rules')
export class AutomationController {
  constructor(private readonly useCase: AutomationUseCase) {}

  @Get()
  list(
    @CurrentUser() user: Principal,
    @Query('projectId') projectId: string | undefined,
  ) {
    if (!projectId) {
      throw new BadRequestError('projectId query parameter is required.');
    }
    return this.useCase.listRules(user.userId, projectId);
  }

  @Get(':id')
  getOne(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.useCase.getRule(user.userId, id);
  }

  @Post()
  create(
    @CurrentUser() user: Principal,
    @Body({ schema: createAutomationRuleSchema })
    body: CreateAutomationRuleInput,
  ) {
    return this.useCase.createRule(user.userId, body);
  }

  @Put(':id')
  update(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateAutomationRuleSchema })
    body: UpdateAutomationRuleInput,
  ) {
    return this.useCase.updateRule(user.userId, id, body);
  }

  @Patch(':id/toggle')
  toggle(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.useCase.toggleRule(user.userId, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: Principal, @Param('id') id: string) {
    await this.useCase.deleteRule(user.userId, id);
  }
}
