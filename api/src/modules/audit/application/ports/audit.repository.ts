import type { AuditAction, AuditEntity } from '@ktask/contracts';
import type { AuditChange, AuditEntry } from '../../domain/audit.entity';

export const AUDIT_REPOSITORY = Symbol('AuditRepository');

export interface AppendAuditInput {
  readonly id: string;
  readonly entityType: AuditEntity;
  readonly entityId: string;
  readonly projectId: string;
  readonly action: AuditAction;
  readonly actorId: string;
  readonly summary: string;
  readonly changes: readonly AuditChange[];
  readonly createdAt: Date;
}

export interface AuditRepository {
  append(input: AppendAuditInput): Promise<void>;
  listByWorkItem(
    workItemId: string,
    options: { skip: number; take: number; since?: Date },
  ): Promise<{ items: AuditEntry[]; total: number }>;
  listByProject(
    projectId: string,
    options: { skip: number; take: number; since?: Date },
  ): Promise<{ items: AuditEntry[]; total: number }>;
}
