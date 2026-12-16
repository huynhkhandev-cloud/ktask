import type { PaymentInstructionsDto, PaymentSource } from '@ktask/contracts';

export const PAYMENT_PROVIDER = Symbol('PaymentProvider');

export interface IncomingPayment {
  readonly provider: 'sepay';
  readonly providerTransactionId: string;
  readonly source: PaymentSource;
  readonly bankName: string;
  readonly accountNumber: string;
  readonly direction: string;
  readonly amount: number;
  readonly content: string;
  readonly paymentCode: string | null;
  readonly referenceCode: string | null;
  readonly transactionAt: Date;
  readonly rawPayload: Record<string, unknown>;
}

export interface PaymentProvider {
  isEnabled(): boolean;
  getConfiguredAccountNumber(): string | null;
  paymentInstructions(invoice: {
    amount: number;
    amountPaid: number;
    paymentCode: string;
  }): PaymentInstructionsDto | null;
  verifyWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
    now: Date,
  ): IncomingPayment;
  listTransactions(from: Date, to: Date): Promise<IncomingPayment[]>;
}
