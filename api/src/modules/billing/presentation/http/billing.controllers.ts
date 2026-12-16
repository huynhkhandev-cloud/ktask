import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { SkipRateLimit } from '../../../../core/security/skip-rate-limit.decorator';
import type { Request } from 'express';
import {
  type AssignPaymentInput,
  assignPaymentSchema,
  type BillingProvider,
  type CancelOrResumeSubscriptionInput,
  cancelOrResumeSubscriptionSchema,
  type CreatePlatformPlanInput,
  createPlatformPlanSchema,
  type IgnorePaymentInput,
  ignorePaymentSchema,
  type NextChangeInput,
  nextChangeSchema,
  type PaymentTransactionStatus,
  type PlatformUpdateSubscriptionInput,
  platformUpdateSubscriptionSchema,
  type QuoteRequestInput,
  quoteRequestSchema,
  type SubscriptionStatus,
  type UpdatePlatformPlanInput,
  updatePlatformPlanSchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { TolerateStaleWorkspace } from '../../../../core/security/tolerate-stale-workspace.decorator';
import { BillingUseCase } from '../../application/use-cases/billing.use-case';

@Controller('billing')
export class WorkspaceBillingController {
  constructor(private readonly billing: BillingUseCase) {}

  @Get('subscription')
  getSubscription() {
    return this.billing.getWorkspaceSubscription();
  }

  @Get('plans')
  listPublicPlans() {
    return this.billing.listPublicPlans();
  }

  @Post('quote')
  @HttpCode(HttpStatus.OK)
  quote(@Body({ schema: quoteRequestSchema }) body: QuoteRequestInput) {
    return this.billing.quoteChange(body);
  }

  @Post('invoices')
  createInvoice(
    @CurrentUser() user: Principal,
    @Body({ schema: quoteRequestSchema }) body: QuoteRequestInput,
  ) {
    return this.billing.createInvoice(user.userId, body);
  }

  @Get('invoices')
  listInvoices() {
    return this.billing.listInvoices();
  }

  @Get('invoices/:id')
  getInvoice(@Param('id') id: string) {
    return this.billing.getInvoice(id);
  }

  @Post('invoices/:id/void')
  @HttpCode(HttpStatus.OK)
  voidInvoice(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.billing.voidInvoice(user.userId, id);
  }

  @Post('subscription/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @CurrentUser() user: Principal,
    @Body({ schema: cancelOrResumeSubscriptionSchema })
    body: CancelOrResumeSubscriptionInput,
  ) {
    return this.billing.cancelSubscription(user.userId, body);
  }

  @Post('subscription/resume')
  @HttpCode(HttpStatus.OK)
  resume(
    @CurrentUser() user: Principal,
    @Body({ schema: cancelOrResumeSubscriptionSchema })
    body: CancelOrResumeSubscriptionInput,
  ) {
    return this.billing.resumeSubscription(user.userId, body);
  }

  @Put('subscription/next-change')
  nextChange(
    @CurrentUser() user: Principal,
    @Body({ schema: nextChangeSchema }) body: NextChangeInput,
  ) {
    return this.billing.setNextChange(user.userId, body);
  }
}

@Controller('platform')
@TolerateStaleWorkspace()
export class PlatformBillingController {
  constructor(private readonly billing: BillingUseCase) {}

  @Get('subscriptions')
  listSubscriptions(
    @CurrentUser() user: Principal,
    @Query('status') status?: SubscriptionStatus,
    @Query('plan') plan?: string,
    @Query('provider') provider?: BillingProvider,
  ) {
    return this.billing.platformListSubscriptions(user.userId, {
      status,
      plan,
      provider,
    });
  }

  @Put('subscriptions/:workspaceId')
  updateSubscription(
    @CurrentUser() user: Principal,
    @Param('workspaceId') workspaceId: string,
    @Body({ schema: platformUpdateSubscriptionSchema })
    body: PlatformUpdateSubscriptionInput,
  ) {
    return this.billing.platformUpdateSubscription(
      user.userId,
      workspaceId,
      body,
    );
  }

  @Get('plans')
  listPlans(@CurrentUser() user: Principal) {
    return this.billing.platformListPlans(user.userId);
  }

  @Post('plans')
  createPlan(
    @CurrentUser() user: Principal,
    @Body({ schema: createPlatformPlanSchema }) body: CreatePlatformPlanInput,
  ) {
    return this.billing.platformCreatePlan(user.userId, body);
  }

  @Put('plans/:code')
  updatePlan(
    @CurrentUser() user: Principal,
    @Param('code') code: string,
    @Body({ schema: updatePlatformPlanSchema }) body: UpdatePlatformPlanInput,
  ) {
    return this.billing.platformUpdatePlan(user.userId, code, body);
  }

  @Delete('plans/:code')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deletePlan(
    @CurrentUser() user: Principal,
    @Param('code') code: string,
  ) {
    await this.billing.platformDeletePlan(user.userId, code);
  }

  @Get('payments')
  listPayments(
    @CurrentUser() user: Principal,
    @Query('status') status?: PaymentTransactionStatus,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.billing.platformListPayments(user.userId, {
      status,
      from,
      to,
    });
  }

  @Post('payments/:id/assign')
  @HttpCode(HttpStatus.OK)
  assignPayment(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: assignPaymentSchema }) body: AssignPaymentInput,
  ) {
    return this.billing.platformAssignPayment(user.userId, id, body);
  }

  @Post('payments/:id/ignore')
  @HttpCode(HttpStatus.OK)
  ignorePayment(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: ignorePaymentSchema }) body: IgnorePaymentInput,
  ) {
    return this.billing.platformIgnorePayment(user.userId, id, body);
  }
}

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

@Controller('webhooks')
export class SePayWebhookController {
  constructor(private readonly billing: BillingUseCase) {}

  @Post('sepay')
  @Public()
  @SkipRateLimit()
  @HttpCode(HttpStatus.OK)
  handleSePay(@Req() req: RawBodyRequest) {
    const rawBody =
      req.rawBody ??
      Buffer.from(
        typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body ?? {}),
        'utf8',
      );
    return this.billing.handleSePayWebhook(rawBody, req.headers);
  }
}
