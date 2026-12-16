import { Injectable } from '@nestjs/common';
import type { Entitlements } from '../../core/ports/entitlements';
import { BillingUseCase } from './application/use-cases/billing.use-case';

/** Implements the core `Entitlements` port using real plans, subscriptions & usage counters. */
@Injectable()
export class BillingFacade implements Entitlements {
  constructor(private readonly billing: BillingUseCase) {}

  ensureFeature(feature: string): Promise<void> {
    return this.billing.ensureFeature(feature);
  }

  hasFeature(feature: string): Promise<boolean> {
    return this.billing.hasFeature(feature);
  }

  ensureCanAdd(limit: string, count: number): Promise<void> {
    return this.billing.ensureCanAdd(limit, count);
  }

  getLimit(limit: string): Promise<number | null> {
    return this.billing.getLimit(limit);
  }

  consumeMeter(meter: string, amount?: number): Promise<void> {
    return this.billing.consumeMeter(meter, amount);
  }

  runHourlyLifecycleAndExpiry() {
    return this.billing.runHourlyLifecycleAndExpiry();
  }

  runSePayReconciliation() {
    return this.billing.runSePayReconciliation();
  }
}
