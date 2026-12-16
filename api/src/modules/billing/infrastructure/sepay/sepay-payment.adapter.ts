import { createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { PaymentInstructionsDto } from '@ktask/contracts';
import type { Env } from '../../../../core/config/env';
import {
  BadRequestError,
  UnauthorizedError,
} from '../../../../core/errors/app-error';
import type {
  IncomingPayment,
  PaymentProvider,
} from '../../application/ports/payment-provider.port';
import {
  buildTransferContent,
  buildVietQrUrl,
  extractPaymentCode,
} from '../../domain/billing.policy';

const MAX_WEBHOOK_SKEW_SECONDS = 300; // 5 minutes per F17

const sepayWebhookBodySchema = z.object({
  id: z.union([z.number(), z.string()]),
  gateway: z.string().min(1),
  transactionDate: z.string().min(1),
  accountNumber: z.string().min(1),
  code: z.string().nullable().optional(),
  content: z.string().default(''),
  transferType: z.string().min(1),
  transferAmount: z.coerce.number().int().min(0),
  referenceCode: z.string().nullable().optional(),
});

function parseVietnamTimestamp(raw: string): Date {
  // Format from SePay: "YYYY-MM-DD HH:mm:ss" in Asia/Ho_Chi_Minh (+07:00)
  const trimmed = raw.trim();
  const isoLike = trimmed.includes('T')
    ? trimmed
    : `${trimmed.replace(' ', 'T')}+07:00`;
  const d = new Date(isoLike);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

function readHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string {
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
    }
  }
  return '';
}

export function signSePayWebhook(
  secret: string,
  timestampSeconds: string | number,
  rawBody: string | Buffer,
): string {
  const payload = Buffer.concat([
    Buffer.from(`${String(timestampSeconds)}.`, 'utf8'),
    typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody,
  ]);
  return `sha256=${createHmac('sha256', secret).update(payload).digest('hex')}`;
}

const VIETNAM_OFFSET_MS = 7 * 3_600_000;

@Injectable()
export class SePayPaymentAdapter implements PaymentProvider {
  private readonly logger = new Logger(SePayPaymentAdapter.name);
  private readonly enabled: boolean;
  private readonly bankAccount: string;
  private readonly bankName: string;
  private readonly accountHolder: string;
  private readonly webhookSecret: string;
  private readonly apiToken: string;
  private readonly apiBaseUrl: string;

  constructor(config: ConfigService<Env, true>) {
    this.enabled = config.get('SEPAY_ENABLED', { infer: true });
    this.bankAccount = config.get('SEPAY_BANK_ACCOUNT', { infer: true }) ?? '';
    this.bankName = config.get('SEPAY_BANK_NAME', { infer: true }) ?? '';
    this.accountHolder =
      config.get('SEPAY_ACCOUNT_HOLDER', { infer: true }) ?? '';
    this.webhookSecret =
      config.get('SEPAY_WEBHOOK_SECRET', { infer: true }) ?? '';
    this.apiToken = config.get('SEPAY_API_TOKEN', { infer: true }) ?? '';
    this.apiBaseUrl = config
      .get('SEPAY_API_BASE_URL', { infer: true })
      .replace(/\/$/, '');
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getConfiguredAccountNumber(): string | null {
    return this.bankAccount || null;
  }

  paymentInstructions(invoice: {
    amount: number;
    amountPaid: number;
    paymentCode: string;
  }): PaymentInstructionsDto | null {
    if (!this.enabled || !this.bankAccount || !this.bankName) return null;
    const remainingAmount = Math.max(0, invoice.amount - invoice.amountPaid);
    const transferContent = buildTransferContent(
      this.bankName,
      invoice.paymentCode,
    );
    return {
      qrImageUrl: buildVietQrUrl({
        accountNumber: this.bankAccount,
        bankName: this.bankName,
        amount: remainingAmount,
        code: transferContent,
      }),
      bankName: this.bankName,
      accountNumber: this.bankAccount,
      accountHolder: this.accountHolder,
      amount: invoice.amount,
      remainingAmount,
      code: invoice.paymentCode,
      transferContent,
    };
  }

  verifyWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
    now: Date,
  ): IncomingPayment {
    if (!this.webhookSecret) {
      throw new UnauthorizedError('SePay webhook secret is not configured.');
    }

    const sigHeader = readHeader(headers, 'x-sepay-signature').trim();
    const tsHeader = readHeader(headers, 'x-sepay-timestamp').trim();
    if (!sigHeader || !tsHeader) {
      throw new UnauthorizedError('Missing SePay signature or timestamp headers.');
    }

    const tsNum = Number(tsHeader);
    if (!Number.isFinite(tsNum)) {
      throw new UnauthorizedError('Invalid SePay timestamp.');
    }
    const skew = Math.abs(Math.floor(now.getTime() / 1000) - tsNum);
    if (skew > MAX_WEBHOOK_SKEW_SECONDS) {
      throw new UnauthorizedError('Stale SePay webhook timestamp.');
    }

    const expected = signSePayWebhook(this.webhookSecret, tsHeader, rawBody);
    const a = Buffer.from(sigHeader, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedError('Invalid SePay webhook signature.');
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new BadRequestError('Malformed SePay webhook JSON body.');
    }

    const parsed = sepayWebhookBodySchema.safeParse(parsedJson);
    if (!parsed.success) {
      throw new BadRequestError('Invalid SePay webhook payload.');
    }
    const data = parsed.data;
    const content = data.content ?? '';
    return {
      provider: 'sepay',
      providerTransactionId: String(data.id),
      source: 'Webhook',
      bankName: data.gateway,
      accountNumber: data.accountNumber,
      direction: data.transferType.toLowerCase(),
      amount: data.transferAmount,
      content,
      paymentCode: extractPaymentCode(data.code, content),
      referenceCode: data.referenceCode?.trim() || null,
      transactionAt: parseVietnamTimestamp(data.transactionDate),
      rawPayload:
        parsedJson && typeof parsedJson === 'object'
          ? (parsedJson as Record<string, unknown>)
          : {},
    };
  }

