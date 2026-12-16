import type { Schema } from 'mongoose';

const OPERATIONS = [
  'find',
  'findOne',
  'findOneAndUpdate',
  'countDocuments',
  'distinct',
  'updateMany',
  'updateOne',
] as const;

const NOT_DELETED = { is_deleted: { $ne: true } };

/** Hides soft deleted documents unless a query sets `withDeleted`. */
export function softDeletePlugin(schema: Schema): void {
  schema.add({
    is_deleted: { type: Boolean, default: false },
    deleted_at: { type: Date, default: null },
  });

  schema.pre([...OPERATIONS], { document: false, query: true }, function () {
    if (this.getOptions().withDeleted) return;
    this.setQuery({ $and: [this.getQuery(), NOT_DELETED] });
  });

  schema.pre('aggregate', function () {
    if (this.options.withDeleted) return;
    this.pipeline().unshift({ $match: NOT_DELETED });
  });
}
