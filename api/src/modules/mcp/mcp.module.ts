import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AnalyticsModule } from '../analytics';
import { CollaborationModule } from '../collaboration';
import { IdentityModule } from '../identity';
import { PlanningModule } from '../planning';
import { ProjectsModule } from '../projects';
import { TestingModule } from '../testing';
import { WikiModule } from '../wiki';
import { WorkItemsModule } from '../work-items';
import { WorkspacesModule } from '../workspaces';
import { MCP_REPOSITORY } from './application/ports/mcp.repositories';
import { CredentialsUseCase } from './application/use-cases/credentials.use-case';
import { McpServerUseCase } from './application/use-cases/mcp-server.use-case';
import { OAuthServerUseCase } from './application/use-cases/oauth-server.use-case';
import {
  INTEGRATION_KEY_MODEL_NAME,
  IntegrationKeySchema,
  MCP_TOKEN_MODEL_NAME,
  McpTokenSchema,
  OAUTH_AUTH_CODE_MODEL_NAME,
  OAUTH_AUTH_REQUEST_MODEL_NAME,
  OAUTH_CLIENT_MODEL_NAME,
  OAUTH_GRANT_MODEL_NAME,
  OAUTH_TOKEN_MODEL_NAME,
  OAuthAuthCodeSchema,
  OAuthAuthRequestSchema,
  OAuthClientSchema,
  OAuthGrantSchema,
  OAuthTokenSchema,
} from './infrastructure/persistence/mcp.schemas';
import { MongoMcpRepository } from './infrastructure/persistence/mongo-mcp.repository';
import { McpFacade } from './mcp.facade';
import {
  CredentialsController,
  McpController,
  OAuthConsentController,
  OAuthServerController,
} from './presentation/http/mcp.controllers';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: MCP_TOKEN_MODEL_NAME, schema: McpTokenSchema },
      { name: INTEGRATION_KEY_MODEL_NAME, schema: IntegrationKeySchema },
      { name: OAUTH_CLIENT_MODEL_NAME, schema: OAuthClientSchema },
      { name: OAUTH_AUTH_REQUEST_MODEL_NAME, schema: OAuthAuthRequestSchema },
      { name: OAUTH_AUTH_CODE_MODEL_NAME, schema: OAuthAuthCodeSchema },
      { name: OAUTH_GRANT_MODEL_NAME, schema: OAuthGrantSchema },
      { name: OAUTH_TOKEN_MODEL_NAME, schema: OAuthTokenSchema },
    ]),
    IdentityModule,
    WorkspacesModule,
    ProjectsModule,
    WorkItemsModule,
    PlanningModule,
    CollaborationModule,
    TestingModule,
    WikiModule,
    AnalyticsModule,
  ],
  controllers: [
    CredentialsController,
    OAuthConsentController,
    OAuthServerController,
    McpController,
  ],
  providers: [
    { provide: MCP_REPOSITORY, useClass: MongoMcpRepository },
    CredentialsUseCase,
    OAuthServerUseCase,
    McpServerUseCase,
    McpFacade,
  ],
  exports: [McpFacade],
})
export class McpModule {}
