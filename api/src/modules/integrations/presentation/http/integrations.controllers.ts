import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import {
  type CreateIntegrationInput,
  createIntegrationSchema,
  type CreateWebhookSubscriptionInput,
  createWebhookSubscriptionSchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { IntegrationsUseCase } from '../../application/use-cases/integrations.use-case';

const createProjectWebhookBodySchema = createWebhookSubscriptionSchema.omit({
  projectId: true,
});
type CreateProjectWebhookBody = Omit<
  CreateWebhookSubscriptionInput,
  'projectId'
>;

@Controller('projects/:projectId/integrations')
export class ProjectIntegrationsController {
  constructor(private readonly useCase: IntegrationsUseCase) {}

  @Get()
  list(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
  ) {
    return this.useCase.listIntegrations(user.userId, projectId);
  }

  @Post()
  create(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Body({ schema: createIntegrationSchema }) body: CreateIntegrationInput,
  ) {
    return this.useCase.createIntegration(user.userId, projectId, body);
  }

  @Get(':integId/secret')
  getSecret(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('integId') integId: string,
  ) {
    return this.useCase.getIntegrationSecret(user.userId, projectId, integId);
  }

  @Delete(':integId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('integId') integId: string,
  ) {
    await this.useCase.deleteIntegration(user.userId, projectId, integId);
  }
}

@Controller('integrations')
export class InboundIntegrationsWebhookController {
  constructor(private readonly useCase: IntegrationsUseCase) {}

  @Post('gitlab/webhook/:integrationId')
  @Public()
  @HttpCode(HttpStatus.OK)
  gitlab(
    @Param('integrationId') integrationId: string,
    @Headers('x-gitlab-token') token: string | undefined,
    @Body() payload: Record<string, unknown>,
  ) {
    return this.useCase.handleGitLabWebhook(
      integrationId,
      token,
      payload ?? {},
    );
  }

  @Post('jenkins/webhook/:integrationId')
  @Public()
  @HttpCode(HttpStatus.OK)
  jenkins(
    @Param('integrationId') integrationId: string,
    @Headers('authorization') authHeader: string | undefined,
    @Body() payload: Record<string, unknown>,
  ) {
    return this.useCase.handleJenkinsWebhook(
      integrationId,
      authHeader,
      payload ?? {},
    );
  }
}

@Controller('work-items/:id/external-refs')
export class WorkItemExternalRefsController {
  constructor(private readonly useCase: IntegrationsUseCase) {}

  @Get()
  list(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.useCase.listExternalRefs(user.userId, id);
  }
}

@Controller('webhooks')
export class OutboundWebhooksController {
  constructor(private readonly useCase: IntegrationsUseCase) {}

  @Get('project/:projectId')
  list(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
  ) {
    return this.useCase.listWebhooks(user.userId, projectId);
  }

  @Post('project/:projectId')
  createForProject(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Body({ schema: createProjectWebhookBodySchema })
    body: CreateProjectWebhookBody,
  ) {
    return this.useCase.createWebhook(user.userId, { ...body, projectId });
  }

  @Post()
  create(
    @CurrentUser() user: Principal,
    @Body({ schema: createWebhookSubscriptionSchema })
    body: CreateWebhookSubscriptionInput,
  ) {
    return this.useCase.createWebhook(user.userId, body);
  }

  @Get(':id/deliveries')
  deliveries(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.useCase.listWebhookDeliveries(user.userId, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: Principal, @Param('id') id: string) {
    await this.useCase.deleteWebhook(user.userId, id);
  }
}
