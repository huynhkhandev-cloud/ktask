import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentityModule } from '../identity';
import { ProjectsModule } from '../projects';
import { WorkItemsModule } from '../work-items';
import {
  DASHBOARD_WIDGET_REPOSITORY,
  REPORT_REPOSITORY,
  SAVED_QUERY_REPOSITORY,
} from './application/ports/queries.repositories';
import { QueriesUseCase } from './application/use-cases/queries.use-case';
import {
  MongoDashboardWidgetRepository,
  MongoReportRepository,
  MongoSavedQueryRepository,
} from './infrastructure/persistence/mongo-queries.repositories';
import {
  DASHBOARD_WIDGET_MODEL_NAME,
  DashboardWidgetSchema,
  REPORT_MODEL_NAME,
  ReportSchema,
  SAVED_QUERY_MODEL_NAME,
  SavedQuerySchema,
} from './infrastructure/persistence/queries.schemas';
import { QueriesController } from './presentation/http/queries.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SAVED_QUERY_MODEL_NAME, schema: SavedQuerySchema },
      { name: DASHBOARD_WIDGET_MODEL_NAME, schema: DashboardWidgetSchema },
      { name: REPORT_MODEL_NAME, schema: ReportSchema },
    ]),
    IdentityModule,
    ProjectsModule,
    WorkItemsModule,
  ],
  controllers: [QueriesController],
  providers: [
    { provide: SAVED_QUERY_REPOSITORY, useClass: MongoSavedQueryRepository },
    {
      provide: DASHBOARD_WIDGET_REPOSITORY,
      useClass: MongoDashboardWidgetRepository,
    },
    { provide: REPORT_REPOSITORY, useClass: MongoReportRepository },
    QueriesUseCase,
  ],
  exports: [QueriesUseCase],
})
export class QueriesModule {}
