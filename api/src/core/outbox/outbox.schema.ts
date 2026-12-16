import { Schema } from 'mongoose';

export const OUTBOX_MODEL_NAME = 'OutboxMessage';

export type OutboxStatus = 'Pending' | 'Processing' | 'Dispatched' | 'Failed';

export interface OutboxMessageDocument {
  _id: string;
  queue: string;
  topic: string;
  payload: Record<string, unknown>;
  status: OutboxStatus;
  attempts: number;
  max_attempts: number;
  next_attempt_at: Date;
  last_error: string | null;
  created_at: Date;
  dispatched_at: Date | null;
}

export const OutboxMessageSchema = new Schema<OutboxMessageDocument>(
  {
    _id: { type: String, required: true },
    queue: { type: String, required: true },
    topic: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['Pending', 'Processing', 'Dispatched', 'Failed'],
      default: 'Pending',
    },
    attempts: { type: Number, default: 0 },
    max_attempts: { type: Number, default: 5 },
    next_attempt_at: { type: Date, required: true },
    last_error: { type: String, default: null },
    created_at: { type: Date, required: true },
    dispatched_at: { type: Date, default: null },
  },
  { collection: 'outbox_messages', versionKey: false },
);

OutboxMessageSchema.index(
  { status: 1, next_attempt_at: 1 },
  { name: 'idx_outbox_status_next_attempt' },
);
OutboxMessageSchema.index(
  { dispatched_at: 1 },
  { expireAfterSeconds: 14 * 86_400, name: 'ttl_outbox_dispatched' },
);
