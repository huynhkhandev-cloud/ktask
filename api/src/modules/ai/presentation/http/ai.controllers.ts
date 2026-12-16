import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { Request, Response } from 'express';
import {
  type AgentDeliveryRiskInput,
  agentDeliveryRiskInputSchema,
  type AgentEpicBreakdownInput,
  agentEpicBreakdownInputSchema,
  type AgentQueryBuilderInput,
  agentQueryBuilderInputSchema,
  type AgentSprintPlannerInput,
  agentSprintPlannerInputSchema,
  type AgentWorkItemDraftInput,
  agentWorkItemDraftInputSchema,
  type AgUiEvent,
  type AiEnhanceDescriptionInput,
  aiEnhanceDescriptionSchema,
  type AiGenerateAcInput,
  aiGenerateAcSchema,
  type AiGenerateStandupInput,
  aiGenerateStandupSchema,
  type AiSummarizeSprintInput,
  aiSummarizeSprintSchema,
  type AiSummarizeWorkItemInput,
  aiSummarizeWorkItemSchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { AiUseCase } from '../../application/use-cases/ai.use-case';

@Controller('ai')
export class AiAssistsController {
  constructor(private readonly ai: AiUseCase) {}

  @Post('summarize-sprint')
  @HttpCode(HttpStatus.OK)
  summarizeSprint(
    @CurrentUser() user: Principal,
    @Body({ schema: aiSummarizeSprintSchema }) body: AiSummarizeSprintInput,
  ) {
    return this.ai.summarizeSprint(user.userId, body);
  }

  @Post('summarize-work-item')
  @HttpCode(HttpStatus.OK)
  summarizeWorkItem(
    @CurrentUser() user: Principal,
    @Body({ schema: aiSummarizeWorkItemSchema }) body: AiSummarizeWorkItemInput,
  ) {
    return this.ai.summarizeWorkItem(user.userId, body);
  }

  @Post('enhance-description')
  @HttpCode(HttpStatus.OK)
  enhanceDescription(
    @CurrentUser() user: Principal,
    @Body({ schema: aiEnhanceDescriptionSchema })
    body: AiEnhanceDescriptionInput,
  ) {
    return this.ai.enhanceDescription(user.userId, body);
  }

  @Post('generate-ac')
  @HttpCode(HttpStatus.OK)
  generateAc(
    @CurrentUser() user: Principal,
    @Body({ schema: aiGenerateAcSchema }) body: AiGenerateAcInput,
  ) {
    return this.ai.generateAcceptanceCriteria(user.userId, body);
  }

  @Post('generate-standup')
  @HttpCode(HttpStatus.OK)
  generateStandup(
    @CurrentUser() user: Principal,
    @Body({ schema: aiGenerateStandupSchema }) body: AiGenerateStandupInput,
  ) {
    return this.ai.generateStandup(user.userId, body);
  }
}

@Controller('agents')
export class AiAgentsController {
  constructor(private readonly ai: AiUseCase) {}

  @Post('work-item-draft')
  async workItemDraft(
    @CurrentUser() user: Principal,
    @Body({ schema: agentWorkItemDraftInputSchema })
    body: AgentWorkItemDraftInput,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    await this.streamSse(req, res, (emit, signal) =>
      this.ai.streamWorkItemDraftAgent(user.userId, body, emit, signal),
    );
  }

  @Post('epic-breakdown')
  async epicBreakdown(
    @CurrentUser() user: Principal,
    @Body({ schema: agentEpicBreakdownInputSchema })
    body: AgentEpicBreakdownInput,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    await this.streamSse(req, res, (emit, signal) =>
      this.ai.streamEpicBreakdownAgent(user.userId, body, emit, signal),
    );
  }

  @Post('sprint-planner')
  async sprintPlanner(
    @CurrentUser() user: Principal,
    @Body({ schema: agentSprintPlannerInputSchema })
    body: AgentSprintPlannerInput,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    await this.streamSse(req, res, (emit, signal) =>
      this.ai.streamSprintPlannerAgent(user.userId, body, emit, signal),
    );
  }

  @Post('delivery-risk')
  async deliveryRisk(
    @CurrentUser() user: Principal,
    @Body({ schema: agentDeliveryRiskInputSchema })
    body: AgentDeliveryRiskInput,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    await this.streamSse(req, res, (emit, signal) =>
      this.ai.streamDeliveryRiskAgent(user.userId, body, emit, signal),
    );
  }

  @Post('query-builder')
  async queryBuilder(
    @CurrentUser() user: Principal,
    @Body({ schema: agentQueryBuilderInputSchema })
    body: AgentQueryBuilderInput,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    await this.streamSse(req, res, (emit, signal) =>
      this.ai.streamQueryBuilderAgent(user.userId, body, emit, signal),
    );
  }

  private async streamSse(
    req: Request,
    res: Response,
    runner: (
      emit: (event: AgUiEvent) => void,
      signal: AbortSignal,
    ) => Promise<void>,
  ): Promise<void> {
    const controller = new AbortController();
    req.on('close', () => controller.abort());

    res.status(HttpStatus.OK);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const emit = (event: AgUiEvent) => {
      if (res.writableEnded) return;
      res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
    };

    await runner(emit, controller.signal);
    if (!res.writableEnded) {
      res.end();
    }
  }
}
