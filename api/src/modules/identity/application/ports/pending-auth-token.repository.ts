import type {
  PendingAuthTokenPurpose,
  PendingAuthTokenRecord,
} from '../../domain/user.entity';

export interface CreatePendingAuthTokenInput<
  TPayload = Record<string, unknown>,
> {
  readonly id: string;
  readonly purpose: PendingAuthTokenPurpose;
  readonly tokenHash: string;
  readonly userId: string | null;
  readonly payload: TPayload;
  readonly expiresAt: Date;
}

export interface PendingAuthTokenRepository {
  create<TPayload extends Record<string, unknown>>(
    input: CreatePendingAuthTokenInput<TPayload>,
  ): Promise<PendingAuthTokenRecord<TPayload>>;
  findActiveByHash<TPayload extends Record<string, unknown>>(
    tokenHash: string,
    purpose: PendingAuthTokenPurpose,
    now: Date,
  ): Promise<PendingAuthTokenRecord<TPayload> | null>;
  consumeByHash<TPayload extends Record<string, unknown>>(
    tokenHash: string,
    purpose: PendingAuthTokenPurpose,
    now: Date,
  ): Promise<PendingAuthTokenRecord<TPayload> | null>;
}

export const PENDING_AUTH_TOKEN_REPOSITORY = Symbol(
  'PendingAuthTokenRepository',
);
