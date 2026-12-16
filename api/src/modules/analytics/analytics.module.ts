import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentityModule } from '../identity';
import { NotificationsModule } from '../notifications';
import { PlanningModule } from '../planning';
import { ProjectsModule } from '../projects';
import { WorkItemsModule } from '../work-items';
import { WorkspacesModule } from '../workspaces';
import { AnalyticsFacade } from './analytics.facade';
import { ANALYTICS_STORE_REPOSITORY } from './application/ports/analytics.repository';
import { AnalyticsUseCase } from './application/use-cases/analytics.use-case';
import {
  PERF_ALERT_MODEL_NAME,
  PERF_SETTINGS_MODEL_NAME,
  PERF_SNAPSHOT_MODEL_NAME,
  PerformanceAlertSchema,
  PerformanceSettingsSchema,
  PerformanceSnapshotSchema,
  PROJECT_TARGET_MODEL_NAME,
  ProjectTargetsSchema,
} from './infrastructure/persistence/analytics.schemas';
import { MongoAnalyticsStoreRepository } from './infrastructure/persistence/mongo-analytics.repository';
import { AnalyticsController } from './presentation/http/analytics.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PERF_SETTINGS_MODEL_NAME, schema: PerformanceSettingsSchema },
      { name: PERF_SNAPSHOT_MODEL_NAME, schema: PerformanceSnapshotSchema },
      { name: PERF_ALERT_MODEL_NAME, schema: PerformanceAlertSchema },
      { name: PROJECT_TARGET_MODEL_NAME, schema: ProjectTargetsSchema },
    ]),
    IdentityModule,
    WorkspacesModule,
    ProjectsModule,
    WorkItemsModule,
    PlanningModule,
    NotificationsModule,
  ],
  controllers: [AnalyticsController],
  providers: [
    {
      provide: ANALYTICS_STORE_REPOSITORY,
      useClass: MongoAnalyticsStoreRepository,
    },
    AnalyticsUseCase,
    AnalyticsFacade,
  ],
  exports: [AnalyticsFacade, AnalyticsUseCase],
})
export class AnalyticsModule {}