  async listTransactions(from: Date, to: Date): Promise<IncomingPayment[]> {
    if (!this.enabled || !this.apiToken) return [];
    const results: IncomingPayment[] = [];
    let page = 1;
    // SePay stores and filters dates in Vietnam time (UTC+7).
    const formatDate = (d: Date) =>
      new Date(d.getTime() + VIETNAM_OFFSET_MS)
        .toISOString()
        .slice(0, 19)
        .replace('T', ' ');

    while (page <= 10) {
      const qs = new URLSearchParams({
        transaction_date_from: formatDate(from),
        transaction_date_to: formatDate(to),
        per_page: '100',
        page: String(page),
      });
      const res = await fetch(`${this.apiBaseUrl}/transactions?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${this.apiToken}` },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        this.logger.warn(`SePay transaction list failed: HTTP ${res.status}`);
        break;
      }
      const body = (await res.json()) as {
        data?: Array<Record<string, unknown>>;
      };
      const rows = Array.isArray(body.data) ? body.data : [];
      if (rows.length === 0) break;

      for (const row of rows) {
        const amountIn = Number(row.amount_in ?? 0);
        const amountOut = Number(row.amount_out ?? 0);
        const direction = amountIn > 0 ? 'in' : amountOut > 0 ? 'out' : 'other';
        const content =
          typeof row.transaction_content === 'string'
            ? row.transaction_content
            : '';
        const refNum =
          typeof row.reference_number === 'string' &&
          row.reference_number.trim().length > 0
            ? row.reference_number.trim()
            : null;
        const accountNumber =
          typeof row.account_number === 'string' ? row.account_number : '';
        results.push({
          provider: 'sepay',
          providerTransactionId:
            typeof row.id === 'string' || typeof row.id === 'number'
              ? String(row.id)
              : `${accountNumber}:${refNum ?? ''}:${amountIn}`,
          source: 'Reconcile',
          bankName:
            typeof row.bank_brand_name === 'string'
              ? row.bank_brand_name
              : this.bankName,
          accountNumber,
          direction,
          amount: Math.round(amountIn > 0 ? amountIn : amountOut),
          content,
          paymentCode: extractPaymentCode(
            typeof row.code === 'string' ? row.code : null,
            content,
          ),
          referenceCode: refNum,
          transactionAt: parseVietnamTimestamp(
            typeof row.transaction_date === 'string'
              ? row.transaction_date
              : new Date().toISOString(),
          ),
          rawPayload: row,
        });
      }

      if (rows.length < 100) break;
      page += 1;
    }

    return results;
  }
}
