import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentityModule } from '../identity';
import { ProjectsModule } from '../projects';
import { TestingModule } from '../testing';
import { WorkItemsModule } from '../work-items';
import {
  KPI_REPOSITORY,
  METRIC_DEF_REPOSITORY,
  OBJECTIVE_REPOSITORY,
} from './application/ports/metrics.repositories';
import { MetricsUseCase } from './application/use-cases/metrics.use-case';
import {
  KPI_MODEL_NAME,
  KpiSchema,
  METRIC_DEF_MODEL_NAME,
  MetricDefSchema,
  OBJECTIVE_MODEL_NAME,
  ObjectiveSchema,
} from './infrastructure/persistence/metrics.schemas';
import {
  MongoKpiRepository,
  MongoMetricDefRepository,
  MongoObjectiveRepository,
} from './infrastructure/persistence/mongo-metrics.repositories';
import { MetricsFacade } from './metrics.facade';
import { MetricsController } from './presentation/http/metrics.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: METRIC_DEF_MODEL_NAME, schema: MetricDefSchema },
      { name: KPI_MODEL_NAME, schema: KpiSchema },
      { name: OBJECTIVE_MODEL_NAME, schema: ObjectiveSchema },
    ]),
    IdentityModule,
    ProjectsModule,
    WorkItemsModule,
    TestingModule,
  ],
  controllers: [MetricsController],
  providers: [
    { provide: METRIC_DEF_REPOSITORY, useClass: MongoMetricDefRepository },
    { provide: KPI_REPOSITORY, useClass: MongoKpiRepository },
    { provide: OBJECTIVE_REPOSITORY, useClass: MongoObjectiveRepository },
    MetricsUseCase,
    MetricsFacade,
  ],
  exports: [MetricsFacade, MetricsUseCase],
})
export class MetricsModule {}
