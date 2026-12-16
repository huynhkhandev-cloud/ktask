import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProjectsModule } from '../projects';
import { WorkItemsModule } from '../work-items';
import { INTEGRATIONS_REPOSITORY } from './application/ports/integrations.repository';
import { IntegrationsUseCase } from './application/use-cases/integrations.use-case';
import {
  EXTERNAL_REF_MODEL_NAME,
  ExternalRefSchema,
  PROJECT_INTEGRATION_MODEL_NAME,
  ProjectIntegrationSchema,
  WEBHOOK_DELIVERY_MODEL_NAME,
  WEBHOOK_SUB_MODEL_NAME,
  WebhookDeliverySchema,
  WebhookSubSchema,
} from './infrastructure/persistence/integrations.schemas';
import { MongoIntegrationsRepository } from './infrastructure/persistence/mongo-integrations.repository';
import { IntegrationsFacade } from './integrations.facade';
import {
  InboundIntegrationsWebhookController,
  OutboundWebhooksController,
  ProjectIntegrationsController,
  WorkItemExternalRefsController,
} from './presentation/http/integrations.controllers';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: PROJECT_INTEGRATION_MODEL_NAME,
        schema: ProjectIntegrationSchema,
      },
      { name: EXTERNAL_REF_MODEL_NAME, schema: ExternalRefSchema },
      { name: WEBHOOK_SUB_MODEL_NAME, schema: WebhookSubSchema },
      { name: WEBHOOK_DELIVERY_MODEL_NAME, schema: WebhookDeliverySchema },
    ]),
    ProjectsModule,
    WorkItemsModule,
  ],
  controllers: [
    ProjectIntegrationsController,
    InboundIntegrationsWebhookController,
    WorkItemExternalRefsController,
    OutboundWebhooksController,
  ],
  providers: [
    {
      provide: INTEGRATIONS_REPOSITORY,
      useClass: MongoIntegrationsRepository,
    },
    IntegrationsUseCase,
    IntegrationsFacade,
  ],
  exports: [IntegrationsFacade],
})
export class IntegrationsModule {}
