import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CLOCK, SystemClock } from '../../core/ports/clock';
import { ENTITLEMENTS } from '../../core/ports/entitlements';
import { IdentityModule } from '../identity';
import { NotificationsModule } from '../notifications';
import { BILLING_REPOSITORY } from './application/ports/billing.repository';
import { PAYMENT_PROVIDER } from './application/ports/payment-provider.port';
import { BillingUseCase } from './application/use-cases/billing.use-case';
import { BillingFacade } from './billing.facade';
import {
  INVOICE_MODEL_NAME,
  InvoiceSchema,
  PAYMENT_TX_MODEL_NAME,
  PaymentTransactionSchema,
  PLAN_MODEL_NAME,
  PlanSchema,
  SUBSCRIPTION_EVENT_MODEL_NAME,
  SUBSCRIPTION_MODEL_NAME,
  SubscriptionEventSchema,
  SubscriptionSchema,
  USAGE_COUNTER_MODEL_NAME,
  UsageCounterSchema,
} from './infrastructure/persistence/billing.schemas';
import { MongoBillingRepository } from './infrastructure/persistence/mongo-billing.repository';
import { SePayPaymentAdapter } from './infrastructure/sepay/sepay-payment.adapter';
import {
  PlatformBillingController,
  SePayWebhookController,
  WorkspaceBillingController,
} from './presentation/http/billing.controllers';

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PLAN_MODEL_NAME, schema: PlanSchema },
      { name: SUBSCRIPTION_MODEL_NAME, schema: SubscriptionSchema },
      { name: INVOICE_MODEL_NAME, schema: InvoiceSchema },
      { name: SUBSCRIPTION_EVENT_MODEL_NAME, schema: SubscriptionEventSchema },
      { name: USAGE_COUNTER_MODEL_NAME, schema: UsageCounterSchema },
      { name: PAYMENT_TX_MODEL_NAME, schema: PaymentTransactionSchema },
    ]),
    IdentityModule,
    NotificationsModule,
  ],
  controllers: [
    WorkspaceBillingController,
    PlatformBillingController,
    SePayWebhookController,
  ],
  providers: [
    { provide: CLOCK, useClass: SystemClock },
    { provide: BILLING_REPOSITORY, useClass: MongoBillingRepository },
    { provide: PAYMENT_PROVIDER, useClass: SePayPaymentAdapter },
    BillingUseCase,
    BillingFacade,
    { provide: ENTITLEMENTS, useExisting: BillingFacade },
  ],
  exports: [ENTITLEMENTS, BillingFacade, BillingUseCase, CLOCK],
})
export class BillingModule {}
