import { Module } from '@nestjs/common';
import { LLM_CLIENT } from '../../core/ports/llm-client';
import { AnalyticsModule } from '../analytics';
import { IdentityModule } from '../identity';
import { PlanningModule } from '../planning';
import { ProjectsModule } from '../projects';
import { WorkItemsModule } from '../work-items';
import { AiUseCase } from './application/use-cases/ai.use-case';
import { OpenAiCompatibleLlmAdapter } from './infrastructure/llm/openai-compatible-llm.adapter';
import {
  AiAgentsController,
  AiAssistsController,
} from './presentation/http/ai.controllers';

@Module({
  imports: [
    ProjectsModule,
    WorkItemsModule,
    PlanningModule,
    AnalyticsModule,
    IdentityModule,
  ],
  controllers: [AiAssistsController, AiAgentsController],
  providers: [
    { provide: LLM_CLIENT, useClass: OpenAiCompatibleLlmAdapter },
    AiUseCase,
  ],
})
export class AiModule {}
