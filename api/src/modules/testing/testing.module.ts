import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentityModule } from '../identity';
import { PlanningModule } from '../planning';
import { ProjectsModule } from '../projects';
import { WorkItemsModule } from '../work-items';
import {
  TEST_CASE_REPOSITORY,
  TEST_RESULT_REPOSITORY,
  TEST_RUN_REPOSITORY,
} from './application/ports/testing.repositories';
import { TestingUseCase } from './application/use-cases/testing.use-case';
import {
  MongoTestCaseRepository,
  MongoTestResultRepository,
  MongoTestRunRepository,
} from './infrastructure/persistence/mongo-testing.repositories';
import {
  TEST_CASE_MODEL_NAME,
  TEST_RESULT_MODEL_NAME,
  TEST_RUN_MODEL_NAME,
  TestCaseSchema,
  TestResultSchema,
  TestRunSchema,
} from './infrastructure/persistence/testing.schemas';
import { TestingController } from './presentation/http/testing.controller';
import { TestingFacade } from './testing.facade';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: TEST_CASE_MODEL_NAME, schema: TestCaseSchema },
      { name: TEST_RUN_MODEL_NAME, schema: TestRunSchema },
      { name: TEST_RESULT_MODEL_NAME, schema: TestResultSchema },
    ]),
    IdentityModule,
    ProjectsModule,
    WorkItemsModule,
    PlanningModule,
  ],
  controllers: [TestingController],
  providers: [
    { provide: TEST_CASE_REPOSITORY, useClass: MongoTestCaseRepository },
    { provide: TEST_RUN_REPOSITORY, useClass: MongoTestRunRepository },
    { provide: TEST_RESULT_REPOSITORY, useClass: MongoTestResultRepository },
    TestingUseCase,
    TestingFacade,
  ],
  exports: [TestingFacade, TestingUseCase],
})
export class TestingModule {}
