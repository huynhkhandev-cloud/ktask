import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IntegrationsModule } from '../integrations';
import { NotificationsModule } from '../notifications';
import { ProjectsModule } from '../projects';
import { WorkItemsModule } from '../work-items';
import { WorkspacesModule } from '../workspaces';
import { AUTOMATION_REPOSITORY } from './application/ports/automation.repository';
import { AutomationUseCase } from './application/use-cases/automation.use-case';
import {
  AUTOMATION_RULE_MODEL_NAME,
  AutomationRuleSchema,
} from './infrastructure/persistence/automation.schema';
import { MongoAutomationRepository } from './infrastructure/persistence/mongo-automation.repository';
import { AutomationController } from './presentation/http/automation.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AUTOMATION_RULE_MODEL_NAME, schema: AutomationRuleSchema },
    ]),
    ProjectsModule,
    WorkItemsModule,
    WorkspacesModule,
    NotificationsModule,
    IntegrationsModule,
  ],
  controllers: [AutomationController],
  providers: [
    {
      provide: AUTOMATION_REPOSITORY,
      useClass: MongoAutomationRepository,
    },
    AutomationUseCase,
  ],
})
export class AutomationModule {}
